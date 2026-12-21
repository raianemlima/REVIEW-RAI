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

- Uma pergunta em linguagem natural percorre as bases públicas já guardadas no app: Informativos do STF e do STJ (desde 2024), as 281 edições da Jurisprudência em Teses do STJ, súmulas e temas de repercussão geral e repetitivos, e a lei seca; mais a doutrina, os cartões, o glossário, as novidades, os quadros e as dicas da usuária.
- **Não há texto gerado.** O resultado é o trecho oficial, com a fonte, "Copiar com a fonte" e o atalho para a tela de origem.
- **Relevância** (`pqBuscar`): termos raros valem mais, título e tese valem o triplo do inteiro teor, palavras vizinhas da pergunta que aparecem juntas no texto ganham bônus, plural e acento são tolerados, e quem cobre menos de 60% dos termos sai. Julgado recente e artigo muito cobrado sobem um pouco.
- **Pedidos diretos** (`pqDireto`): "art. 312 do CPP", "súmula 676 do STJ", "tema 758" abrem no topo como "Resposta direta".
- Na visão geral, súmulas e temas vinculantes vêm antes dos julgados; os botões de base filtram e mostram a contagem. Sem rede, as bases locais respondem e as demais avisam que ainda não foram baixadas.
- A tela das 281 edições da Jurisprudência em Teses do STJ dividia o id `teses` com "Teses dos tribunais" e estava inalcançável; agora tem a rota `tesesstj` e atalho em Estudar.

**Limite da base:** os Informativos cobrem 2024 em diante e as súmulas disponíveis são as recentes do pacote público. Ampliar para anos anteriores ou para todas as súmulas do STF e do STJ é coleta de dados (os coletores estão em `ferramentas/conteudo/informativos` e `ferramentas/conteudo/jurisprudencia_em_teses`).

## Hoje como painel

`organizacao.js` (`painelHoje`) reorganiza o roteiro sem trocar os nós originais (os três passos, os assuntos do Cronograma e o botão da revisão continuam os mesmos):

1. **Barra de foco**: cronômetro de 25 minutos, modo Foco (só no Hoje, esconde o menu e os blocos de baixo), tema claro/escuro e atalhos (Cronograma, Simulado, Pesquisar, Plano da prova).
2. **Roteiro do dia**: saudação, contadores, linha do tempo dos assuntos de hoje mais Revisão e Questões, e a fase do plano. Sem cronograma, oferece montar o plano em um toque (horas por dia e dias da semana).
3. **Próximo passo**: o assunto pendente com a ação principal, "10 questões da matéria" e "Já estudei: marcar"; sem assunto nem cartão pendente, indica o simulado da semana.
4. **O dia inteiro**: os três passos de sempre, recolhidos quando o próximo passo já diz o que fazer.
5. **Três blocos**: Biblioteca e Lei seca (leis na ordem do edital, novidade, busca), Treinar e fixar (simulado, só errados, questões da matéria, modos) e Análise do edital (assuntos estudados por grupo e placar do último simulado).

`interface.js` põe legenda sob cada item do menu (`data-rd-sub`, sem mudar o rótulo da aba), o cartão da trilha com o anel da meta de hoje, e no cabeçalho o concurso com os dias que faltam, a busca, as novidades e o nível. Os estilos estão no fim de `interface.css`, só com tokens.

Testes: `tests/simulado-prova.test.mjs`, `tests/missao-prova.test.mjs`, `tests/pesquisa.test.mjs`, `tests/painel-hoje.test.mjs`.
