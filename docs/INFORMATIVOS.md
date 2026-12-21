# Informativos · STF e STJ

Aba **Informativos**: julgados dos Informativos do STF e do Informativo de Jurisprudência do STJ desde 2019 (texto oficial, público), com busca, filtro por tribunal, ano e matéria, filtro "com tese/destaque" e marcação de lido (`S.ajustes.inf.lidos`, sincroniza com os demais ajustes).

No celular (até 560 px), os números ficam lado a lado, a busca e a matéria ocupam a linha inteira, tribunal e ano dividem uma linha e os filtros de marcar viram botões. A matéria vem do ramo antes do primeiro travessão (–, — ou -) e das vírgulas: sem isso, o filtro ganhava opções de mais de 250 caracteres e alargava a tela.

## Dados

- `arquivos/informativos/indice.json` e um arquivo por tribunal e ano (`stf-2025.json`, `stj-2026.json`...). A tela carrega sob demanda; o service worker guarda no aparelho o que já foi aberto (não entram no `CORE`, para não pesar na instalação).
- Fontes: `https://www.stf.jus.br/arquivo/informativo/documento/informativo<N>.htm` (STF) e `https://processo.stj.jus.br/jurisprudencia/externo/informativo/?acao=pesquisarumaedicao&livre=<NNNN>` (STJ).
- Cobertura: STF 929–1241 e STJ 639–914, de fevereiro de 2019 a dezembro de 2026: 6.357 julgados em 16 arquivos (1.908 do STF, 4.449 do STJ), 22,9 MB. Os anos de 2019 a 2023 (3.854 julgados) entraram em dezembro de 2026, quando 2024 a 2026 também foram recoletados. Itens do STF sem caso ("Nenhum caso foi selecionado.") são descartados; as edições 971 e 972 do STF (sessões canceladas em março de 2020) ficam sem julgados.
- O STJ não publica a tese de todos os itens: o campo "Destaque" pode vir vazio (afetações de repetitivos, por exemplo). Item do STJ sem "Tema" usa o processo como título. Só a numeração regular do Informativo do STJ é percorrida.
- Até a edição 1001 (dezembro de 2020), o Informativo do STF não tinha "Resumo:" nem "Tese fixada:": o julgado vem com o título, o texto e a linha do processo (`fecho`). Julgamento conjunto traz uma linha por processo, separadas por " | ".
- Peso: abrir a aba sem filtro de ano ou pesquisar baixa os 16 arquivos (22,9 MB) uma vez; depois o service worker serve do aparelho. Eles ficam no cache de dados, que as atualizações do app preservam: só o arquivo cujo conteúdo mudou é baixado de novo (ver "Dados da Pesquisa" em [Simulado, Pesquisa e painel](SIMULADO-PESQUISA-PAINEL.md)).

## Atualizar

```bash
pip install beautifulsoup4 lxml
python ferramentas/conteudo/informativos/coletar.py cache/ saida/ --desde 2024-01-01   # cache/ fica fora do repositório
cp saida/*.json arquivos/informativos/
```

Para coletar só anos anteriores, sem rebaixar os mais novos (foi assim com 2019 a 2023):

```bash
python ferramentas/conteudo/informativos/coletar.py cache/ saida/ --desde 2019-01-01 --ate 2023-12-31 --stf-de 1120 --stj-de 799
```

`--ate` descarta o que foi divulgado depois da data; `--stf-de` e `--stj-de` dizem em que edição começar a descer. Copie só os arquivos dos anos coletados e junte as entradas deles ao `indice.json` (o `indice.json` da saída só lista o que foi coletado). Em seguida, regere o índice de citações por artigo: `node ferramentas/conteudo/citacoes/citacoes_lei.mjs .`.

Depois suba `CACHE`/`APP_CACHE` (sw.js, gate.js e gate do index.html). Para o STF, ajuste o limite superior em `coleta_stf` (`n = 1260`) se passar de 1260 edições; o STJ procura a partir de 920.

### O que o coletor aprendeu em dezembro de 2026

