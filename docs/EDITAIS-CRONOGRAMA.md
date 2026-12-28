# Cronograma por assuntos dos editais de Defensoria

## O que mudou

O cronograma deixou de repetir uma lista de disciplinas com poucos minutos todos os dias. Agora distribui **blocos de estudo de assuntos do programa escolhido**, alterna disciplinas e continua o ciclo entre semanas. A Biblioteca própria aparece primeiro: quando há cartões relacionados ao assunto, o bloco mostra seus temas e perguntas e oferece acesso direto a esses conteúdos. Cartões são revisão complementar, não a medida de conclusão do edital.

O catálogo reúne **18 editais de carreira, de 16 estados**, com 253 rubricas e 5.364 tópicos/unidades extraídas, incluindo seus subtemas. O recorte dos arquivos recebidos é 2021–2026; isso não representa todos os estados brasileiros nem uma janela móvel exata de cinco anos. Foram excluídos documentos de servidores, provas isoladas e o edital antigo do RJ. Contagens de tópicos variam conforme a estrutura de cada documento: não medem dificuldade ou carga equivalente.

## Contrato e manutenção do conteúdo

Os dados permanecem estáticos para o app funcionar sem rede. `arquivos/cronograma-taxonomia.js` é a fonte única dos IDs canônicos, nomes, notas de cobertura, aliases de compatibilidade com o baralho e sinalização `nucleoComum`; hoje o vínculo com o baralho considera o nome e o primeiro alias, enquanto a busca de assuntos consulta o texto/rubrica, não os aliases. O núcleo inicial da interface é derivado da sinalização. `somenteUI: true` identifica uma opção de interface sem rubrica editorial associada. Hoje, 32 IDs canônicos são usados no conteúdo e uma entrada é apenas de interface.

`arquivos/cronograma-conteudo.js` preserva o recorte documental por edital: `id`, `fonte`, `disciplinas` e, quando existentes, `fonteUrl` e `lacunas`. Cada rubrica conserva seu `id`, nome, `canonicais` e `topicos`; `canonicais` é um vínculo de zero ou mais IDs à taxonomia. O array pode ficar vazio quando a fonte traz uma rubrica — como Português ou legislação estadual — que não tem correspondência segura no catálogo canônico. Rubricas combinadas podem apontar para mais de um ID, sem dividir nem duplicar o texto original. Cada tópico mantém `id`, título, texto e `pagina` (texto não vazio ou inteiro positivo que identifica página/localizador), além de arrays de `leis` e `juris`, que podem estar vazios. Os perfis em `cronograma-pesos.js` apontam para IDs ligados ao conteúdo do mesmo edital; grupos sem `subjects` representam áreas da fonte sem vínculo seguro.

O texto de cada edital é um registro histórico da fonte recebida, não uma cópia canônica para deduplicar. Mesmo quando textos de tópicos são iguais, mantenha cada ocorrência, ID e localizador sob seu edital; correções devem ser feitas conferindo o documento de origem, sem completar lacunas por memória. IDs de edital, rubrica e tópico são chaves estáveis usadas por planos e progresso sincronizados: não os renomeie sem migração explícita.

O carregamento offline é `cronograma-taxonomia.js` → `cronograma-conteudo.js` → `cronograma-motor.js` → `cronograma.js`; os arquivos estão no CORE do service worker. A validação executa os módulos de dados em VM isolada, sem DOM, rede ou acesso ao processo, e verifica tipos, campos obrigatórios, IDs únicos e referências entre taxonomia, rubricas e pesos. Para testar localmente, use `npm ci --ignore-scripts`, `npm test` e `npm run check`; a verificação de publicação também valida o contrato quando recebe a pasta pronta do site.

## Como montar seu plano

1. Abra **Cronograma**, pelo acesso em Hoje ou Ajustes. Escolha seu edital. Todas as rubricas do programa ficam disponíveis, mesmo quando não existem cartões delas no app.
2. Informe **horas semanais, dias e duração preferida dos blocos**. O mínimo para um dia de conteúdo é 15 minutos. Escolha uma carga que você consiga sustentar.
3. Selecione disciplinas e expanda seus **assuntos**. Use a busca para encontrar temas, como alimentos ou execução. Desmarque os assuntos que não deseja incluir.
4. Confira os percentuais sugeridos e a agenda. Você pode dividir igualmente ou editar com vírgula/ponto, como `7,69`. Ao confirmar um percentual, as outras disciplinas dividem o saldo; o total fecha em 100,00%.
5. Navegue pelas semanas e, se necessário, **escolha outro assunto em um bloco**. Salve e ative somente quando a distribuição estiver adequada.

