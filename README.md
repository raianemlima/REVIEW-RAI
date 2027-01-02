# Revisão Espaçada DPE

App de flashcards com revisão espaçada (FSRS) para a Defensoria Pública. É um site instalável (PWA): funciona offline e pode ser adicionado à tela inicial do celular.

Os dados de estudo ficam salvos no navegador do aparelho. Use "Exportar backup" nos ajustes para guardar uma cópia ou levar o progresso para outro aparelho.

## Instalar no celular
- **Android (Chrome):** menu ⋮ → "Instalar app".
- **iPhone (Safari):** Compartilhar → "Adicionar à Tela de Início".

## Acesso restrito
O baralho fica em `deck.enc`, separado do `index.html`, cifrado com AES-256-GCM e chave derivada com PBKDF2. Sem a chave, o conteúdo não pode ser lido. O código do aplicativo fica em `app-src.txt` e nos módulos públicos; ele não contém o baralho.

- **Nunca** coloque o arquivo-fonte (sem criptografia) neste repositório. Guarde-o fora dele.
- Para gerar uma nova versão ou trocar a senha, o build cria `index.html`, `deck.enc` e `app-src.txt` a partir do arquivo-fonte:
  `SENHA='nova-senha' node build.mjs caminho/fonte.html index.html`
- Depois de trocar a senha, atualize a senha no Supabase (a que a função `chave_do_app` entrega) e aumente o número da versão em `sw.js` (`CACHE`). Na publicação, o nome do cache também ganha um carimbo do conteúdo (`ferramentas/ci/carimbar_cache.mjs`), para o app instalado sempre receber a versão nova. Quem tem conta liberada recebe a chave nova sozinho ao abrir o app.
- O acesso ao conteúdo é **só pela conta**: não existe mais "senha de acesso" para digitar. A chave offline fica vinculada ao UID Supabase que a recebeu; outra conta não pode reutilizá-la. O app confirma a assinatura online a cada 7 dias e remove a chave quando o Supabase nega o acesso. Na primeira abertura desta versão, aparelhos com chave antiga podem precisar de internet e de um novo login para vincular a conta; depois disso, o uso offline continua disponível.
- Configuração de segurança do Supabase: [`supabase/seguranca.sql`](supabase/seguranca.sql).
- Senha compartilhada do baralho, limites da proteção, detecção de compartilhamento e rotação da senha: [`docs/SEGURANCA-CONTEUDO.md`](docs/SEGURANCA-CONTEUDO.md).
- Cobrança e liberação automática pelo Asaas: [`docs/ASAAS.md`](docs/ASAAS.md).
- Divulgação (página de vendas no domínio, material gratuito com captação de e-mail, cupons de parceiro, depoimentos e links com UTM): [`docs/DIVULGACAO.md`](docs/DIVULGACAO.md).

## Por onde começar

A tela **Hoje** é um roteiro de três passos: estudar o assunto do dia no Cronograma, revisar os cartões do que já foi estudado e, se quiser, praticar com questões. O restante fica recolhido em "Mais", e a barra mostra só Hoje, Estudar, Biblioteca, Lei seca e Progresso. Veja [Visão limpa](docs/ORGANIZACAO.md).

## Carregamento inicial e uso offline

O HTML contém apenas o shell, o gate e referências aos recursos. O gate só descriptografa o baralho e executa `app-src.txt`/módulos após validar a chave; o service worker pré-armazena os arquivos do `CORE` para preservar a abertura offline. Ao mudar nomes ou dependências, atualize `CORE`, a lista de arquivos copiados em `.github/workflows/pages.yml` e o validador de publicação; mantenha `CACHE` e `APP_CACHE` sincronizados.

## Sincronizar notebook e celular
O progresso pode ser sincronizado por um repositório privado seu no GitHub. Veja [`docs/SINCRONIZAR.md`](docs/SINCRONIZAR.md).

## App no celular (PWA)
O site se instala como aplicativo, sem lojas e sem custo. Veja [`docs/INSTALAR-PWA.md`](docs/INSTALAR-PWA.md).

## Estudo direcionado

Erro em questão vira cartão e puxa a fila de revisão, o mapa de incidência cruza banca, edital e baralho, as lacunas treinam prazos e percentuais da lei seca e das novidades, e uma varredura mensal avisa o que saiu de novo: [`docs/ESTUDO-DIRECIONADO.md`](docs/ESTUDO-DIRECIONADO.md).

