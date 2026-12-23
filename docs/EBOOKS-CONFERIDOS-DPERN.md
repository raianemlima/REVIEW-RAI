# E-books conferidos · DPE/RN

Doze e-books de estudo para a DPE/RN (prova em 04/04/2027), conferidos pela titular do app em 22/12/2026, entram no **Aprofundamento** (Biblioteca), no grupo **E-books conferidos**. Cada um traz o texto integral do material e, em caixas, o que a conferência acrescentou: correções, atualizações, súmulas, teses, julgados e conexões entre temas. Onze deles terminam com o capítulo **Complemento do edital**.

| E-book | id | Disciplina | Capítulos | Tamanho |
|---|---|---|---|---|
| Princípios Institucionais · DPE/RN | `dpern-conf-principios-institucionais` | `pi` | 9 | 178 mil caracteres |
| Direito Constitucional · DPE/RN | `dpern-conf-constitucional` | `dc` | 12 | 342 mil |
| Direitos Humanos · DPE/RN | `dpern-conf-direitos-humanos` | `dh` | 15 | 231 mil |
| Direito Administrativo · DPE/RN | `dpern-conf-administrativo` | `ad` | 10 | 205 mil |
| Direito Civil · DPE/RN | `dpern-conf-civil` | `cv` | 11 | 389 mil |
| Direito Processual Civil · DPE/RN | `dpern-conf-processo-civil` | `pc` | 11 | 334 mil |
| CDC e Difusos · DPE/RN | `dpern-conf-consumidor-difusos` | `co` | 16 | 251 mil |
| Estatuto da Criança e do Adolescente · DPE/RN | `dpern-conf-eca` | `ec` | 13 | 298 mil |
| Direito Penal · DPE/RN | `dpern-conf-penal` | `dp` | 14 | 473 mil |
| Direito Processual Penal · DPE/RN | `dpern-conf-processo-penal` | `pp` | 12 | 345 mil |
| Lei de Execução Penal · DPE/RN | `dpern-conf-execucao-penal` | `ep` | 9 | 208 mil |
| Lei da Dosimetria (Lei nº 15.402/2026) · DPE/RN | `dpern-conf-lei-da-dosimetria` | `ep` | 3 | 21 mil |

São 135 capítulos e cerca de 3,3 milhões de caracteres. Em todos, o primeiro capítulo é a **Apresentação** (a caixa "CONFERÊNCIA", com a lista "Correções: leia primeiro") e o último é o **Índice das notas da conferência**.

**Disciplinas escolhidas onde o nome não bate com o do baralho.** "CDC e Difusos" cobre Consumidor e Difusos e Coletivos em partes parecidas; ficou em `co`. "Lei da Dosimetria" trata do art. 112 da LEP e ficou em `ep`, junto do e-book de Execução Penal, que ele atualiza. "Princípios Institucionais" é `pi`. Como os e-books têm grupo, a lista do Aprofundamento mostra a etiqueta do grupo, e não a da disciplina; a disciplina vale para a cor do leitor. Para mudar, troque o `disc` no catálogo, converta e sele de novo.

**Não substituem nada.** Os ids são novos: os Resumos por matéria, os Pontos de prova e os livros que tratam das mesmas matérias continuam no app. O arquivo se chama `conferidos-dpern.bin` para entrar no baralho antes dos outros `.bin` (ordem alfabética), de modo que este grupo aparece primeiro na lista. Os e-books não têm o campo `editais`: o botão **Ler o resumo** do Cronograma continua abrindo os Resumos por matéria.

## Como entra (nada legível vai para o Git)

O repositório é público. Os DOCX, os JSON e o arquivo de figuras ficam **fora do Git** (por exemplo em `ferramentas/conteudo/dados/ebooks/dpern-conferidos/`, que é ignorada). Só o `.bin` selado vai.

```bash
# 1. DOCX -> JSON do Aprofundamento (os 12, pelo catálogo)
python3 -I ferramentas/conteudo/dpern/docx_para_ebook.py --catalogo ferramentas/conteudo/dpern/ebooks-conferidos.json \
  --origem "PASTA_DOS_DOCX" --saida PASTA_SAIDA --figuras PASTA/figuras.json

# 2. selar com a chave pública do app (não precisa de segredo), na ordem do catálogo
node ferramentas/ajustes/selar_conteudo.mjs conteudo-cifrado/conferidos-dpern.bin PASTA_SAIDA/dpern-conf-*.json
```