No modo **Núcleo comum**, escolha também o **programa que fornece os assuntos**. O núcleo compara disciplinas recorrentes; não é um edital real e não justifica misturar programas locais de diferentes estados.

## Por que algumas matérias aparecem em outra semana?

Com muitas disciplinas e pouco tempo, não é viável estudar todas diariamente. O motor monta um ciclo de várias semanas, garantindo visita às disciplinas selecionadas com percentual positivo e assuntos marcados. A tela informa as matérias que ainda entrarão no ciclo. Uma disciplina com 0% ou nenhum assunto marcado fica explicitamente fora da agenda.

Por exemplo, com três horas semanais e várias disciplinas, o plano cria poucos blocos por dia, em vez de distribuir três minutos para cada matéria. Restos pequenos são incorporados aos blocos. As somas diária e semanal são calculadas em minutos inteiros, com ajustes de arredondamento quando necessários.

Percentuais orientam **prioridade aproximada de visitas**. A visita mínima a cada disciplina e a duração dos blocos podem afastar o tempo real da proporção exata, principalmente em cargas pequenas. Eles não são pesos oficiais individuais de aprovação. A fonte da objetiva é mostrada quando existe; grupos são tratados sem duplicar rubricas combinadas. Sem ponderação verificável, a sugestão é equilibrada e identificada como tal.

A sequência automática percorre os assuntos antes de voltar ao início. Uma escolha manual entra nessa sequência, evitando repetição automática precoce. Repetir manualmente um assunto ainda não concluído continua sendo possível. O horizonte navegável atual é de 52 semanas.

## Dias perdidos: replanejar até a prova

O rodízio segue o calendário: um assunto que passou do dia sem ser marcado como estudado fica para trás. Quando isso acontece, o **Hoje** avisa quantos assuntos estão atrasados e o **Cronograma** mostra o quadro **Dias perdidos**, com o botão **Replanejar até a prova**.

- Todos os assuntos ainda não estudados (atrasados e futuros) são redistribuídos de hoje até a véspera da prova. Se algum assunto de hoje já foi estudado, hoje fica como está e a redistribuição começa amanhã.
- Quando nem tudo cabe, os blocos são repartidos pelo peso de cada matéria. O quadro lista o que ficou sem dia e estima as horas por semana que resolveriam. Dentro da matéria vale a ordem do edital, não uma medida de incidência.
- Quando sobra tempo, os blocos finais viram revisita.
- O que já foi estudado, os cartões e o FSRS não mudam. Os dias passados ficam registrados como estavam.
- As trocas manuais de assunto em blocos futuros são desfeitas ao replanejar; as feitas depois valem.
- Mudar horas, dias, matérias ou percentuais e salvar refaz a distribuição. **Voltar ao rodízio comum** desfaz o replanejamento.
- A data é a de Ajustes ou, sem ela, a prevista no edital (hoje só a DPE/RN). Sem data, o quadro pede que ela seja informada.

O plano salvo ganha `replano` (`em`, `desde`, `ate`, `fila`, `passado`) e `desdeDia`, a data de ativação. Planos antigos, sem esses campos, continuam iguais. Testes: `tests/cronograma-replanejar.test.mjs`.

## O que estudar em cada bloco

Expanda **Assunto completo e materiais**. O bloco começa por **Já temos na plataforma**, com os cartões relacionados encontrados na Biblioteca, seus temas e uma prévia da pergunta. Use **Abrir estes conteúdos na Biblioteca** para consultar respostas, explicações, notas e situação de revisão dentro do app. Se não houver correspondência específica, o bloco informa essa lacuna e oferece a disciplina para consulta ampla na Biblioteca.