## Metacognição: planejar, monitorar e refletir

O planejamento e a reflexão são opcionais. O app compara confiança e resultado sem tratar um acerto isolado como domínio, e diferencia questões com gabarito de autoavaliação. Consulte o [guia de metacognição](docs/METACOGNICAO.md) para entender os indicadores, o backup e os testes com dados fictícios (`npm ci --ignore-scripts` e `npm test`).

## Rotina diária sustentável

A meta padrão é de 10 cartões diferentes, ajustável, sem confundir toda a fila com obrigação diária. O bloco tem até 10 cartões e tentativas limitadas; **Hoje, só 5** reduz a meta somente naquele dia. XP e missões ficam em áreas opcionais. Leia o [guia da rotina diária](docs/ROTINA-DIARIA.md) para conhecer a seleção, a retomada e os limites.

## Cronograma por editais

Em **Cronograma**, o aluno escolhe um edital de Defensoria, horas por semana, dias, disciplinas e percentuais de distribuição. O plano usa 18 editais de carreira de 16 estados como referência, com sete áreas presentes no corpus e matérias estaduais opcionais. Ao ativar a aplicação às metas, o tempo diário, a meta de cartões e as disciplinas compatíveis entram no mesmo armazenamento sincronizado do app. Leia o [diagnóstico dos editais e do cronograma](docs/EDITAIS-CRONOGRAMA.md) para ver o método e os limites da amostra.

Os cartões são de **revisão**: um cartão novo só entra na revisão diária depois que você marca **Estudei este assunto** no Cronograma. O que já está em revisão continua nas datas marcadas. Veja [Revisão depois do estudo](docs/REVISAO-APOS-ESTUDO.md).

Na aba **Progresso**, o **Relatório dos editais** resume a frequência das matérias e os pesos diretamente observados, com filtro por concurso e atalho para usar o edital no Cronograma. O [relatório de matérias e pesos](docs/RELATORIO-MATERIAS-E-PESOS-DPE.md) explica a amostra, a mediana, as faixas e por que pesos por grupo não são repartidos artificialmente.

O Cronograma também inclui o edital da **DPDF 2026 para Analista de Apoio à Assistência Judiciária – Direito e Legislação** (cargo de servidor, fora do relatório dos editais de Defensor), com o [plano estratégico](plano-dpdf-2026.html) offline vinculado.

O Cronograma traz ainda o **Edital 01/2026 da DPE/AM para Analista Jurídico de Defensoria – Ciência Jurídica** (cargo R, FCC, prova prevista em 07/03/2027; servidor, fora do relatório dos editais de Defensor): 173 assuntos em 11 rubricas do Anexo II, com a página do PDF, e o [plano estratégico](plano-dpeam-2026.html) offline, com simulador da nota, mapa do programa, fases datadas e diagnóstico por disciplina. Pelo item 9.2 toda questão vale o mesmo, então a sugestão de percentuais usa o número de questões, e não questões × peso. Veja [DPE/AM 2026](docs/DPE-AM-2026.md). No Aprofundamento, o grupo **Apostila DPE/AM** traz a apostila de estudo, 21 quadros comparativos e o estudo da LC nº 80/1994 × DPE-AM (selados; só aparecem depois da publicação), e 17 assuntos do Cronograma abrem a apostila pelo botão **Ler o resumo**. A lei seca grifada de Administrativo inclui a Lei 9.784/1999 e a Lei 8.987/1995.

O Cronograma também traz o **III Concurso da DPE/RN** pelo Edital nº 1/2026 (Cebraspe, prova objetiva em 04/04/2027): 12 matérias e 289 assuntos do item 17.2, com a página do PDF e as leis citadas, o quadro da objetiva em 4 grupos de 25 questões e o [plano estratégico](plano-dpern-2027.html) offline, com as regras do edital, simuladores da objetiva e da nota final, mapa do programa, método 3 em 1, fases datadas até as discursivas, diagnóstico por matéria e checklist de datas. Em **Hoje**, um toque salva a data da prova. Em **Provas**, a prova da DPE/RN 2015 (Cespe) pode ser resolvida no app com o gabarito definitivo, e o edital, a prova e o gabarito abrem em PDF. Veja [DPE/RN · III Concurso](docs/DPE-RN.md).