Na publicação, `ferramentas/ci/aplicar_ebooks.mjs` abre o `.bin` com a senha do app (`APP_SENHA`) e insere os e-books no baralho cifrado (`DECK.ebooks`), trocando pelo id. O `.bin` não é copiado para o site, e o cache do app é carimbado na publicação. Por isso os e-books só aparecem no app depois do merge na `main`. Se a senha do app tiver mudado desde a última vez que os outros `.bin` foram selados, o log da publicação avisa que o arquivo "não abre com a senha atual" e os e-books ficam de fora: sele de novo com a chave pública do log da lei seca.

`ferramentas/conteudo/dpern/ebooks-conferidos.json` é o catálogo: nome do arquivo, id, disciplina, título e subtítulo de cada e-book, o grupo e a data. Não tem texto de estudo.

## A fonte é o DOCX

A pasta da titular tem cada e-book em PDF e em DOCX, com o mesmo nome; o PDF é a exportação do DOCX. O conversor lê o DOCX porque nele os títulos, as caixas, as tabelas e as listas estão marcados, sem a quebra de linha e a hifenização da página. O resultado foi comparado com o texto dos 12 PDFs: das 516 mil palavras, o que não bate são o sumário, os números de página, os cabeçalhos de tabela repetidos na virada de página e os números das notas de rodapé colados nas palavras. Em cada e-book, o número de correções, atualizações, súmulas, teses, julgados e conexões declarado na Apresentação é igual ao de caixas convertidas (12 de 12).

## O que o conversor muda, e por quê

O leitor do Aprofundamento (`ebMd`, em `app-src.txt`) aceita uma sintaxe curta e não mostra cor, imagem nem link. O texto não é reescrito; muda só a forma:

- **Capítulos**: um por título de capítulo do e-book; os subtítulos viram o sumário de cada capítulo. O sumário automático do arquivo fica de fora (o app tem o seletor de capítulos).
- **Caixas da conferência**: viram citações que começam pelo rótulo, com um marcador da cor da caixa original: 🔴 CORREÇÃO, 🟠 ATUALIZAÇÃO, 🔵 SÚMULA, TESE e JURISPRUDÊNCIA, 🟣 CONEXÃO. A legenda de cores da Apresentação continua valendo.
- **Outras caixas** ("COMO O TEMA FOI COBRADO", dicas, julgados) e caixas de texto: citações.
- **Tabelas**: tabelas; célula mesclada fica vazia nas colunas seguintes, e o título que ocupa a primeira linha inteira vira uma linha em negrito antes da tabela.
- **Listas**: marcador e numeração "1." viram listas; "a)", "i." e semelhantes viram parágrafos com o rótulo. A contagem segue a regra do Word (continua entre listas da mesma definição e reinicia onde o arquivo manda). O leitor do app renumera sozinho as listas numeradas; em três pontos ele mostraria um número diferente do que está no texto (por exemplo, "15." seguido de "18."), e ali o item sai como parágrafo, com o número do texto.
- **Notas de rodapé**: a chamada vira "[n]" e o texto da nota vem logo abaixo do parágrafo, em citação.
- **Links**: ficam só com o texto (o nome da súmula, da lei, do informativo).
- **Imagens e diagramas**: o app não mostra imagem. As 13 imagens foram transcritas em texto, uma a uma (quadros viram tabelas, fluxogramas viram listas, a fotografia vira uma linha de descrição), no arquivo `figuras.json`, e cada transcrição avisa que é uma figura transcrita. Os diagramas feitos de caixas de texto ou de SmartArt viram uma linha com setas. A conversão falha se uma imagem ficar sem texto.
- **Índice das notas**: as caixas do fim do arquivo viram o último capítulo.

O conversor recusa dado pessoal de marca d'água (e-mail, CPF, "Licenciado para") e avisa quando uma nota de rodapé está em branco no arquivo (há duas: a nota 57 do Civil e a nota 7 do Processo Civil).

## Origem do texto

As propriedades dos arquivos e rótulos como "DICA DUO" mostram que o texto de base é material de curso preparatório; as caixas da conferência e o capítulo Complemento do edital são acréscimos da titular. O app trata esse tipo de material como de uso pessoal e nunca o deixa legível no repositório (veja [Livros em PDF](EBOOKS-PDF.md)). O texto entra como está no arquivo conferido, inclusive esses rótulos.

## Os testes

`tests/ebooks-conferidos-dpern.test.mjs` usa só texto fictício: monta um DOCX com as mesmas estruturas (caixas, tabelas, listas, nota de rodapé, imagem, caixa de texto, SmartArt), converte, sela, aplica no baralho com uma senha de teste e passa o resultado pelo leitor do app. Confere ainda o catálogo (12 e-books, ids e disciplinas) e que o `.bin` do repositório está selado e sem texto legível.
