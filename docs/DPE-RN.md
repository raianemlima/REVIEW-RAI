# DPE/RN · III Concurso de Defensor Público (Edital nº 1/2026, Cebraspe)

O que o app tem da DPE/RN, de onde veio cada parte e como o método de estudo foi montado para esta prova.

## A prova (Edital nº 1 – DPE/RN – Defensor, de 1º/12/2026)

| Etapa | Quando | O que é | Peso na nota final |
|---|---|---|---|
| P1 · objetiva | 04/04/2027, tarde, 5 h | 100 questões de múltipla escolha (A a E), 0,10 cada, em 4 grupos de 25: I Constitucional, Administrativo e Princípios Institucionais; II Penal, Processo Penal e Execução Penal; III Civil, Processo Civil e Consumidor; IV Direitos Humanos, Difusos e Coletivos e Criança e Adolescente. Sem desconto por erro. Nota mínima 6,00; seguem os 400 primeiros da ampla concorrência e os cotistas com a nota mínima (8.13.4 e 8.13.5) | 2/9 |
| P2 e P3 · discursivas | 16/05/2027 | Cada uma com 2 questões de 30 linhas (2,50) e uma peça de 120 linhas (5,00); P2 sobre o Grupo I, P3 sobre o Grupo II; consulta a legislação não comentada permitida | 4/9 |
| P4 · oral | a convocar | Ponto sorteado combina Constitucional, Civil e Penal com uma das demais matérias (11.2.1); mínimo 6,00 | 2/9 |
| P5 · títulos | com a inscrição definitiva | Até 10 pontos (item 12.3) | 1/9 |

Nota final = (NFPO × 2 + NFPED × 4 + NPO × 2 + PPT) ÷ 9 (item 14.1). Datas do Anexo I: inscrições de 15/12/2026 a 13/01/2027, pagamento até 16/02/2027, locais de prova a partir de 22/03/2027, gabaritos preliminares de 06 a 08/04/2027, resultado da objetiva em 04/05/2027, resultado provisório das discursivas em 15/06/2027. Página do concurso: `http://www.cebraspe.org.br/concursos/dpe_rn_26_defensor`.

## No app

| Onde | O quê | Fonte |
|---|---|---|
| **Cronograma** › edital "DPE/RN · III Concurso · Edital 1/2026 (Cebraspe)" (`rn-2026`) | 12 matérias e 289 assuntos do item 17.2, cada um com a página do PDF e as leis citadas; quadro da objetiva em 4 grupos de 25 | `ferramentas/conteudo/dados/dpern/rn-2026.json`, gerado do edital pelo extrator abaixo |
| [Plano estratégico](../plano-dpern-2027.html) (offline, no cache do app) | Regras do edital e consequências; simuladores da objetiva (acertos por grupo → nota, piso de 6,00, aviso de grupo fraco) e da nota final (pesos 2/4/2/1, arredondamento do item 14.8); mapa das 12 matérias; método 3 em 1; cinco fases datadas de 22/12/2026 a 15/05/2027; piloto de 4 semanas; modelo de sessão; diagnóstico por matéria e checklist de datas (salvos só no aparelho) | `plano-dpern-2027.html` |
| **Hoje** | Botão "Prova DPE RN 2026: 04/04/2027" salva a data da prova com um toque; o app passa a mostrar os dias restantes e as fases (Base, Aprofundamento, Revisão intensa, Reta final, Semana da prova) | `PROVAS_PREVISTAS` em `app-src.txt` |
| **Lei seca** | Ordem de leitura das leis pelo edital (das que atravessam mais grupos e assuntos para as demais); camadas por artigo (grifos, questões, jurisprudência, doutrina); jurisprudência do STF e do STJ que cita o artigo; conceitos de doutrina ligados pela base legal | ver [Lei seca](LEI-SECA.md), seção "3 em 1" |
| **Provas** › Resolver no app › "DPE-RN 2015" | 100 questões com o gabarito definitivo; as anuladas (14, 35, 37 e 97) ficam fora do placar | Prova objetiva e gabarito definitivo do Cespe/Cebraspe (2015) |
| **Provas** › Provas anteriores | Edital de abertura de 2015, prova e gabarito, em PDF | `documentos/dpe-rn/` (cópias sem metadados) |

