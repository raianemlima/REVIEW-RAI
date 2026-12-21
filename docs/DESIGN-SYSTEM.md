# Design system — Premium Jurídico Contemporâneo

Fase 1 do redesign (dezembro de 2026): identidade visual, tokens, componentes globais, menu lateral, cabeçalho e layout. Os módulos internos (questões, revisões, cronograma, biblioteca, leitura) seguem para as fases seguintes usando o que está aqui.

## Onde vive

Tudo é apresentação e fica em dois arquivos, carregados depois do app:

- `arquivos/interface.css`: **fonte única dos tokens** e todas as regras visuais. Os blocos `:root[data-rd-design="figma"]` (claro), `[data-theme="dark"]` (escuro escolhido) e `@media (prefers-color-scheme: dark)` (escuro automático) são os únicos lugares com cores em hexadecimal. O teste `tests/design-system.test.mjs` falha se um hex aparecer fora deles.
- `arquivos/interface.js`: monta o menu lateral com os botões reais de `#tabs`, o título da página no cabeçalho, o botão de recolher e a cor da barra do sistema. Não cria rotas, não guarda dados do estudo e não toca no FSRS.

O `app-src.txt` (lógica do app) não foi alterado. Os blocos `<style>` antigos do `index.html` continuam, porque módulos como missões, baú e caderno ainda dependem deles; a camada do design sobrepõe o que precisa.

## Paleta

| Papel | Claro | Escuro |
|---|---|---|
| Fundo (`--rd-bg`) | marfim `#f4f1e9` | grafite `#151917` |
| Superfície (`--rd-surface`) | `#fcfbf8` | `#1e2422` |
| Texto (`--rd-ink`) | grafite `#252b29` | `#ece9e1` |
| Primária (`--rd-brand`) | verde profundo `#173b32` | `#8fc7ae` |
| Dourado (`--rd-gold` / `--rd-gold-ink`) | `#b99a62` / `#7d6334` em texto | `#d2b77f` |
| Estados | `--rd-ok`, `--rd-amber`, `--rd-bad`, `--rd-info` | idem, clareados |

Regras de uso:

- Verde profundo é a cor de ação: botão primário, aba ativa, foco, barras de progresso.
- Dourado é realce, nunca ação: fio da aba ativa, rótulos pequenos (eyebrow), barra de XP (recompensa), conquistas, destaque de teses. Em texto use `--rd-gold-ink`, que tem contraste 5:1 sobre o marfim; `--rd-gold` puro só em bordas e ícones.
- Texto secundário (`--rd-muted`) tem 5,3:1 no claro e 7,1:1 no escuro. Contorno de campos usa `--rd-line-strong` (≥ 3:1).
- Texto sobre a primária usa `--rd-on-brand` (alias `--accent-ink`): branco no claro, verde-escuro no escuro.

Os nomes antigos (`--bg`, `--accent`, `--line`, `--amber`…) continuam como aliases dos tokens novos, então o app e os módulos herdam a paleta sem edição. Para componentes novos prefira os aliases semânticos `--c-primary`, `--c-accent`, `--c-text-2`, `--c-border`, `--c-danger` etc.

## Demais tokens

- **Tipografia**: `--f-ui` (Rubik) na interface; `--f-read` (Newsreader) em enunciados, alternativas, lei seca, teses, doutrina e caderno, com 17,5 px e altura de linha 1,6; `--f-code` (IBM Plex Mono) só em atalhos e números tabulares. Escala `--t-page`, `--t-section`, `--t-component`, `--t-body`, `--t-read`, `--t-meta`, `--t-micro` (nunca abaixo de 11 px).
- **Espaço**: `--s-1` a `--s-7` (4, 8, 12, 16, 24, 32, 48 px).
- **Raios**: `--r-xs` 6, `--r-sm` 8, `--r-md` 12, `--r-lg` 16, `--r-xl` 20, `--r-pill`.
- **Sombras**: `--rd-shadow-soft` (cartões) e `--rd-shadow` (sobreposições); aliases `--sh-1`, `--sh-2`.
- **Movimento**: `--dur-fast` 120 ms, `--dur` 180 ms, `--dur-slow` 260 ms, `--ease`. Com `prefers-reduced-motion`, tudo vira instantâneo.
- **Camadas**: `--z-header` 20, `--z-nav` 30, `--z-bar` 40 (barra inferior e aviso de atualização), `--z-overlay` 50, `--z-toast` 60, `--z-skip` 1000.
- **Layout**: `--nav-w` 240 px, `--nav-w-compact` 76 px, `--content-max` 1180 px. Breakpoints fixos nas media queries: 900 px (menu lateral ↔ barra inferior), 520 px e 400 px (ajustes finos).

