// Painel de administrador: liberar e cortar o acesso de alunos pela tela "Administração".
// A proteção é do banco (supabase/admin.sql): cada função confere se quem chamou é administrador. O app só esconde o botão.
// Aqui: (1) o SQL mantém essa conferência e não abre nada para visitante; (2) a tela chama as funções certas, com os dados
// certos, e não guarda a lista de alunos no aparelho.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = f => readFileSync(new URL(f, raiz), "utf8");
const sql = ler("supabase/admin.sql");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const DIA = 86400000;

// ---------- SQL ----------
const funcao = nome => {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  assert.ok(i >= 0, `função ${nome} ausente`);
  const fim = sql.indexOf("-- ============", i);
  return sql.slice(i, fim < 0 ? undefined : fim);
};

test("SQL: toda função do painel é security definer, com search_path vazio, fechada para visitante e aberta só para conta logada", () => {
  for (const nome of ["sou_admin", "admin_alunos", "admin_liberar", "admin_cortar"]) {
    const f = funcao(nome);
    assert.match(f, /security definer set search_path = ''/, nome);
    assert.match(f, new RegExp(`revoke execute on function public\\.${nome}\\([^)]*\\) from public, anon;`), nome);
    assert.match(f, new RegExp(`grant execute on function public\\.${nome}\\([^)]*\\) to authenticated;`), nome);
    assert.doesNotMatch(f, /grant [^;]* to (anon|public)\b/, nome);
  }
});

test("SQL: listar, liberar e cortar conferem no banco se quem chamou é administrador, antes de qualquer leitura ou escrita", () => {
  for (const nome of ["admin_liberar", "admin_cortar"]) {
    const f = funcao(nome), confere = f.indexOf("if not public.sou_admin() then raise exception 'nao_autorizado'");
    assert.ok(confere > 0, `${nome} não confere o administrador`);
    for (const escrita of ["insert into", "update public."]) { const i = f.indexOf(escrita); if (i >= 0) assert.ok(confere < i, `${nome}: ${escrita} antes da conferência`); }
  }
  assert.match(funcao("admin_alunos"), /where public\.sou_admin\(\)/);
  // administrador = e-mail confirmado e presente em public.admins, pela conta que chamou (auth.uid), nunca por parâmetro
  const sou = funcao("sou_admin");
  assert.match(sou, /u\.id = \(select auth\.uid\(\)\)/); assert.match(sou, /u\.email_confirmed_at is not null/); assert.match(sou, /join public\.admins a/);
  assert.match(sou, /^create or replace function public\.sou_admin\(\)/, "sou_admin não recebe parâmetro");
});

test("SQL: as tabelas do painel ficam fechadas (RLS ligada, sem policy, sem permissão para o app) e ninguém vira administrador pelo app", () => {
  for (const t of ["admins", "admin_log"]) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security;`));
    assert.match(sql, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated;`));
  }
  assert.doesNotMatch(sql, /create policy/i);
  // nenhuma função grava em public.admins; a promoção é só o insert comentado, com e-mail de exemplo
  assert.doesNotMatch(sql, /^\s*(insert into|update|delete from) public\.admins\b/m);
  assert.match(sql, /^--\s+insert into public\.admins \(email\) values \('voce@exemplo\.com'\)/m);
  for (const m of sql.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)) assert.match(m[0], /@exemplo\.com$/, `e-mail real no arquivo: ${m[0]}`);
});

test("SQL: liberar valida o e-mail e a validade, cortar não atinge administrador, e os dois deixam registro", () => {
  const lib = funcao("admin_liberar"), cor = funcao("admin_cortar");
  assert.match(lib, /raise exception 'email_invalido'/); assert.match(lib, /p_ate <= now\(\) then raise exception 'validade_no_passado'/);
  assert.match(lib, /on conflict \(email\) do update set valido_ate = excluded\.valido_ate/);
  assert.match(cor, /from public\.admins a where a\.email = v_email\) then\s+raise exception 'admin_nao_pode_ser_cortado'/);
  assert.match(cor, /update public\.liberados set valido_ate = now\(\)/, "cortar encerra a validade, não apaga a linha");
  assert.doesNotMatch(sql, /delete from public\.liberados/);
  for (const f of [lib, cor]) assert.match(f, /insert into public\.admin_log \(admin, acao, email, valido_ate\) values \(\(select auth\.uid\(\)\)/);
  // a regra de quem recebe a chave do app não é tocada por este arquivo
  assert.doesNotMatch(sql, /function public\.chave_do_app/);
});