O **VII Concurso da DPU** (Edital nº 1, de 30/12/2026, Cebraspe, objetiva em 14/03/2027) tem programa próprio no Cronograma (25 matérias, 484 blocos com prioridade A, B ou C), simulado de certo ou errado com desconto por erro e [plano estratégico](plano-dpu-2027.html). O plano fica ao lado do da DPE/RN, sem apagar nada. Ver [DPU](docs/DPU.md).

A tela **Hoje** é um painel: roteiro do dia em linha do tempo, próximo passo, plano da prova em um toque e três blocos (Biblioteca e Lei seca, Treinar e fixar, Análise do edital). O **Simulado no formato da prova** monta a objetiva do edital (DPE/RN: 100 questões em 4 grupos de 25, com relógio) com questões reais, dá nota e placar por grupo e manda os erros para a revisão. **Pesquisar** leva uma pergunta a todas as bases públicas do app (Informativos do STF e do STJ desde 2019, Jurisprudência em Teses do STJ, as 1.474 súmulas do STF e do STJ com a situação oficial, temas, lei seca) e devolve o texto oficial com a fonte. Veja [Simulado, Pesquisa e painel](docs/SIMULADO-PESQUISA-PAINEL.md).

O leitor de **Lei seca** mostra grifos, questões por artigo e jurisprudência da lei seca grifada quando ela é publicada cifrada, e, para qualquer lei, a jurisprudência do STF e do STJ que cita cada artigo (índice público gerado dos Informativos e das Teses), a doutrina ligada pela base legal, camadas que ligam e desligam cada parte e a ordem de leitura das leis pelo edital escolhido. As demais leis ganham marcação colorida automática: prazos e números, exceções e vedações, deveres e competências, e definições legais. Veja [Lei seca](docs/LEI-SECA.md).

O Aprofundamento traz os **Resumos por matéria**: um e-book por matéria (Constitucional, Administrativo, Civil, Consumidor, Processo Civil, Penal, Processo Penal e Execução, Direitos Humanos, Difusos e Coletivos, Criança e Adolescente, Defensoria Pública), com resumos curtos e objetivos, assunto por assunto, que servem à **DPE/RN** e à **DPDF 2026** ao mesmo tempo. No Cronograma, cada assunto desses editais ganha o botão **Ler o resumo**, que abre o e-book no ponto certo. O conteúdo vai selado no repositório e só entra no baralho na publicação. Veja [Resumos por matéria](docs/RESUMOS-POR-MATERIA.md).

Há também os **Pontos de prova**: doze e-books de revisão no Aprofundamento (Criminologia, Administrativo, Tributário, Pessoa com Deficiência, Civil, Penal, Consumidor, quatro de Processo Civil e a interface CPC e Direito Civil), com quadros, súmulas e pegadinhas, já atualizados pela Lei 14.133/2021, pela Lei 14.230/2021 e pela reforma tributária. O texto vai selado no repositório. Veja [Pontos de prova](docs/PONTOS-DE-PROVA.md), com a cobertura e os limites de cada um. O Aprofundamento também traz os livros completos de Criminologia, Pessoa com Deficiência, Administrativo e Tributário ([Livros completos](docs/EBOOKS-PDF.md)).

Para a **DPE/RN**, o Aprofundamento abre com os **E-books conferidos**: doze e-books (Princípios Institucionais, Constitucional, Direitos Humanos, Administrativo, Civil, Processo Civil, CDC e Difusos, ECA, Penal, Processo Penal, Execução Penal e Lei da Dosimetria) com o texto integral e, em caixas, as correções, atualizações, súmulas, teses e julgados da conferência de 22/12/2026. O texto vai selado no repositório. Veja [E-books conferidos](docs/EBOOKS-CONFERIDOS-DPERN.md).

O arquivo interativo [Direitos Humanos · DPESP](direitos-humanos-dpesp.html) separa o núcleo recorrente dos programas, as ampliações do X Concurso e a comparação com o III Concurso da DPE-RN. Ele funciona offline, tem busca, filtros, modo escuro, impressão e checklist salvo apenas no navegador.

## Interface integrada ao design fornecido

O menu lateral no computador, a barra inferior no celular e o painel de estudo seguem a referência de MelhorarDesignDoApp, usando os controles e dados reais deste aplicativo. A camada visual não troca o FSRS, o login, o histórico ou os backups. Consulte o [guia da interface](docs/INTERFACE.md) para conhecer a integração e o alcance desta primeira etapa. A identidade visual atual (verde profundo, marfim, grafite e dourado), os tokens e os componentes globais estão no [design system](docs/DESIGN-SYSTEM.md).