## Componentes

Todos reutilizam classes que o app já renderiza; não há componentes novos no HTML.

| Componente | Classe real | Observação |
|---|---|---|
| Button | `.btn`, `.btn.primary`, `.btn.ghost`, `.btn.small`, `.btn.danger` | 38 px de altura, raio `--r-sm`, estados hover/active/disabled/focus |
| IconButton | `.iconbtn` (`#goBusca`, `#goTema`, `#goAjustes`) | 36 px, raio `--r-md` |
| Card | `.panel`, `.card`, `.form`, `.tile`, `.modo`, `.dpe-card`, `.pv-card`… | superfície, borda 1 px, raio `--r-lg`, sombra suave só no cartão de estudo |
| Badge / Chip | `.badge`, `.chip` (+ variantes `.caiu`, `.role`, `.t-*`), `.pill`, `.nv-lei`, `.dpe-num`, `.inf-trib`, `.tes-num`, `.ts-novo` | pílula 12 px semibold |
| Input / Select / Textarea | campos dentro de `#main` | 40 px, contorno `--rd-line-strong`, foco com anel `--rd-brand-soft` |
| Checkbox | `.chk label` + `accent-color` | marcado ganha fundo `--rd-brand-soft` |
| Tooltip | `[data-tip="texto"]` | pseudo-elemento, só com mouse/teclado |
| Modal / Dialog | `.onb` + `.onb-card`; `.toast`, `.updbar`, `.cad-pop` | camadas por token |
| Dropdown | `details > summary` | cursor, raio e hover unificados |
| Tabs / segmentos | `.seg`, `.conf-row`, `.day-metas`, `.fchip`, `.chip-btn`; `.ls-seg`, `.nv-seg`, `.tema-seg` | pílulas; segmento selecionado com fundo suave e contorno da marca |
| Progress | `.progress .track`, `.bar`, `.stack`, `.pv-barra`, `.nv-barra`, `.mi-bar`, `.jg-bar`, `.xpbar` | 6 px; verde = progresso, dourado = XP |
| Skeleton | `.rd-skeleton`; `main[data-rd-view="carregando"]:empty` | brilho suave, desligado com movimento reduzido |
| EmptyState | `.nv-vazio`, `.ts-vazio`, `.rd-empty` | borda tracejada, texto centrado |

## Navegação e cabeçalho

- **Menu lateral** (≥ 901 px): logotipo, grupos *Rotina*, *Conteúdo* e *Acompanhamento* (rótulos vêm de `data-rd-grupo`, que `interface.js` põe no primeiro botão visível de cada grupo), item ativo com fundo suave e fio dourado, resumo de sequência e Ajustes no rodapé. O botão **Recolher menu** (`#rdCompactar`) guarda a escolha em `localStorage["revisao-dpe-menu"]`; o script no `<head>` reaplica o estado antes do primeiro pixel.
- **Barra inferior** (≤ 900 px): os mesmos botões, ícone em cima e rótulo em uma linha, altura 46 px, área segura do iPhone respeitada.
- **Cabeçalho**: no computador mostra *Review DPE* em dourado e o título da página (`#rdTitulo`, `aria-live="polite"`), que vem do rótulo da aba ativa ou da tabela de nomes em `interface.js`; à direita ficam o status de salvamento, tema, busca e Ajustes. No celular o título dá lugar ao logotipo.
- Nada de destino, nome, permissão ou badge mudou: `#tabs` é o mesmo nó com os mesmos listeners.

## Acessibilidade

