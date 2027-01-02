# DPU · VII Concurso de Defensor Público Federal (Edital nº 1, de 30/12/2026, Cebraspe)

O que o app tem da DPU, de onde veio cada parte e o que ainda falta.

## A prova

| Etapa | Quando (Anexo I, datas previstas) | O que é | Peso |
|---|---|---|---|
| Objetiva | 14/03/2027, tarde, 5 h | 200 itens de certo ou errado, 4 grupos de 50. +0,50 por acerto, −0,50 por erro, 0 em branco ou marcação dupla (9.13.2). Eliminado com menos de 50,00 no total ou 0,00 ou menos em um grupo (9.13.4). Seguem os 300 primeiros da ampla concorrência (9.13.5) | 2,5 |
| Dissertativas | 17 e 18/04/2027 | 4 provas de 5 h (uma por grupo), 25 pontos cada: 5 questões de 10 linhas e uma peça ou dissertação de 90 linhas. Mínimo de 7,50 em cada e 50,00 no conjunto (10.12.9) | 4,5 |
| Orais | a convocar | 4 provas, mínimo de 50,00 no conjunto (12.7) | 2 |
| Títulos | a convocar | até 100 pontos na escala da média | 1 |

Inscrição de 31/12/2026 a 25/01/2027, pagamento até 27/01/2027 (R$ 300,00), isenção até 05/01/2027. Página: `http://www.cebraspe.org.br/concursos/dpu_26_defensor`.

## No app

| Onde | O quê | Arquivo |
|---|---|---|
| **Cronograma** › "DPU · VII Concurso" (`dpu-2026`) | 25 matérias e 484 blocos de estudo do item 18 do edital. Itens extensos foram divididos pelos subitens. Cada bloco tem página do PDF, leis, prioridade A, B ou C, temas equivalentes em outros editais (`equiv`) e, quando há, a seção do e-book (`resumo`) | `ferramentas/conteudo/dados/dpu/dpu-2026.json` |
| **Replanejar até a prova** | Em edital com prioridade, todos os A de todas as matérias entram antes dos B, e os B antes dos C | `repartirPorPrioridade` em `cronograma-motor.js` |
| **Seus outros planos** | Ativar outro edital guarda o plano anterior inteiro em `S.ajustes.cronogramasGuardados`; a troca é por toque. O progresso é por edital e não muda | `cronograma.js` |
| **Dividir a semana** (DPE/RN e DPU) | `planoDuplo` monta os dois planos por dia da semana. A segunda prova recebe só os assuntos que a principal não cobre (na DPU, os A). O Hoje oferece a troca no dia da outra prova (`planoDoDia`) | `cronograma.js` |
| **Simulado no formato da prova** | Com o plano da DPU ativo: certo ou errado, 1,5 minuto por item, nota líquida e aviso de eliminação por grupo. Cada item sai de uma alternativa de questão real de múltipla escolha | `SIMP_REGRA` em `app-src.txt` |
| **Linha da banca** (Hoje e Aprofundamento) | E-book selado com o estudo da comissão e das bancas. O atalho do Hoje abre o do edital em uso (campo `banca`); `links: true` mantém as fontes clicáveis | `conteudo-cifrado/bancas-examinadoras.bin` |
| [Plano estratégico](../plano-dpu-2027.html) | Regras e consequências, calculadoras, quando deixar em branco, mapa do programa, horas, fases, quatro semanas, diagnóstico e datas | `plano-dpu-2027.html` |

A DPE/RN continua como edital padrão. A DPU só assume data, fases e simulado quando o plano dela é o ativo.

## O que é hipótese

- A prioridade A, B ou C e a divisão dos 50 itens entre as matérias de cada grupo (`parte`) são critério editorial. O edital não traz nenhuma das duas.
- `equiv` foi montado por leitura dos títulos, sem revisão de jurista.

## O que falta

- Questões abertas de Trabalho, Processo do Trabalho, Penal Militar, Processo Penal Militar, Relações Étnico-Raciais, Internacional, Sociologia e Ciência Política (Eleitoral tem duas). No simulado, as vagas dessas matérias vão para outras do mesmo grupo, e a tela avisa.
- Súmulas e temas da TNU, enunciados das Câmaras de Coordenação e Revisão da DPU e resoluções do CSDPU (18.2.2).
- Prova anterior da DPU (2017) com gabarito.

## Atualizar depois de uma retificação

```bash
python3 ferramentas/conteudo/dpu/extrair_edital_dpu2026.py edital.txt ferramentas/conteudo/dados/dpu/dpu-2026.json
node ferramentas/conteudo/dpu/inserir_dpu.mjs . ferramentas/conteudo/dados/dpu/dpu-2026.json
node --test tests/dpu.test.mjs tests/plano-dpu-2027.test.mjs
```

`edital.txt` é o texto do PDF. Prioridades, seções de e-book e equivalências ficam em `prioridades.json`, `secoes.json` e `equivalentes.json`, na pasta `ferramentas/conteudo/dpu/`. Se as datas mudarem, atualize também `PLANOS_PROVA` em `app-src.txt` e as fases da página do plano.