As consultas externas ficam recolhidas em **Conferência complementar (opcional)** quando já existe conteúdo próprio. Elas ficam abertas como fallback quando não há cartão específico. Assim, LexML, STF e STJ servem para confirmar texto, vigência, tese e jurisprudência — não substituem o material didático da plataforma quando ele existe.

- **Conteúdo jurídico:** leia os conceitos e a lei/artigo indicado, quando houver; consulte STF/STJ para estudar a tese, o contexto e os limites do precedente. Resolva questões do assunto e registre dúvidas.
- **Português:** estude a regra gramatical e exemplos, faça questões e use o VOLP/ABL para dúvidas de grafia. O VOLP não substitui uma gramática.
- **História e Geografia locais:** confira o estado e o período exigidos; consulte informações históricas/territoriais do IBGE e a bibliografia do edital.

Quando o item não numera uma lei ou precedente, o app informa essa ausência. **Não inventa artigos, súmulas, temas ou acórdãos.** Os links abrem portais de consulta, não um julgado individual previamente selecionado ou material completo já verificado. O texto do item ajuda a delimitar a pesquisa. Confira vigência, retificações e bibliografia específica antes de estudar.

Fontes oficiais de consulta verificadas:

- [LexML](https://www.lexml.gov.br/): pesquisa de normas; a consulta pode exigir verificação de conexão.
- [STF](https://portal.stf.jus.br/jurisprudencia/) e [STJ](https://www.stj.jus.br/sites/portalp/paginas/Sob-medida/Advogado/Jurisprudencia/Pesquisa-de-Jurisprudencia.aspx): jurisprudência, súmulas e informativos.
- [VOLP/ABL](https://www.academia.org.br/nossa-lingua/busca-no-vocabulario): consulta lexical e ortográfica.
- [IBGE Cidades](https://cidades.ibge.gov.br/): informações históricas, territoriais e estatísticas.

### Complemento do Rio de Janeiro

O anexo enviado do RJ não continha o programa detalhado. Foi utilizado o complemento oficial **Relação de Pontos das Matérias**, publicado pela banca em 08/06/2026, identificado separadamente no catálogo e disponível na [página do concurso FGV](https://conhecimento.fgv.br/concursos/dperj2026).

O [documento de pontos](https://conhecimento.fgv.br/sites/default/files/concursos/pontos-das-materias_dpe-rj.pdf) mantém ponto e alínea como localizador. Os assuntos de Tutela Coletiva estão compartilhados com Processo Civil nessa relação; o app mostra a rubrica combinada, sem fabricar uma lista independente ou contar o conteúdo duas vezes.

### Edital DPDF 2026 (servidor)

O catálogo também traz o **Edital nº 1 – DPDF, de 26/10/2026** (DODF nº 199), para o cargo de **Analista de Apoio à Assistência Judiciária – Direito e Legislação**. É um cargo de servidor, por isso o programa tem `cargo: "servidor"` e fica **fora do relatório de frequência dos editais de Defensor** (aba Progresso); no Cronograma ele aparece como “DPDF · Analista Direito e Legislação (servidor)”.

- Conteúdo: Conhecimentos Básicos (7 rubricas) e Conhecimentos Específicos do Cargo 1 (11 rubricas), 233 tópicos extraídos do Anexo I com localizador `DODF nº 199, p. N`. Cargos de Contabilidade e Informática não foram incluídos. A extração uniu quebras de página e removeu cabeçalhos/rodapés do DODF sem completar texto por memória; a numeração anômala de Direito Penal (item 28 impresso como 42) está registrada em `lacunas`.
- Pesos: perfil `tipo: "pontos"`, com valor = questões × peso (básicos peso 1 = 21 pontos; específicos peso 2 = 98 pontos; total 119). Cada grupo tem o mesmo nome da rubrica, então a sugestão de percentuais usa a pontuação da própria rubrica; o vínculo canônico de LODF/LC 828 e do Regime Jurídico serve para relacionar a Biblioteca e não soma pontos a outras rubricas.
- Plano: o campo opcional `plano` aponta para `plano-dpdf-2026.html`, página offline com diagnóstico, prioridades, fases até 21/02/2027, piloto de quatro semanas, modelo de sessão, treino discursivo, acompanhamento e checklist das datas do edital (salva só no aparelho). O Cronograma mostra o link “Plano estratégico deste edital” ao escolher esse programa; só aceita um `.html` da raiz do site.
- Contrato: `cargo` (opcional) aceita `"defensor"` ou `"servidor"`; `plano` (opcional) aceita apenas `nome-do-arquivo.html`. Ambos são verificados por `ferramentas/ci/validar_conteudo.mjs`. Testes: `tests/plano-dpdf-2026.test.mjs` e `tests/dashboard-editais.test.mjs`.

### Edital DPE/AM 2026 (servidor, cargo R)

O catálogo traz o **Edital nº 01/2026 da DPE/AM** (FCC) para **Analista Jurídico de Defensoria – Ciência Jurídica**: `cargo: "servidor"`, fora do relatório de frequência dos editais de Defensor, com 11 rubricas e 173 tópicos do Anexo II e localizador `PDF p. N`. O perfil de pesos usa `tipo: "questoes"` (20 Gerais e 40 Específicas), porque pelo item 9.2 toda questão vale o mesmo: usar questões × peso, como na DPDF, daria 80% aos Específicos em vez de 67%. O plano offline é `plano-dpeam-2026.html`. Método, limites e como atualizar: [DPE/AM 2026](DPE-AM-2026.md). Testes: `tests/plano-dpeam-2026.test.mjs`.

## Metas de assuntos e revisão são diferentes

Em **Hoje**, acompanhe os assuntos planejados e marque **Estudei este assunto** após estudar. A conclusão é registrada pelo aluno: não é automática pelo relógio, não comprova domínio e não altera a nota ou o intervalo FSRS de um cartão.

A revisão complementar é opcional. Seu tempo **sai das horas semanais informadas**, não é uma carga extra. Ao escolher zero minutos de revisão, as preferências existentes de cartões são preservadas. Ao reservar revisão e autorizar a aplicação às metas, o app ajusta apenas essa parte da rotina de cartões. Uma reserva que não deixa pelo menos 15 minutos de conteúdo por dia é rejeitada com uma orientação, em vez de zerar silenciosamente as metas.

Um assunto extenso pode exigir mais tempo que um bloco. Você pode retomá-lo ou escolher outro assunto; os blocos são capacidade de estudo, não promessa de concluir o tópico. A agenda avança por calendário. Não transfere automaticamente todos os assuntos não concluídos para amanhã; consulte as semanas anteriores e ajuste seu plano quando necessário.

## Dados e planos anteriores

O plano permanece em `S.ajustes.cronograma`; conclusões ficam em `S.ajustes.cronogramaProgresso`. Ambos usam a persistência e o backup existentes. O merge preserva registros de assuntos diferentes e usa o registro mais recente para marcação/desmarcação do mesmo assunto.

Abrir um plano antigo, ativo ou pausado, não o sobrescreve nem substitui seus percentuais automaticamente. A versão por assuntos é aplicada somente ao salvar. Conteúdo protegido, FSRS, notas de revisão, autenticação e metacognição permanecem intactos.

## Navegação móvel

A barra inferior fica diretamente no `body`, fixa na janela e com espaço inferior reservado, incluindo a área segura. Não ocupa uma posição no meio da página ao rolar. Durante edição de campos no celular, recolhe temporariamente e retorna ao sair do campo, para não encobrir reflexão ou teclado. Os controles originais, IDs e listeners são reaproveitados.

## Verificação e limites

Os testes usam código real com baralho fictício e rede bloqueada: cobrem conteúdo, rodízio, minutos, escolhas, percentuais, plano legado, orçamento de revisão, conclusão/backup/merge e publicação. Uma revisão independente identificou repetição precoce após escolha manual e alteração de pesos de plano pausado; ambos receberam correção e regressão.

A conferência pontual no Chromium utilizou larguras de 320, 390 e 1440 pixels, agenda longa, Hoje e reflexão; mediu barra, rolagem, foco e alcance das ações finais. Isso **não é certificação de Safari/iPhone nem teste autenticado de produção ou offline real**. A cópia pública é validada sem os segredos dos materiais protegidos.

O catálogo é estático e derivado das fontes indicadas. Não monitora retificações futuras, não substitui a conferência do edital original e não disponibiliza uma biblioteca completa de doutrina ou precedentes comentados. A entrega é em branch/PR de revisão, sem publicação ou merge automático.

## Ligação do assunto com o conteúdo do app

Quando o cronograma monta os blocos da semana (prévia) e os assuntos de **Hoje**, cada bloco passa por `DPE_CRONOGRAMA_MOTOR.relacionarConteudo(fontes, consulta)` (em `arquivos/cronograma-motor.js`, função pura e sem DOM). As fontes são as que o app já carrega: `DECK.cartoes`, `DECK.leiseca`, teses (`tsDados().itens`), súmulas (`dpeDados().sumulas`) e questões de provas (`provasDados()`).

Resultados em quatro grupos, com contagem visível no cabeçalho do bloco:

| Grupo | O que entra | Atalho |
|---|---|---|
| Assunto/tema | cartões conceito, comparativo, tese defensiva, certo/errado | Biblioteca filtrada pelo ID do cartão |
| Lei e lei seca | cartões `lei_seca` e diplomas da Lei seca (com até 3 artigos sobre o assunto) | aba Lei seca no diploma/artigo |
| Súmulas e jurisprudência | cartões `jurisprudencia`, teses (RG/repetitivos), súmulas, julgados dos Informativos STF/STJ e teses da Jurisprudência em Teses do STJ | Teses (busca pelo processo/tema), Defensoria (ramo), Informativos (busca pelo processo) ou Teses STJ (edição aberta) |
| Questões | questões reais das provas e cartões de múltipla escolha | Provas, abrindo a questão |

Critérios: título do assunto (sem numeração e subitens) reduzido a raízes de palavras, números das leis citadas no item do edital (`Lei nº 11.343/2006` → `11343`), referências numeradas (Súmula/SV/Tema) e compatibilidade da disciplina (ID do baralho ou ramo/matéria). Itens de outra disciplina só entram por referência citada. É busca por correspondência, não curadoria: a interface avisa isso e, sem resultado interno, abre as fontes oficiais externas. Navegar pelos atalhos não cria nem altera estado FSRS. Testes: `tests/cronograma-busca.test.mjs`.

### Informativos e Jurisprudência em Teses no Cronograma

Os Informativos (22,9 MB, desde 2019) e a Jurisprudência em Teses do STJ (2,7 MB) só baixam quando a aba abre, então a ligação com os assuntos é calculada na publicação, sem serviço externo e sem peso no celular. O resultado fica em `arquivos/cronograma-juris.json` (cerca de 850 KB: total por assunto e os 3 primeiros julgados), que o Cronograma baixa uma vez e o service worker guarda.

**Como liga** (`ferramentas/conteudo/ligacao_sentido.mjs`): aprende o vocabulário com os próprios julgados e editais (análise semântica latente), divide o assunto em título e subitens e compara cada ponto com o título e a tese do julgado por sentido, peso das palavras e expressões em comum. Siglas e números de lei valem pelo tema (Lei 9.099 = juizados especiais). Matéria diferente exige mais evidência. Abaixo do limite de confiança (`LIMITE`), o assunto fica sem julgado: é melhor não mostrar do que mostrar um errado.

- Gerar: `node ferramentas/conteudo/cronograma_juris.mjs` (cerca de 40 segundos). A publicação gera de novo a cada push, então o índice acompanha informativos, teses e editais novos. `--checar` só confere se o arquivo está em dia.
- Sem o índice (primeira abertura sem internet), o Cronograma mostra só o conteúdo do baralho.
- Processo em segredo de justiça não tem número: nesses julgados o botão busca pelo começo do título.
- Pertinência do primeiro julgado, em 28/12/2026, lida pelo Claude por título e tese em 60 assuntos sorteados entre os que tinham julgado: com a ligação antiga, por palavras, 24 pertinentes, 13 fracos e 23 errados; com a nova, 42 pertinentes, 3 fracos, 2 errados e 13 assuntos sem julgado (um deles tinha um pertinente antes). A leitura não foi revisada por um jurista.
- Cobertura: 3.747 de 6.059 assuntos (62%) têm julgado; eram 4.236 (70%), com muitos errados. Na DPE/RN, 175 de 289.

Teste: `tests/cronograma-juris.test.mjs`.