- **O STF recusa pedido sem cabeçalho de navegador** (403): o coletor manda agente completo, `Accept` e `Accept-Language`.
- **Três formatos de página no STF:** até a 1001, texto separado por `<br>` e julgado marcado por âncora (`parse_stf_antigo`); 1002 a 1004 em UTF-8; daí em diante, parágrafos `<p>`. O cabeçalho do ramo usa "–", "—" ou "-".
- **Linha de processo repetida:** quando o julgado termina com mais de uma linha de processo (julgamento conjunto), a segunda virava um julgado falso, que engolia o seguinte. Agora as linhas extras vão para o `fecho` do mesmo julgado.
- **Fecho só em linha de processo:** um parágrafo do resumo com "relator" e "julgamento" fechava o julgado antes da hora, e o rodapé da página virava um último item. O fecho agora exige a linha começando pelo processo ("ADI 1/DF, relator...").
- **Palavras partidas:** a página divide palavras em vários `<span>` ("j" + "ulgamento"); juntar com espaço quebrava o reconhecimento do fecho. O texto do parágrafo agora é lido sem espaço entre os pedaços.
- **Acento corrompido no STJ:** com o `<meta charset=ISO-8859-1>` da página, o lxml relia blocos do texto já decodificado e trocava "ç" por "Ã§". O coletor tira o `<meta>` antes de interpretar.

### Recoleta de 2024 a 2026 e a marca de "lido"

Os arquivos de 2024 a 2026 vinham da coleta antiga: 63 dos 636 itens do STF tinham no título a linha de um processo (o julgado seguinte ficava dentro deles) e o STJ de 2024 e 2025 tinha cerca de 290 trechos com "Ã§". Em dezembro de 2026 esses anos foram recoletados com o coletor corrigido, já com as edições novas (STF 1235 a 1241, STJ 908 a 914).

A marca de "lido" (`S.ajustes.inf.lidos`) é guardada pela posição do julgado na edição (`STF1162-3`). Na recoleta, 107 posições mudaram em 28 edições: 26 do STF, onde saíram os itens falsos, e as edições 804 e 880 do STJ, que o tribunal reordenou na página. `INF_REPOS` (em `aba.js` e no `app-src.txt`) leva cada marca antiga ao julgado certo, uma vez por conta (`S.ajustes.inf.pos = 2`); a marca que estava num item falso sem julgado próprio sai. O teste confere o mapa contra os dados. Numa próxima recoleta que mude posições, gere um mapa novo e suba `pos`.

### A marca de "lido" entre aparelhos

`S.ajustes.inf` guarda `lidos` (id do julgado → hora em que foi marcado; as marcas antigas valem `1`), `des` (id → hora em que foi desmarcado) e `pos`. Na sincronização, `mesclar` chama `infJunta`: as marcas dos dois aparelhos se somam e, para o mesmo julgado, vale o gesto mais recente, marcar ou desmarcar. O lado que ainda estiver na posição antiga é convertido por `INF_REPOS` antes da soma.

Antes disso, `inf` não entrava na mesclagem campo a campo: ficava inteiro o do aparelho com ajustes mais novos, e as marcas do outro se perdiam, até quando o mais novo só tinha aberto a aba. `des` guarda as 2.000 desmarcações mais recentes. Limite: uma desmarcação feita num aparelho que ainda roda a versão anterior do app não deixa registro, e a marca volta na sincronização seguinte.

A mesma regra vale para as outras telas com marca de "lido" (`tests/sincroniza-lidos.test.mjs`):

- **Jurisprudência em Teses do STJ:** `S.ajustes.teses` tem `lidos` (edição → hora) e `des`. Antes, ficava inteiro o do aparelho com ajustes mais novos.
- **Lei seca:** `lsLidos` continua uma lista de artigos; `lsEm` guarda a hora das marcas feitas desde esta versão (as 3.000 mais recentes) e `lsDes` a das desmarcações. Antes, as listas eram só somadas, e um artigo desmarcado voltava na sincronização seguinte, pela cópia remota ou pelo outro aparelho.
- **Doutrina:** `dtLidos` continua uma lista de conceitos estudados; `dtEm` e `dtDes` fazem o papel de `lsEm` e `lsDes`. Antes, "Marcar como não estudado" não se mantinha depois da sincronização.
- **Novidades concluídas:** `nvFeitas` continua uma lista; `nvFeitasEm` e `nvFeitasDes` guardam as horas. Antes, a novidade com a conclusão desfeita voltava a sair das pendentes. `nvLidas` (lidas) e `conq` (conquistas) só crescem e continuam apenas somadas.
- **Treino certo ou errado** (Novidades, Informativos e Teses): as respostas em `nvTreino` já tinham hora; o "Refazer" agora guarda a sua em `nvTreinoDes`, e uma resposta mais antiga que o refazer não volta pelo outro aparelho. Responder de novo vale e apaga o registro.

## Código da aba

`python ferramentas/ajustes/aba_informativos.py index.html app-src.txt` insere (sem duplicar) o botão do menu, o estilo, a tela, a rota e o atalho em Hoje, a partir de `ferramentas/ajustes/aba_informativos/`. Teste: `tests/aba-informativos.test.mjs`.