// ---------- tela ----------
function abrir({ admin = true, alunos = [], falhas = {}, conta = true } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window, chamadas = [];
  w.scrollTo = () => {};
  if (conta) w.localStorage.setItem("revisao-dpe-conta", JSON.stringify({ email: "titular@exemplo.com", uid: "u-1", at: "tok-1", rt: "rt-1", exp: Date.now() + 3600000 }));
  const json = (corpo, status = 200) => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
  w.fetch = async (url, opt = {}) => {
    const caminho = String(url).replace(/^https:\/\/[^/]+/, ""), m = /^\/rest\/v1\/rpc\/(\w+)$/.exec(caminho);
    if (!m) return json({});   // logout e afins
    const fn = m[1], args = JSON.parse(opt.body || "{}");
    chamadas.push({ fn, args, auth: opt.headers.Authorization, metodo: opt.method });
    if (falhas[fn]) return json(falhas[fn].corpo, falhas[fn].status);
    if (fn === "sou_admin") return json(admin);
    if (fn === "admin_alunos") return json(admin ? alunos : []);
    if (fn === "admin_liberar") { const a = alunos.find(x => x.email === args.p_email); if (a) a.valido_ate = args.p_ate; else alunos.unshift({ email: args.p_email, nota: args.p_nota, criado_em: new Date().toISOString(), valido_ate: args.p_ate, tem_conta: false, confirmado: false }); return json(undefined, 204); }
    if (fn === "admin_cortar") { alunos.find(x => x.email === args.p_email).valido_ate = new Date().toISOString(); return json(undefined, 204); }
    return json({ message: "funcao_desconhecida" }, 404);
  };
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [] })};`);
  run(motor); run(app); run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  const d = w.document, $ = s => d.querySelector(s);
  const digita = (sel, v) => { $(sel).value = v; $(sel).dispatchEvent(new w.Event("input", { bubbles: true })); $(sel).dispatchEvent(new w.Event("change", { bubbles: true })); };
  const envia = () => $("#admForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  return { d, w, $, run, chamadas, digita, envia, texto: () => $("#main").textContent.replace(/\s+/g, " "), rpc: fn => chamadas.filter(c => c.fn === fn), close: () => w.close() };
}
const lista = () => [
  { email: "ana@exemplo.com", nota: "turma de janeiro", criado_em: "2026-12-01T12:00:00Z", valido_ate: new Date(Date.now() + 10 * DIA).toISOString(), tem_conta: true, confirmado: true },
  { email: "bia@exemplo.com", nota: null, criado_em: "2026-11-20T12:00:00Z", valido_ate: null, tem_conta: true, confirmado: false },
  { email: "caio@exemplo.com", nota: null, criado_em: "2026-11-10T12:00:00Z", valido_ate: new Date(Date.now() - 5 * DIA).toISOString(), tem_conta: false, confirmado: false },
];

test("quem não é administrador não vê o botão em Ajustes e, se abrir a tela, encontra só o aviso", async () => {
  const a = abrir({ admin: false, alunos: lista() });
  try {
    a.run('go("ajustes")'); await espera();
    assert.equal(a.$("#admAbrir").hidden, true);
    a.run('go("admin")'); await espera();
    assert.match(a.texto(), /só para a conta de administrador/);
    assert.equal(a.$("#admForm"), null);
    assert.equal(a.rpc("admin_alunos").length, 0, "a lista nem é pedida");
    assert.equal(a.rpc("sou_admin").length, 1, "uma pergunta por sessão");
  } finally { a.close(); }
});

test("sem conta, ou com o banco ainda sem as funções do painel, o app segue como antes", async () => {
  const semConta = abrir({ conta: false });
  try { semConta.run('go("ajustes")'); await espera(); assert.equal(semConta.$("#admAbrir"), null); assert.equal(semConta.chamadas.length, 0); } finally { semConta.close(); }
  const semFuncao = abrir({ falhas: { sou_admin: { status: 404, corpo: { message: "Could not find the function public.sou_admin" } } } });
  try {
    semFuncao.run('go("ajustes")'); await espera();
    assert.equal(semFuncao.$("#admAbrir").hidden, true);
    assert.equal(semFuncao.d.querySelector(".toast"), null, "nenhum erro na tela");
    semFuncao.run('go("admin")'); await espera();
    assert.match(semFuncao.texto(), /só para a conta de administrador/);
  } finally { semFuncao.close(); }
});

test("administrador: o botão aparece, a lista mostra a situação de cada aluno e o filtro funciona", async () => {
  const a = abrir({ alunos: lista() });
  try {
    a.run('go("ajustes")'); await espera();
    assert.equal(a.$("#admAbrir").hidden, false);
    a.$("#admAbrir").click(); await espera();
    assert.equal(a.run("S.tab"), "admin");
    assert.match(a.$("#admResumo").textContent, /3 na lista · 2 com acesso · 1 com acesso encerrado/);
    const linha = e => a.$(`[data-adm="${e}"]`).textContent.replace(/\s+/g, " ");
    assert.match(linha("ana@exemplo.com"), /Até \d{2}\/\d{2}\/\d{4}.*Conta criada · turma de janeiro.*Renovar por 1 mês.*Cortar acesso/);
    assert.match(linha("bia@exemplo.com"), /Sem prazo.*e-mail ainda não confirmado/);
    assert.doesNotMatch(linha("bia@exemplo.com"), /1 mês/, "renovar por 1 mês encurtaria um acesso sem prazo");
    assert.match(linha("caio@exemplo.com"), /Encerrado em.*Ainda não criou a conta.*Liberar por 1 mês/);
    assert.doesNotMatch(linha("caio@exemplo.com"), /Cortar acesso/);
    assert.equal(a.rpc("admin_alunos")[0].auth, "Bearer tok-1");
    a.digita("#adm-filtro", "JANEIRO");
    assert.deepEqual([...a.d.querySelectorAll("[data-adm]")].map(x => x.dataset.adm), ["ana@exemplo.com"]);
    a.digita("#adm-filtro", "ninguem");
    assert.match(a.$("#admLista").textContent, /Nenhum aluno com esse filtro/);
  } finally { a.close(); }
});

test("liberar: envia o e-mail normalizado, a validade escolhida e a nota; a lista volta do servidor", async () => {
  const a = abrir({ alunos: lista() });
  try {
    a.run('go("admin")'); await espera(60);
    a.digita("#adm-email", "  Novo.Aluno@Exemplo.com "); a.digita("#adm-prazo", "3"); a.digita("#adm-nota", " bolsista ");
    const antes = Date.now(); a.envia(); await espera(60);
    const [c] = a.rpc("admin_liberar");
    assert.equal(c.args.p_email, "novo.aluno@exemplo.com"); assert.equal(c.args.p_nota, "bolsista"); assert.equal(c.metodo, "POST"); assert.equal(c.auth, "Bearer tok-1");
    const dias = (new Date(c.args.p_ate).getTime() - antes) / DIA;
    assert.ok(dias > 88 && dias < 93, `3 meses a partir de hoje, veio ${dias.toFixed(1)} dias`);
    assert.match(a.$("#admMsg").textContent, /Acesso liberado para novo\.aluno@exemplo\.com até/);
    assert.ok(a.$('[data-adm="novo.aluno@exemplo.com"]'), "o aluno novo aparece na lista");
    assert.equal(a.rpc("admin_alunos").length, 2, "a lista é lida de novo depois da ação");
    // sem prazo: validade vazia
    a.digita("#adm-email", "livre@exemplo.com"); a.digita("#adm-prazo", "sem"); a.envia(); await espera(60);
    assert.equal(a.rpc("admin_liberar")[1].args.p_ate, null); assert.equal(a.rpc("admin_liberar")[1].args.p_nota, null);
    // até uma data: o campo de data aparece e vale até o fim daquele dia
    a.digita("#adm-prazo", "data"); assert.equal(a.$("#adm-data").hidden, false);
    const fim = new Date(Date.now() + 40 * DIA), iso = `${fim.getFullYear()}-${String(fim.getMonth() + 1).padStart(2, "0")}-${String(fim.getDate()).padStart(2, "0")}`;
    a.digita("#adm-email", "data@exemplo.com"); a.digita("#adm-data", iso); a.envia(); await espera(60);
    const ate = new Date(a.rpc("admin_liberar")[2].args.p_ate);
    assert.equal(ate.getDate(), fim.getDate()); assert.equal(ate.getHours(), 23);
  } finally { a.close(); }
});

test("liberar: e-mail inválido, data vazia ou data passada param na tela, sem chamar o servidor", async () => {
  const a = abrir({ alunos: lista() });
  try {
    a.run('go("admin")'); await espera(60);
    a.digita("#adm-email", "sem-arroba"); a.envia(); await espera();
    assert.match(a.$("#admMsg").textContent, /e-mail válido/);
    a.digita("#adm-email", "ok@exemplo.com"); a.digita("#adm-prazo", "data"); a.envia(); await espera();
    assert.match(a.$("#admMsg").textContent, /Escolha a data final/);
    a.digita("#adm-data", "2020-01-01"); a.envia(); await espera();
    assert.match(a.$("#admMsg").textContent, /data futura/);
    assert.equal(a.rpc("admin_liberar").length, 0);
  } finally { a.close(); }
});

test("renovar soma 1 mês ao fim do acesso atual; liberar de novo um acesso encerrado conta de hoje", async () => {
  const alunos = lista(), a = abrir({ alunos });
  try {
    a.run('go("admin")'); await espera(60);
    const fimAna = new Date(alunos[0].valido_ate).getTime();
    a.$('[data-adm="ana@exemplo.com"] [data-adm-mais]').click(); await espera(60);
    const ana = a.rpc("admin_liberar")[0].args, dAna = (new Date(ana.p_ate).getTime() - fimAna) / DIA;
    assert.equal(ana.p_email, "ana@exemplo.com"); assert.equal(ana.p_nota, null, "renovar não mexe na nota");
    assert.ok(dAna >= 28 && dAna <= 31, `1 mês depois do fim atual, veio ${dAna.toFixed(1)} dias`);
    const agora = Date.now();
    a.$('[data-adm="caio@exemplo.com"] [data-adm-mais]').click(); await espera(60);
    const dCaio = (new Date(a.rpc("admin_liberar")[1].args.p_ate).getTime() - agora) / DIA;
    assert.ok(dCaio >= 28 && dCaio <= 31.1, `1 mês a partir de hoje, veio ${dCaio.toFixed(1)} dias`);
  } finally { a.close(); }
});

test("cortar pede confirmação antes; cancelar não chama o servidor e confirmar encerra o acesso", async () => {
  const a = abrir({ alunos: lista() });
  try {
    a.run('go("admin")'); await espera(60);
    a.$('[data-adm="ana@exemplo.com"] [data-adm-cortar]').click();
    assert.match(a.$('[data-adm="ana@exemplo.com"]').textContent, /Cortar o acesso de ana@exemplo\.com\?.*em até 7 dias/s);
    assert.equal(a.rpc("admin_cortar").length, 0, "nada é enviado antes da confirmação");
    a.$("[data-adm-nao]").click();
    assert.ok(a.$('[data-adm="ana@exemplo.com"] [data-adm-cortar]'), "cancelar volta a linha ao normal");
    a.$('[data-adm="ana@exemplo.com"] [data-adm-cortar]').click(); a.$("[data-adm-cortar-sim]").click(); await espera(60);
    assert.deepEqual(a.rpc("admin_cortar").map(c => c.args), [{ p_email: "ana@exemplo.com" }]);
    assert.match(a.$("#admMsg").textContent, /Acesso de ana@exemplo\.com encerrado/);
    assert.match(a.$('[data-adm="ana@exemplo.com"]').textContent, /Encerrado em/);
  } finally { a.close(); }
});

test("a recusa do servidor vira mensagem clara na tela", async () => {
  const a = abrir({ alunos: lista(), falhas: { admin_cortar: { status: 400, corpo: { message: "admin_nao_pode_ser_cortado" } }, admin_liberar: { status: 403, corpo: { message: "nao_autorizado" } } } });
  try {
    a.run('go("admin")'); await espera(60);
    a.$('[data-adm="ana@exemplo.com"] [data-adm-cortar]').click(); a.$("[data-adm-cortar-sim]").click(); await espera(60);
    assert.match(a.$("#admMsg").textContent, /é de administrador: o acesso dele não pode ser cortado/);
    assert.match(a.$("#admMsg").getAttribute("style"), /var\(--bad\)/);
    a.digita("#adm-email", "x@exemplo.com"); a.envia(); await espera(60);
    assert.match(a.$("#admMsg").textContent, /Esta conta não é de administrador/);
  } finally { a.close(); }
});

test("a lista de alunos não fica no aparelho nem entra no que é sincronizado, e some da memória ao sair da conta", async () => {
  const a = abrir({ alunos: lista() });
  try {
    a.run('go("admin")'); await espera(60);
    assert.ok(a.$('[data-adm="ana@exemplo.com"]'));
    a.run("typeof flush === 'function' && flush()"); await espera();
    const guardado = Object.keys(a.w.localStorage).map(k => a.w.localStorage.getItem(k)).join("\n") + a.run("JSON.stringify(S)");
    for (const e of ["ana@exemplo.com", "bia@exemplo.com", "caio@exemplo.com"]) assert.equal(guardado.includes(e), false, `${e} foi parar no aparelho`);
    a.run("contaSair()"); await espera();
    assert.equal(a.run("ADM.alunos"), null); assert.equal(a.run("ADM.sou"), null);
  } finally { a.close(); }
});
