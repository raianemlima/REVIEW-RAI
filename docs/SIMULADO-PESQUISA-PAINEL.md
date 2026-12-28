# Simulado no formato da prova, Pesquisa e Hoje como painel (dezembro de 2026)

Três recursos que conversam entre si e usam o edital padrão do app (DPE/RN, `rn-2026`).

## Simulado no formato da prova (`simprova`)

- **Estrutura** vem do quadro de pesos do edital (`cronograma-pesos.js`, tipo `grupos` ou `questoes`): na DPE/RN, 100 questões A a E em 4 grupos de 25, 3 minutos por questão (5 horas). `simpEstrutura()` devolve os grupos e as matérias de cada grupo.
- **Questões** são as reais do banco de Provas (`PROVAS_PUBLICO`), pela disciplina canônica da questão (`q.d`) ou, nas matérias combinadas das provas, por `SIMP_MATERIA_RX`. Anuladas, matérias de outro cargo e legislação de outro estado ficam fora. Meio ambiente, cidade e saúde contam em Difusos e Coletivos (`SIMP_ALIAS`), como no edital.
- **Repartição dentro do grupo** (`simpRepartir`): o edital não divide o grupo por matéria, então cada matéria recebe um mínimo igual e o resto segue a extensão do programa (número de assuntos), limitado ao que há no banco. É hipótese, e a tela diz isso.
- **Tipos**: prova completa, meia prova (13/12/13/12), um grupo e "questões da matéria" (10 questões da matéria do assunto do dia, com gabarito a cada questão). Só prova completa e meia prova entram na evolução da nota (`simpVale`).
- **Durante a prova**: sem gabarito nem fonte até a entrega; dá para trocar ou limpar a resposta, marcar para rever e navegar pelo mapa por grupo. O relógio pausa ao sair da tela e ao reabrir o app (o tempo fora não conta) e entrega sozinho quando zera.
- **Resultado**: nota (acertos × 10 ÷ total), piso do edital (`SIMP_REGRA`) e meta de segurança de 7,00, placar por grupo e por matéria, tempo por questão, revisão das erradas e em branco com a fonte. Cada erro vira revisão pelo mesmo caminho de Provas (`erroDeProva`).
- **Estado**: `S.ajustes.simProva = { atual, ultimo, hist, vistas }`. Na sincronização, `hist` e `vistas` dos dois aparelhos se somam. As já vistas vão para o fim da fila do sorteio.

## Missão da prova

- `PLANOS_PROVA` guarda a data prevista, a página do plano e as fases datadas (as mesmas de `plano-dpern-2027.html`; o teste confere).
- `missaoProva()` dá dias para a prova e fase atual; `missaoPratica()` indica retomar o simulado aberto, as questões da matéria do dia e o simulado da semana conforme a fase (diagnóstico com meia prova na fase 1, meia prova semanal na fase 2, prova completa semanal nas fases 3 e 4); `missaoCobertura()` conta os assuntos do edital marcados como estudados por grupo.
- `window.DPE_PLANO_RAPIDO(edital, { horasSemana, dias })` cria o cronograma com todas as matérias e os pesos sugeridos pelo edital; `window.DPE_AGENDA_HOJE()` devolve os assuntos de hoje.

## Pesquisar (`busca`)

- Uma pergunta em linguagem natural percorre as bases públicas já guardadas no app: Informativos do STF e do STJ (desde 2019), as 281 edições da Jurisprudência em Teses do STJ, todas as súmulas do STF e do STJ, temas de repercussão geral e repetitivos, e a lei seca; mais a doutrina, os cartões, o glossário, as novidades, os quadros e as dicas da usuária.
- **Não há texto gerado.** O resultado é o trecho oficial, com a fonte, "Copiar com a fonte" e o atalho para a tela de origem.
- **Relevância** (`pqBuscar`): termos raros valem mais, título e tese valem o triplo do inteiro teor, palavras vizinhas da pergunta que aparecem juntas no texto ganham bônus, plural e acento são tolerados, e quem cobre menos de 60% dos termos sai. Julgado recente e artigo muito cobrado sobem um pouco.
- **Pedidos diretos** (`pqDireto`): "art. 312 do CPP", "súmula 231 do STJ", "súmula vinculante 56", "tema 758" abrem no topo como "Resposta direta". "Súmula 7", sem tribunal, traz a do STF e a do STJ.
- Na visão geral, súmulas e temas vinculantes vêm antes dos julgados; os botões de base filtram e mostram a contagem. Sem rede, as bases locais respondem e as demais avisam que ainda não foram baixadas.
- A tela das 281 edições da Jurisprudência em Teses do STJ dividia o id `teses` com "Teses dos tribunais" e estava inalcançável; agora tem a rota `tesesstj` e atalho em Estudar.

### Siglas, sinônimos e erro de digitação

O bloco "busca inteligente" do `app-src.txt` (`bs…`) serve a Pesquisar, Informativos, Teses STJ, Teses dos tribunais, Doutrina, Biblioteca, Glossário e Quadros. É só código e dicionário: funciona sem rede.