Foco visível único (2 px na primária, 3 px com `prefers-contrast: more`), setas e Home/End no menu, link "Ir para o conteúdo", `aria-pressed` nos alternadores, contraste AA em todos os pares de texto citados acima, movimento reduzido respeitado, tamanhos de toque ≥ 36 px e campos ≥ 40 px.

## Como conferir

```bash
npm test                                  # inclui tests/design-system.test.mjs
npm run check
node ferramentas/ci/validar_site.mjs .
node ferramentas/ajustes/previa_visual.mjs && py -m http.server 8765   # abre _preview_fixture.html com baralho fictício
```

A pré-visualização não usa conta nem conteúdo real; o service worker guarda `interface.css` em cache, então desregistre-o (DevTools → Application) ao testar mudanças de estilo.

## Pendências para a fase 2

- Módulos internos: questões (`.pv-*`, `.jg-*`), Lei seca (`.ls-*`), Doutrina, Informativos, Cronograma (`arquivos/cronograma.css`) e Painel de editais (`arquivos/dashboard-editais.css`) ainda têm cores e raios próprios; devem migrar para os tokens.
- Os blocos `<style>` herdados do `index.html` (`visual-moderno`, `hero-futuro`, `gamificado`) podem ser reduzidos quando os módulos que dependem deles forem revisados.
- Ícones em emoji nos atalhos de Estudar e nos botões de tema no Ajustes; trocar por ícones de traço.
- Página de vendas (`conheca.html`), páginas legais e capturas (`screenshots/`) ainda mostram a paleta anterior.
- PDF exportado (`app-src.txt`) segue com cores antigas.

## Fase 2 (dezembro de 2026): módulos, páginas públicas e capturas

- **Módulos internos na mesma paleta.** Os blocos de estilo históricos do `index.html` (`visual-moderno`, `hero-futuro`, `gamificado`) e os cabeçalhos de Informativos, Teses, Defensoria e Lei seca passaram a usar só os tokens (`--accent`, `--ouro`, `--ok`, `--amber`, `--bad`, `--info` e seus `-soft`). O bloco de paleta violeta do `gamificado` foi removido; a fonte única continua em `arquivos/interface.css`. O teste `fase 2` em `tests/design-system.test.mjs` falha se um hex voltar a aparecer fora dos blocos `:root`, da marca ou de um SVG.
- **Glifos no lugar dos emoji.** `interface.js` troca o emoji dos atalhos de Estudar (`.es-t > .es-i`), dos links Ler/Treinar/Erros e do seletor de tema por ícones de linha (`glifo()`), guardando o emoji original em `data-rd-emoji`. Um `MutationObserver` em `#main` cobre os módulos que redesenham sem passar por `render()`. Os emoji por disciplina (`DISC_UI`) e as missões ficam como estão: são dados, não decoração.
- **PDF exportado, página de vendas e páginas legais** usam o verde profundo, o marfim, o grafite e o dourado; o ícone do app (`icons/icon.svg`) tem o fundo na cor da marca.
- **Capturas.** `ferramentas/ajustes/previa_visual.mjs` aceita `?aba=`, `?modo=` e `?tema=` na URL da pré-visualização, o que permite gerar as capturas sem conta: `msedge --headless=new --window-size=540,1170 --virtual-time-budget=15000 --screenshot=... "http://localhost:8765/_preview_fixture.html?aba=sessao"`. As imagens de `screenshots/` (página de vendas e manifesto) foram refeitas assim; a de Doutrina deu lugar à de Informativos, porque os pacotes de doutrina só existem com conta.
- **Ficou para depois:** chips de emoji dentro dos módulos de Provas e Lei seca (`fchip`), a imagem Open Graph (`screenshots/og-review-dpe.png`) e o cronograma, que já usa tokens mas ainda tem a própria hierarquia tipográfica.

## Fase 3 (dezembro de 2026): Hoje como painel

A tela Hoje segue o desenho de painel enviado pela titular: menu com legenda e trilha, cabeçalho com busca, barra de foco, roteiro em linha do tempo, próximo passo e três blocos. A paleta continua a dos tokens (verde profundo, marfim, dourado); o bloco novo de `interface.css` não tem cor fixa (o teste `painel-hoje` confere). Detalhes em [Simulado, Pesquisa e painel](SIMULADO-PESQUISA-PAINEL.md).
