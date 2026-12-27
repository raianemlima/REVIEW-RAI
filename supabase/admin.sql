-- Painel de administrador: liberar e cortar o acesso de alunos pela tela "Administração" do app.
-- Rode no painel do Supabase: SQL Editor → New query. Este arquivo NÃO vai para o site.
-- Rode DEPOIS do supabase/seguranca.sql (usa public.liberados e auth.users). Pode rodar mais de uma vez: nada aqui apaga dado.
--
-- Como funciona:
--   * Quem é administrador fica em public.admins (um e-mail por linha). A tabela não tem policy: ninguém lê nem grava
--     nela pelo app, só o painel do Supabase. Promover alguém a administrador é sempre um ato feito aqui, à mão.
--   * O app só chama as quatro funções abaixo. Cada uma confere, no banco, se a conta que chamou é de administrador
--     (e-mail confirmado e presente em public.admins). Esconder o botão no app não é a proteção: a proteção é esta conferência.
--   * Liberar e cortar mexem em public.liberados, a mesma lista que o Asaas atualiza. A regra de quem recebe a chave
--     do app (public.chave_do_app) não muda.
--   * Cada liberação ou corte feito pelo painel fica em public.admin_log (quem, quando, qual e-mail).
--
-- Dados pessoais: a tela mostra a quem administra o e-mail, a nota, a validade e se a pessoa já criou a conta. São os
-- mesmos dados que já aparecem no painel do Supabase. A lista não é guardada no aparelho nem entra na sincronização.

-- ============ 1) Quem é administrador ============
create table if not exists public.admins (
  email text primary key,
  criado_em timestamptz not null default now(),
  constraint admins_email_normalizado check (email = lower(btrim(email)))
);
alter table public.admins enable row level security;   -- sem policy: só o painel e as funções security definer leem
revoke all on public.admins from public, anon, authenticated;

-- Registro do que foi feito pelo painel do app.
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  admin uuid not null,
  acao text not null,
  email text not null,
  valido_ate timestamptz
);
alter table public.admin_log enable row level security;   -- sem policy
revoke all on public.admin_log from public, anon, authenticated;

-- ============ 2) A conta que chamou é de administrador? ============
create or replace function public.sou_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.admins a on a.email = lower(btrim(u.email))
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  )
$$;
revoke execute on function public.sou_admin() from public, anon;
grant execute on function public.sou_admin() to authenticated;

-- ============ 3) Lista de alunos (só para administrador; para os demais, lista vazia) ============
create or replace function public.admin_alunos()
returns table (email text, nota text, criado_em timestamptz, valido_ate timestamptz, tem_conta boolean, confirmado boolean)
language sql stable security definer set search_path = '' as $$
  select l.email, l.nota, l.criado_em, l.valido_ate, u.id is not null, u.email_confirmed_at is not null
  from public.liberados l
  left join auth.users u on lower(btrim(u.email)) = l.email
  where public.sou_admin()
  order by l.criado_em desc, l.email
$$;
revoke execute on function public.admin_alunos() from public, anon;
grant execute on function public.admin_alunos() to authenticated;

-- ============ 4) Liberar ou renovar ============
-- p_ate vazio (null) = sem prazo. A validade gravada é exatamente a pedida: quem administra pode estender ou encurtar.
-- A nota só é trocada quando vem preenchida.
create or replace function public.admin_liberar(p_email text, p_ate timestamptz default null, p_nota text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  if not public.sou_admin() then raise exception 'nao_autorizado' using errcode = '42501'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(v_email) > 254 then
    raise exception 'email_invalido' using errcode = '22023';
  end if;
  if p_ate is not null and p_ate <= now() then raise exception 'validade_no_passado' using errcode = '22023'; end if;
  if length(v_nota) > 200 then raise exception 'nota_longa' using errcode = '22023'; end if;
  insert into public.liberados (email, valido_ate, nota) values (v_email, p_ate, v_nota)
  on conflict (email) do update set valido_ate = excluded.valido_ate, nota = coalesce(excluded.nota, public.liberados.nota);
  insert into public.admin_log (admin, acao, email, valido_ate) values ((select auth.uid()), 'liberar', v_email, p_ate);
end $$;
revoke execute on function public.admin_liberar(text, timestamptz, text) from public, anon;
grant execute on function public.admin_liberar(text, timestamptz, text) to authenticated;

-- ============ 5) Cortar ============
-- Encerra a validade agora (como o Asaas faz no cancelamento); a linha fica, para poder liberar de novo depois.
-- O app apaga a chave do aluno na próxima verificação online; até lá, a chave guardada no aparelho vale no máximo 7 dias.
-- Não corta o e-mail de quem administra: isso deixaria a pessoa fora do app e do próprio painel.
create or replace function public.admin_cortar(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_ate timestamptz;
begin
  if not public.sou_admin() then raise exception 'nao_autorizado' using errcode = '42501'; end if;
  if exists (select 1 from public.admins a where a.email = v_email) then
    raise exception 'admin_nao_pode_ser_cortado' using errcode = '22023';
  end if;
  update public.liberados set valido_ate = now() where public.liberados.email = v_email returning public.liberados.valido_ate into v_ate;
  if v_ate is null then raise exception 'email_nao_encontrado' using errcode = '22023'; end if;
  insert into public.admin_log (admin, acao, email, valido_ate) values ((select auth.uid()), 'cortar', v_email, v_ate);
end $$;
revoke execute on function public.admin_cortar(text) from public, anon;
grant execute on function public.admin_cortar(text) to authenticated;

-- ============ 6) Tornar alguém administrador (à mão, uma vez) ============
-- Troque o e-mail pelo da conta com que você entra no app e rode. O e-mail precisa estar confirmado e também liberado
-- em public.liberados (senão a conta não abre o app).
--   insert into public.admins (email) values ('voce@exemplo.com') on conflict do nothing;
-- Tirar o papel de administrador:
--   delete from public.admins where email = 'voce@exemplo.com';

-- Consultas úteis:
--   quem é administrador:        select * from public.admins;
--   o que foi feito pelo painel: select l.em, u.email as admin, l.acao, l.email, l.valido_ate
--                                from public.admin_log l left join auth.users u on u.id = l.admin order by l.id desc limit 50;
