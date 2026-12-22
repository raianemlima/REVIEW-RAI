# Lei seca · leitor, lei pública e lei grifada

O leitor de **Lei seca** mostra, quando a lei tem esses campos, os grifos por cor (pegadinha, ponto cobrado, caiu dos dois jeitos, literal), o número de questões por artigo, os concursos recentes, a jurisprudência correlata, os avisos do STF e as assertivas das bancas; ganha os filtros **muito cobrado (6+)** e **caiu na FGV**. As leis sem grifos do material recebem a marcação colorida automática descrita abaixo.

## Lei seca pública (texto oficial)

Normas oficiais que os editais citam e que o baralho não tinha entram como lei seca a partir de `ferramentas/conteudo/dados/leiseca-publica/*.json`. Por serem texto público, ficam em claro no repositório e só precisam do segredo `APP_SENHA` (já usado na publicação) para irem ao baralho.

- Leis federais do texto compilado vigente da Câmara, publicado no normas.leg.br: LGPD, LINDB, Lei 9.784/1999, Lei 12.846/2013 e a legislação especial 12.850/2013 (Orcrim), 9.807/1999, 13.431/2017, 14.344/2022 (Henry Borel), 9.613/1998, 8.072/1990, 9.455/1997, 13.869/2019, 9.296/1996, 7.716/1989, 9.605/1998, 9.099/1995, 10.259/2001, 8.009/1990, 8.245/1991, 12.965/2014, 4.717/1965, 7.347/1985 e 13.146/2015.
- A Lei 14.344/2022 não tem compilação na fonte. Entra o texto original do DOU, e a fonte da lei avisa para conferir alterações posteriores.
- As versões completas da Lei 9.099 e do Estatuto da Pessoa com Deficiência tomam o lugar das seleções antigas (`jec` e `epcd`).
- Gere ou atualize com `python ferramentas/conteudo/normas_leg.py ferramentas/conteudo/dados/leiseca-publica [ids]`. Para outra lei, acrescente a URN dela em `LEIS`. O site do Planalto não é usado, porque fica fora da rede da sessão. Dispositivo revogado não entra; o artigo revogado aparece só como "Art. N. (Revogado.)".
- No leitor, a lei completa fica no lugar da seleção que substitui, e as leis novas entram em ordem alfabética depois das que já existiam.

## Marcação colorida automática

Toda lei seca do app sem os grifos do material recebe na publicação uma marcação por tipo de termo (`ferramentas/ci/grifos_auto.mjs`, chamado por `aplicar_leiseca.mjs`):
- **vermelho:** prazo, número, percentual ou quórum;
- **azul:** exceção, vedação ou restrição;
- **dourado:** dever, competência, nulidade ou "de ofício";
- **marinho:** definição legal.

As notas "(Redação dada pela Lei ...)" ficam sem marca. O leitor mostra a legenda própria ("marcação automática do app"), e a lei grifada continua com os grifos e a legenda dos grifos. A marcação não vem de estatística de questões: ela destaca os tipos de termo que as bancas mais exploram na literalidade.

## Lei seca grifada

Os PDFs são material pago e trazem marca d'água com dados pessoais da compradora. Por isso só o **conteúdo extraído e cifrado** entra no repositório, nunca o PDF nem o texto em claro.

No leitor, a lei grifada aparece com o nome da lei ("CDC", "LEP" etc.). Quando ela cobre a mesma lei de uma seleção curta que o app já tinha (CDC, Estatuto da Pessoa Idosa, Maria da Penha e, quando vier, a CF), o campo `substitui` faz a publicação tirar a seleção antiga do leitor. Os cartões dessa seleção continuam no baralho.

A troca não depende só desse campo. Toda lei grifada (id terminado em `-dls`) tira também a versão sem grifos que tenha o mesmo id sem o `-dls` ou o mesmo rótulo curto, mesmo que o `.bin` selado não traga `substitui`. Foi o caso do ECA em dezembro de 2026: a seleção antiga e a grifada apareciam lado a lado no painel, as duas como "ECA". O log da publicação lista o que saiu ("versões antigas fora do leitor: ..."). A marca de "lido" da Lei seca leva o id da lei, então o que foi marcado na versão antiga não passa para a grifada.