O `rn-2026` entra no relatório de frequência dos editais de Defensor (`relatorio: true`) e é o edital padrão do Mapa de incidência (`editalPadrao()`). Ele substituiu o `rn-2025` (regulamento Res. nº 344/2025, cujo PDF do DOE perdia texto em toda virada de página): o edital é posterior, completo e é o que vale para a prova.

## O método (por que o plano é assim)

1. **A objetiva é barreira, não fim.** 60 acertos eliminam quem fica abaixo; a vaga se decide nas discursivas (4/9). Por isso o plano reserva as seis semanas entre 04/04 e 16/05 para peça e questões, e a lei seca é lida para ser **encontrada** no código em prova (consulta permitida), não só decorada.
2. **Grupos de 25 valem igual.** O edital não divide questões por matéria dentro do grupo, então o quadro de pesos usa os grupos e a sugestão de tempo por matéria é hipótese (anotada na `nota` de `cronograma-pesos.js`). O diagnóstico por matéria, na seção 8 do plano, é o que decide a ordem.
3. **Memória de longo prazo.** Cada assunto estudado no Cronograma libera cartões para a revisão espaçada (FSRS); cada erro em Provas vira cartão e antecipa os do mesmo tema; as lacunas de prazo e quórum da lei seca entram como cartões. Nada é "lido e esquecido".
4. **3 em 1 por artigo.** O artigo é estudado com o texto, os grifos de pegadinha e literalidade, as questões em que caiu, os julgados que o citam e o conceito de doutrina ligado. Cerca de 20 minutos por artigo campeão, uma vez; depois ele volta pelos cartões.
5. **Tempo versus rendimento.** Programas curtos e literais com alto retorno (Princípios Institucionais, Execução Penal, Consumidor) vêm cedo; os extensos (Civil, Constitucional, Processo Civil, Difusos) recebem ciclo longo e revisão desde a primeira semana; nenhum conteúdo novo na última semana.

## Atualizar o programa (retificação do edital)

```bash
py ferramentas/conteudo/dpern/extrair_edital_rn2026.py edital-objetos.txt rn-2026.json .
node ferramentas/conteudo/dpern/inserir_dpern.mjs . rn-2026.json
node --test tests/dpern.test.mjs tests/plano-dpern-2027.test.mjs
```

`edital-objetos.txt` é o texto do item 17 do edital (extraído do PDF com pymupdf, com marcadores `===== PÁGINA n =====`). O extrator acha os 12 cabeçalhos de matéria, separa os itens numerados, cola palavras partidas pelo PDF usando o vocabulário do próprio catálogo (`vm_catalogo.py`) e uma lista curta de correções conferidas no edital (`PARTIDAS`), e extrai as leis citadas de cada item. O `inserir_dpern.mjs` grava `rn-2026` no catálogo e no quadro de pesos e remove o `rn-2025`. Se a retificação mudar a data da prova, ajuste `PROVAS_PREVISTAS` em `app-src.txt` e as fases de `plano-dpern-2027.html`.

## Limites conhecidos

- O programa é o do edital publicado em 1º/12/2026; retificações posteriores não entram sozinhas.
- O extrator não lê tabelas nem notas de rodapé: só o item 17.2. Os números de lei foram conferidos à mão onde o PDF partiu dígitos (Lei 8.072/1990, Lei 10.826/2003).
- O índice de jurisprudência por artigo é gerado por regra (nome da lei perto da citação, ramo do julgado como reserva) e pode atribuir uma citação à lei errada ou à redação antiga do artigo; o leitor avisa para conferir na fonte.
- Na prova de 2015, a matéria de cada questão segue a ordem do caderno e o tema do enunciado. O caderno separa só grupos, não matérias.

Testes: `tests/dpern.test.mjs`, `tests/plano-dpern-2027.test.mjs`, `tests/leiseca-3em1.test.mjs`, `tests/citacoes-lei.test.mjs`.
