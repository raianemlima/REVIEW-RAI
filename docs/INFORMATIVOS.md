# Informativos · STF e STJ

Aba **Informativos**: julgados dos Informativos do STF e do Informativo de Jurisprudência do STJ desde 2019 (texto oficial, público), com busca, filtro por tribunal, ano e matéria, filtro "com tese/destaque" e marcação de lido (`S.ajustes.inf.lidos`, sincroniza com os demais ajustes).

No celular (até 560 px), os números ficam lado a lado, a busca e a matéria ocupam a linha inteira, tribunal e ano dividem uma linha e os filtros de marcar viram botões. A matéria vem do ramo antes do primeiro travessão (–, — ou -) e das vírgulas: sem isso, o filtro ganhava opções de mais de 250 caracteres e alargava a tela.

## Dados

- `arquivos/informativos/indice.json` e um arquivo por tribunal e ano (`stf-2025.json`, `stj-2026.json`...). A tela carrega sob demanda; o service worker guarda no aparelho o que já foi aberto (não entram no `CORE`, para não pesar na instalação).
- Fontes: `https://www.stf.jus.br/arquivo/informativo/documento/informativo<N>.htm` (STF) e `https://processo.stj.jus.br/jurisprudencia/externo/informativo/?acao=pesquisarumaedicao&livre=<NNNN>` (STJ).
- Cobertura: STF 929–1234 e STJ 639–907, de fevereiro de 2019 a 2026: 6.265 julgados em 16 arquivos, 22,2 MB. Os anos de 2024 a 2026 (STF 1121–1234, STJ 800–907) vieram na primeira carga; 2019 a 2023 (3.855 julgados, 13,2 MB) entraram em dezembro de 2026. Itens do STF sem caso ("Nenhum caso foi selecionado.") são descartados; as edições 971 e 972 do STF (sessões canceladas em março de 2020) ficam sem julgados.
- O STJ não publica a tese de todos os itens: o campo "Destaque" pode vir vazio (afetações de repetitivos, por exemplo). Item do STJ sem "Tema" usa o processo como título. Só a numeração regular do Informativo do STJ é percorrida.
- Até a edição 1001 (dezembro de 2020), o Informativo do STF não tinha "Resumo:" nem "Tese fixada:": o julgado vem com o título, o texto e a linha do processo (`fecho`). Julgamento conjunto traz uma linha por processo, separadas por " | ".
- Peso: abrir a aba sem filtro de ano ou pesquisar baixa os 16 arquivos (22,2 MB) uma vez; depois o service worker serve do aparelho. O cache do app é trocado a cada publicação, então os arquivos são baixados de novo na primeira consulta depois de uma atualização.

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
- **Palavras partidas:** a página divide palavras em vários `<span>` ("j" + "ulgamento"); juntar com espaço quebrava o reconhecimento do fecho. O texto do parágrafo agora é lido sem espaço entre os pedaços.
- **Acento corrompido no STJ:** com o `<meta charset=ISO-8859-1>` da página, o lxml relia blocos do texto já decodificado e trocava "ç" por "Ã§". O coletor tira o `<meta>` antes de interpretar.

**Pendência:** os arquivos de 2024 a 2026 são da coleta antiga e ficaram como estavam. Neles, cerca de 10% dos itens do STF (63 de 636) têm no título a linha de um processo e engoliram o julgado seguinte, e os do STJ de 2024 e 2025 têm cerca de 290 trechos com "Ã§". Recoletar esses anos corrige os dois, mas muda a posição dos itens dentro da edição, e a marca de "lido" (`S.ajustes.inf.lidos`) é guardada por posição (`STF1162-3`): quem marcou julgados do STF dessas edições veria a marca em outro julgado. Decidir isso antes de recoletar.

## Código da aba

`python ferramentas/ajustes/aba_informativos.py index.html app-src.txt` insere (sem duplicar) o botão do menu, o estilo, a tela, a rota e o atalho em Hoje, a partir de `ferramentas/ajustes/aba_informativos/`. Teste: `tests/aba-informativos.test.mjs`.