- **Siglas** (`BS_SIGLAS`): "HC" vale como palavra inteira e também acha "habeas corpus". As de classe de processo (HC, REsp, ADI) só valem da sigla para o nome; as que são palavra comum em minúsculas (RE, AI, ED) só valem em maiúsculas.
- **Sinônimos**: `BS_IGUAIS` vale em todos os sentidos (insignificância e bagatela); `BS_SINONIMOS`, só do jeito de falar para o termo oficial ("comida" procura "alimento"). O que foi digitado continua valendo.
- **Erro de digitação** (`bsCorrige`): só a palavra de 4 letras ou mais que não existe em lugar nenhum da base é trocada pela mais parecida (uma letra de diferença; duas, a partir de 8 letras). A tela avisa: "Não achei “preventva”. Mostrando resultados para “preventiva”.". Uma palavra certa que a base não tem também pode ser trocada por uma parecida; por isso o aviso.
- **Número de lei** com ou sem ponto: "11343" e "11.343" dão o mesmo resultado.
- **Para acrescentar um termo**, edite uma das três listas. `tests/busca-inteligente.test.mjs` confere que o destino existe nas bases públicas e que os atalhos do Cronograma continuam achando o julgado de origem.
- Fora desta busca: Lei seca, Caderno e o filtro de assuntos do Cronograma.

### Base de súmulas (`arquivos/sumulas/sumulas.json`)

- **1.474 súmulas**, só de fonte oficial: 736 do STF, 62 vinculantes (a 30 foi aprovada e nunca publicada: o portal diz "pendente de publicação") e 676 do STJ. Cada uma tem número, enunciado, data (ISO), a referência da data (`ref`: sessão plenária, publicação no DJE ou órgão e data do julgamento), a situação quando o tribunal marca (`cancelada`, `revogada`, `superada`, `alterada`) e a nota oficial (`obs`: quem cancelou, quando, a redação anterior).
- **Fontes:** STF, PDF "Súmula do STF - Completo" (enunciado, data de aprovação e observação) mais a lista "Aplicação das Súmulas no STF" do portal (situação atual e endereço de cada súmula); súmulas vinculantes, a página de cada uma no portal; STJ, o PDF "Enunciados das Súmulas do STJ" em ordem crescente (versão de 05/12/2025, até a 676). A consulta `scon.stj.jus.br` recusa acesso automático; o PDF sai do mesmo sistema.
- **Coletor:** `python ferramentas/conteudo/sumulas/coletar.py cache/ saida/` e depois `cp saida/sumulas.json arquivos/sumulas/` (requer `beautifulsoup4`, `lxml` e `pymupdf`). Ele para com erro se faltar número, enunciado ou data, e avisa quando o PDF e a lista do STF divergem na situação (vale a lista, que é mais nova: súmulas 563 e 584).
- **No app:** `pqCarregar` baixa o arquivo sob demanda (cerca de 490 KB; o service worker guarda) e `pqDocsSum` junta a base às súmulas do pacote público (`TESES_PUBLICO`) e da aba Defensoria sem repetir: a que já existe no app fica com o atalho "Abrir em Teses dos tribunais" e só ganha a situação e a data; a que só existe na base oficial mostra "Ver no site do STF/STJ".
- **Situação marcada:** o selo traz "(cancelada)", "(revogada)", "(superada)" ou "(alterada)", uma linha diz "Não está mais em vigor: súmula cancelada." com a nota do tribunal, o cartão muda de cor (`.pq-fora`) e "Copiar com a fonte" leva a situação na citação. Súmula fora de vigor perde 40% da pontuação e fica abaixo das vigentes; a alterada continua em vigor e só avisa que vale a redação nova.
- **Limite:** a situação é a que o próprio tribunal registra. O STF marca só 12 das 736 súmulas; muitas das antigas perderam o objeto sem cancelamento formal (tratam de leis revogadas ou de Constituições anteriores) e aparecem como vigentes. O STJ marca 29 canceladas, 1 revogada e 5 alteradas.

### Informativos de 2019 em diante

Os julgados da pesquisa vêm de `arquivos/informativos/` (16 arquivos, 6.357 julgados, 22,9 MB; ver [Informativos](INFORMATIVOS.md)). `pqCarregar` baixa tudo na primeira pesquisa e o service worker guarda. Julgado mais recente continua subindo um pouco na ordenação (`pqBuscar`), então o de 2019 só passa à frente quando cobre melhor a pergunta. O índice "jurisprudência que cita o artigo" da Lei seca foi regerado com esses anos: 41 leis, 2.752 artigos e 9.522 citações (eram 1.784 artigos e 4.719 citações).

Sem rede, as bases já baixadas respondem, as súmulas do pacote público também, e o que falhou é tentado de novo a cada pesquisa (`pqFalta`).

## Dados da Pesquisa guardados entre as atualizações

Informativos, Jurisprudência em Teses, súmulas e citações por artigo somam mais de 25 MB. O cache do app troca de nome a cada publicação (`carimbar_cache.mjs`), e esses arquivos eram baixados de novo na primeira pesquisa depois de cada versão. Agora:

- a publicação roda `node ferramentas/ci/versao_dados.mjs _site`, que grava `arquivos/dados-versao.json` com a versão de cada arquivo (começo do SHA-256 do conteúdo publicado). O arquivo não fica no repositório;
- o `sw.js` (`dadoGuardado`) guarda esses arquivos no cache `revisao-dpe-dados`, que a ativação de uma versão nova preserva, com a versão na chave (`...stf-2019.json?v=abc123`). Mesmo conteúdo, nada é baixado; arquivo alterado, só ele é baixado e a cópia anterior sai;
- o manifesto é pequeno e vem da rede primeiro (relido a cada 5 minutos), com a cópia guardada quando não há internet. Sem manifesto (prévia local) ou para arquivo fora dele, vale o caminho comum do service worker.

Uma pasta nova de dados precisa entrar em `PASTAS_DE_DADOS` (`versao_dados.mjs`) e em `DADO_RX` (`sw.js`); o teste `tests/dados-persistentes.test.mjs` confere que as duas listas casam e executa o service worker com cache e rede de mentira.

## Hoje como painel

`organizacao.js` (`painelHoje`) reorganiza o roteiro sem trocar os nós originais (os três passos, os assuntos do Cronograma e o botão da revisão continuam os mesmos):

1. **Barra de foco**: cronômetro de 25 minutos, modo Foco (só no Hoje, esconde o menu e os blocos de baixo), tema claro/escuro e atalhos (Cronograma, Simulado, Pesquisar, Plano da prova).
2. **Roteiro do dia**: saudação, contadores, linha do tempo dos assuntos de hoje mais Revisão e Questões, e a fase do plano. Sem cronograma, oferece montar o plano em um toque (horas por dia e dias da semana).
3. **Próximo passo**: o assunto pendente com a ação principal, "10 questões da matéria" e "Já estudei: marcar"; sem assunto nem cartão pendente, indica o simulado da semana.
4. **O dia inteiro**: os três passos de sempre, recolhidos quando o próximo passo já diz o que fazer.
5. **Três blocos**: Biblioteca e Lei seca (leis na ordem do edital, novidade, busca), Treinar e fixar (simulado, só errados, questões da matéria, modos) e Análise do edital (assuntos estudados por grupo e placar do último simulado).

`interface.js` põe legenda sob cada item do menu (`data-rd-sub`, sem mudar o rótulo da aba), o cartão da trilha com o anel da meta de hoje, e no cabeçalho o concurso com os dias que faltam, a busca, as novidades e o nível. Os estilos estão no fim de `interface.css`, só com tokens.

Testes: `tests/simulado-prova.test.mjs`, `tests/missao-prova.test.mjs`, `tests/pesquisa.test.mjs`, `tests/painel-hoje.test.mjs`; para os dados da pesquisa, `tests/aba-informativos.test.mjs` e `tests/citacoes-lei.test.mjs`.

## Autópsia do erro (dezembro de 2026)

O app já perguntava o motivo do erro nos **cartões** (não sabia, confundi dois institutos, caí na pegadinha, distração). A Autópsia leva a mesma pergunta às **questões de prova**, onde o erro custa ponto, e acrescenta duas causas que só existem na prova: **chutei** e **faltou tempo**.

- **Onde pergunta.** No resultado do simulado no formato da prova, cada questão errada ou em branco traz a pergunta logo abaixo, sem precisar abrir a questão. Nas provas anteriores, a pergunta aparece assim que a resposta errada é corrigida. Um toque grava; tocar em outra causa troca; tocar de novo na mesma desfaz.
- **O que mostra.** O resultado do simulado ganha o resumo "Autópsia do erro": quantos erros foram classificados, quantos pontos foram por **conteúdo** (não sabia, chutei), **confusão** (confundi com outra regra) e **técnica de prova** (li errado, faltou tempo, distração), a causa mais comum e o que fazer com ela. Para "faltou tempo", o resumo compara o tempo gasto por questão com o tempo dado.
- **Caderno de erros** (aba Progresso). As barras somam cartões e questões, com as seis causas. O "Balanço dos últimos 30 dias" mostra os três destinos e, a partir de 8 erros anotados, o percentual que não é falta de conteúdo. "Treinar" por motivo inclui os cartões criados a partir das questões erradas (quando a criação automática está ligada).
- **Dados.** `S.ajustes.causasQ` guarda uma anotação por questão: `[quando, "pv:<prova>:<n>", causa, origem, grupo]`, com origem `sim` ou `prova`. A causa vazia é a anotação desfeita e fica gravada para a sincronização não trazer a antiga de volta. Na sincronização vale a anotação mais recente de cada questão (`mesclar`); `limparProgresso` descarta o que vier malformado. Os motivos dos cartões continuam em `S.ajustes.erros`.
- **Limites.** A classificação é a que você marcar: o app não deduz a causa. O treino certo ou errado das Novidades ainda não pergunta. A mesma questão errada de novo em outra data mantém uma só anotação, a mais recente.

Teste: `tests/autopsia-erro.test.mjs`.
