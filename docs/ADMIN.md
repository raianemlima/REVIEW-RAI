# Painel de administrador · acesso de alunos

A tela **Administração** deixa a conta de administrador liberar, renovar e cortar o acesso de alunos sem abrir o SQL Editor do Supabase. Ela mexe na mesma lista que o Asaas atualiza (`public.liberados`), então as duas formas de liberar convivem.

## O que a tela faz

- **Liberar acesso:** e-mail do aluno, validade (1, 3, 6 ou 12 meses, até uma data, ou sem prazo) e uma nota opcional. Depois de liberado, o aluno cria a conta na tela de entrada com o mesmo e-mail.
- **Renovar por 1 mês:** soma um mês ao fim do acesso atual. Num acesso já encerrado, conta de hoje. Acesso sem prazo não tem esse botão, porque renovar o encurtaria.
- **Cortar acesso:** pede confirmação e encerra a validade na hora. A linha fica na lista, para liberar de novo depois.
- **Lista:** e-mail, situação (até quando, sem prazo ou encerrado), se a pessoa já criou a conta e a nota. Há um filtro por e-mail ou nota.

O botão **Administração** fica no topo de Ajustes e só aparece para a conta de administrador.

## Onde está a proteção

Esconder o botão não protege nada: o código do app é público. A proteção está no banco, em `supabase/admin.sql`:

- Quem é administrador fica em `public.admins`. A tabela não tem policy: o app não lê nem grava nela. Promover alguém é sempre um `insert` feito à mão no painel do Supabase.
- O app chama quatro funções: `sou_admin`, `admin_alunos`, `admin_liberar` e `admin_cortar`. Cada uma confere, pela conta que chamou (`auth.uid()`), se o e-mail está confirmado e está em `public.admins`. Para quem não é administrador, `admin_alunos` devolve lista vazia e as outras duas recusam (`nao_autorizado`).
- Visitante sem login não executa nenhuma delas.
- `admin_cortar` recusa o e-mail de quem administra, para ninguém se trancar fora do app.
- Cada liberação ou corte fica em `public.admin_log` (quem, quando, qual e-mail).
- A regra de quem recebe a chave do app (`chave_do_app`) não muda.

## Limites que continuam valendo

- Cortar o acesso não apaga o que o aluno já baixou. O app deixa de abrir na próxima verificação online; a chave guardada no aparelho vale no máximo 7 dias. Veja [Proteção do conteúdo](SEGURANCA-CONTEUDO.md).
- Se o Asaas receber um pagamento do mesmo e-mail depois de um corte, ele libera de novo: são duas portas para a mesma lista.
- Uma liberação pelo painel grava a validade exatamente como pedida. Ela pode encurtar um acesso pago; confira a situação na lista antes de mudar.
- A tela mostra e-mail, nota, validade e se a conta existe. São dados pessoais de alunos: a lista fica só na memória da sessão, não é guardada no aparelho nem entra na sincronização, e some ao sair da conta.

## Como ligar (uma vez)

1. Rode `supabase/admin.sql` no SQL Editor do Supabase. Pode rodar mais de uma vez; nada nele apaga dado.
2. Cadastre o e-mail de administrador (passo 6 do arquivo): `insert into public.admins (email) values ('voce@exemplo.com') on conflict do nothing;`. O e-mail precisa ser o da conta com que você entra no app, estar confirmado e estar liberado em `public.liberados`.
3. Abra o app com internet, vá em Ajustes e toque em **Administração**.

Antes do passo 1, o app funciona como antes: sem as funções no banco, o botão não aparece para ninguém.

## Conteúdo de terceiros

Liberar um aluno entrega a ele todo o baralho, inclusive o material de cursos pagos que entra cifrado (lei seca grifada, e-books). Confira se você tem o direito de repassar esse material antes de abrir o acesso a outras pessoas.

Testes: `tests/admin-painel.test.mjs`.