1. Extrair (descarta a marca d'água e confere a saída): `python ferramentas/conteudo/leiseca_decodificada.py saida/ arquivo1.pdf arquivo2.pdf ...`
2. Selar: `node ferramentas/ajustes/cifrar_leiseca.mjs saida/` → `leiseca-cifrada/<id>.bin`. O script usa a chave **pública** de `leiseca-cifrada/chave-publica.txt` e não precisa de segredo nenhum: o `.bin` só abre com a senha do app (segredo `APP_SENHA`, que já existe). A chave pública sai da própria senha (`ferramentas/ci/leiseca_selada.mjs`: PBKDF2-SHA-256 com 600 mil iterações, como o `deck.enc`, e par X25519) e aparece no log de toda publicação, na linha "chave pública da lei seca do curso". Se a senha do app mudar, copie a chave nova do log para `chave-publica.txt` e sele de novo; até lá, a publicação avisa e deixa a lei seca grifada de fora, sem quebrar o resto.
3. Publicar (push na `main`): o passo "Lei seca extra no baralho" insere a lei seca pública, abre os `.bin` selados com `APP_SENHA`, abre o baralho com a mesma senha, troca as leis `*-dls` e os cartões `ls-<id>…` e cifra de novo com o mesmo sal. Sem `APP_SENHA`, o passo não faz nada. Se os `.bin` mudarem depois de publicados, suba `CACHE`/`APP_CACHE` para os aparelhos baixarem o baralho novo.

O modo antigo, com chave simétrica, continua aceito: com a variável `LEISECA_CHAVE` definida, o `cifrar_leiseca.mjs` usa essa chave, e a publicação abre esses `.bin` com o segredo `LEISECA_CHAVE`.

Leis reconhecidas pelo extrator: CF, CPC, CPP, CP, CC, CDC (Lei 8.078/1990), Lei 14.133/2021, Lei 8.429/1992, Lei 8.112/1990, LEP (Lei 7.210/1984), ECA (Lei 8.069/1990), Lei Maria da Penha (Lei 11.340/2006), Lei de Drogas (Lei 11.343/2006), Estatuto da Pessoa Idosa e Estatuto do Desarmamento. Os volumes que juntam mais de uma lei ("3 em 1") são reconhecidos pela capa.

Testes: `tests/aplicar-leiseca.test.mjs` e `tests/leiseca-leitor.test.mjs`.

## Lei seca "3 em 1": camadas, jurisprudência por artigo, doutrina e ordem de leitura (dezembro de 2026)

A ideia vem do material grifado usado nos grandes concursos (texto da lei, grifos de pegadinha e literalidade, questões por artigo). O leitor passou a juntar, no mesmo artigo, mais duas camadas e uma estratégia:

- **Camadas.** Botões "Grifos", "Questões", "Jurisprudência" e "Doutrina" ligam e desligam cada camada sem redesenhar a tela (classes `sem-g`, `sem-q`, `sem-j`, `sem-d` em `#lsList`). A escolha fica em `S.ajustes.lsCamadas` e é sincronizada como os demais ajustes.
- **Jurisprudência que cita o artigo.** `ferramentas/conteudo/citacoes/citacoes_lei.mjs` varre o texto público dos Informativos (`arquivos/informativos`) e da Jurisprudência em Teses (`arquivos/jurisprudencia-em-teses`), acha "art. N" e a lei nomeada perto da citação (ou, sem nome, o código que o ramo do julgado indica), descarta números acima do último artigo da lei (`MAX_ART`) e grava um arquivo por lei em `arquivos/citacoes/<lei>.json` (até 14 citações por artigo, das mais recentes) mais `indice.json` e `recentes.json`. As súmulas (`arquivos/sumulas`) entram como terceira fonte. O leitor baixa só a lei aberta (`lsCitacoes`), mostra a contagem no cabeçalho do artigo (⚖️ n), a lista em "Jurisprudência que cita o art. N" e o filtro "com jurisprudência". "Abrir no Informativo" leva à tela de Informativos com o tribunal e o número do processo na busca (ou as primeiras palavras da tese, quando o processo corre em segredo de justiça); "abrir nas Teses" faz o mesmo nas Teses do STJ. O id da lei no índice é o id base do baralho (`cf-dls` → `cf`; `l13146` e `epcd` → `epd`; `acp` → `l7347`; `jec` → `l9099`).
- **Doutrina ligada ao artigo.** Os conceitos do pacote de doutrina trazem a base legal (`base: ["art. 134 da CF"]`). `lsDoutrinaIdx()` lê essas referências uma vez (`lsRefs`, com a tabela `LS_LEI_RX` de nomes e números de lei) e o artigo mostra "Doutrina ligada ao art. N" com o conceito, a autoria e o atalho para a tela de Doutrina com a busca preenchida. Só existe com conta (o pacote é cifrado).
- **Ordem de leitura pelo edital.** Com o edital padrão no catálogo (`editalPadrao()`, DPE/RN por padrão), `lsOrdemEdital()` conta em quantos assuntos do edital cada lei do baralho é citada (campo `leis` dos tópicos) e em quantos grupos da objetiva ela aparece, e lista as leis dessa ordem em "Ordem de leitura para DPE RN 2026". Clicar numa lei a abre no leitor.

Regerar o índice depois de atualizar Informativos ou Teses:

```bash
node ferramentas/conteudo/citacoes/citacoes_lei.mjs .
```

Testes: `tests/leiseca-3em1.test.mjs` e `tests/citacoes-lei.test.mjs`.

## Mudou desde que você leu (dezembro de 2026)

O artigo marcado como lido volta com aviso quando entra no app um julgado, uma tese ou uma súmula que o cita, ou quando uma súmula que o cita é cancelada, superada ou alterada.

- **Onde aparece.** No Hoje, o painel "Biblioteca e Lei seca" ganha o atalho "Mudou desde que você leu", com a contagem. Na Lei seca, um painel no topo lista os artigos por lei; o artigo recebe o selo "🔔 mudou" e uma caixa com o que entrou depois da leitura; o filtro "mudou desde que li" mostra só esses artigos.
- **Como some.** "Reli: tirar o aviso" grava a hora de agora como hora da leitura (`S.ajustes.lsEm`, que já sincroniza). Desmarcar e marcar "lido" faz o mesmo. Num segundo aparelho vale a hora mais recente, então reler num tira o aviso no outro.
- **Datas.** Cada citação de `arquivos/citacoes/<lei>.json` traz a data de referência (`d`: a do Informativo, da edição das Teses, da súmula ou do cancelamento) e, quando entrou no app depois dela, a data de entrada (`e`). O gerador compara com o índice anterior, já gravado no repositório: citação que não estava lá e tem até 120 dias recebe a data do dia; coleta de anos antigos não vira novidade; súmula que estava no índice e mudou de situação recebe a data do dia. O aviso compara o dia da leitura com `e` ou, sem ela, com `d`, e só vale o que é de um dia posterior.
- **Resumo.** `arquivos/citacoes/recentes.json` guarda, por lei e artigo, a data mais recente dos últimos 730 dias (cerca de 28 KB). É o único arquivo pedido no Hoje; a lista do que entrou vem do arquivo da lei, baixado quando ela é aberta.
- **Súmulas por artigo.** As súmulas do STF e do STJ que escrevem o artigo e a lei no enunciado entram na lista "Jurisprudência que cita o art. N", com a situação quando há, e abrem na Pesquisa.
- **Limites.** Marca antiga, sem hora, conta como lida em 22/12/2026 (`LS_MUD_PISO`). O aviso não vale para o que entrou no mesmo dia da leitura. O ADCT repete a numeração da Constituição e fica fora. A sincronização guarda a hora das 3.000 marcas mais recentes; as demais voltam a contar pelo piso. Só entra no índice a citação que nomeia a lei, então mudança de entendimento que não cita o artigo não gera aviso.

Depois de coletar Informativos, Teses ou súmulas, regere o índice com o comando acima e publique os arquivos de `arquivos/citacoes` no mesmo commit: é a comparação com o índice anterior que data o que entrou.

Teste: `tests/leiseca-mudou.test.mjs`.

## Atalho pessoal para o DOD Leis

Uso pessoal da titular, escondido dos assinantes. Abra o app com `#dod-on` no fim do endereço (ex.: `https://reviewdpe.com.br/#dod-on`) para ligar; `#dod-off` desliga. A escolha fica nos ajustes e sincroniza pela conta.

Ligado, o leitor mostra **Abrir <lei> no DOD Leis ↗** no topo e um botão **DOD ↗** em cada artigo das leis que o DOD comenta (35 leis; mapa em `DOD_LEIS`, no `app-src.txt`). O botão abre a lei no site do DOD, com a sua própria assinatura, e copia "Art. N" para você colar em **Ir para item**: o DOD só tem endereço por lei, não por artigo. Nada do DOD é copiado para o app. Leis que o DOD não comenta (CDC, ECA, PcD etc.) ficam sem botão.

A aba abre dentro do próprio toque, sem esperar a cópia: no Safari (iPhone), `window.open` depois de um `await` é barrado como pop-up. Se o navegador não deixar copiar, o aviso manda digitar o artigo.

Teste: `tests/leiseca-dod.test.mjs`.
