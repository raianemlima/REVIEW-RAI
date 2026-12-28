// Review DPE · apresentação do design fornecido, sobre a lógica existente.
// Referência: MelhorarDesignDoApp @ 7467241. Sem agenda, dados ou backend próprios.
(function () {
  "use strict";
  const MARCA = "rdSidebar";
  const $rd = s => document.querySelector(s);
  const caminhos = {
    book: '<path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z"/>',
    library: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7M8 11h7"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M4 7h5M15 7h5M4 17h5M15 17h5M7 4v6M17 14v6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    chevron: '<path d="M15 6l-6 6 6 6"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    undo: '<path d="M4 10h10a5 5 0 0 1 0 10h-4M4 10l4-4M4 10l4 4"/>',
    clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h4"/>',
    landmark: '<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10 12 3l10 7z"/>',
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 7h7M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    columns: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
    map: '<path d="M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
    news: '<path d="M4 4h13v16H4zM17 8h3v10a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6z"/>',
    notebook: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12 8h4M12 12h4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
    pen: '<path d="m4 20 4-1L19 8a2 2 0 0 0-3-3L5 16zM14 7l3 3"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    sparkles: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/>',
    bell: '<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2 2 0 0 0 4 0"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M12 2.5V6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  };
  // Emoji → glifo de linha, pelo que o botão representa (modo, aba, atalho). O emoji fica em data-rd-emoji.
  const GLIFO_MODO = { relampago: "bolt", errados: "undo", juris: "scale", simulado: "clipboard", provas: "landmark", intercalado: "shuffle", hiper: "target", sanguessuga: "drop", pares: "columns", noite: "moon" };
  const GLIFO_ABA = { incidencia: "map", informativos: "news", leiseca: "scale", novidades: "sparkles", defensoria: "shield", teses: "landmark", tesesstj: "landmark", simprova: "clipboard", busca: "search", doutrina: "book", caderno: "notebook", prova: "landmark" };
  const GLIFO_ID = { goEb: "library", goEnc: "link", goFCC: "target", goOuvir: "headphones", goT2F: "pen" };
  const GLIFO_TEMA = { auto: "monitor", claro: "sun", escuro: "moon" };
  // Título da página no cabeçalho: usa o rótulo da aba quando existe; rotas sem aba têm nome próprio.
  const TITULOS = { simprova: "Simulado", tesesstj: "Teses do STJ", busca: "Pesquisar", ajustes: "Ajustes", admin: "Administração", prova: "Provas", ouvir: "Ouvir", jogo: "Jogo", cronograma: "Cronograma", caderno: "Caderno", preparo: "Preparo", metodos: "Métodos de estudo", incidencia: "Incidência", estatisticas: "Progresso" };
  // Grupos do menu lateral: o rótulo aparece acima do primeiro item visível de cada grupo.
  const GRUPOS = [["Rotina", ["hoje", "sessao"]], ["Conteúdo", ["biblioteca", "leiseca", "informativos", "novidades", "defensoria", "teses", "tesesstj", "doutrina"]], ["Acompanhamento", ["estatisticas"]]];
  const MENU_KEY = "revisao-dpe-menu";
  window.RD_ICONE = n => glifo(caminhos[n] ? n : "book");
  function tituloDe(tab) {
    const rotulo = $rd("#tab-" + tab + " span")?.textContent?.trim();
    return rotulo || TITULOS[tab] || (tab ? tab[0].toUpperCase() + tab.slice(1) : "");
  }
  function marcarGrupos() {
    for (const [nome, abas] of GRUPOS) {
      const botoes = abas.map(t => $rd("#tab-" + t)).filter(Boolean);
      botoes.forEach(b => b.removeAttribute("data-rd-grupo"));
      const primeiro = botoes.find(b => !b.hidden);
      if (primeiro) primeiro.dataset.rdGrupo = nome;
    }
  }
  function menuCompacto(ligar) {
    const raiz = document.documentElement;
    if (ligar) raiz.dataset.rdNav = "compacto"; else delete raiz.dataset.rdNav;
    const botao = $rd("#rdCompactar");
    if (botao) {
      botao.setAttribute("aria-pressed", String(!!ligar));
      botao.title = botao.ariaLabel = ligar ? "Expandir menu" : "Recolher menu";
    }
    try { if (ligar) localStorage.setItem(MENU_KEY, "compacto"); else localStorage.removeItem(MENU_KEY); } catch (_) {}
  }
  function icone(nome) {
    return `<svg class="rd-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${caminhos[nome] || caminhos.book}</svg>`;
  }
  function glifo(nome) {
    return `<svg class="rd-glifo" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${caminhos[nome]}</svg>`;
  }
  function trocarIcones(raiz) {
    if (!raiz) return;
    raiz.querySelectorAll(".es-t > .es-i:not([data-rd-emoji])").forEach(i => {
      const b = i.parentElement, nome = GLIFO_MODO[b.dataset.modo] || GLIFO_ABA[b.dataset.estab] || GLIFO_ID[b.id] || (b.dataset.pvcom ? "message" : "");
      if (!nome) return;
      i.dataset.rdEmoji = i.textContent.trim(); i.innerHTML = glifo(nome);
    });
    raiz.querySelectorAll(".es-atalhos a:not([data-rd-emoji])").forEach(a => {
      const nome = { "#es-ler": "book", "#es-treinar": "target", "#es-erros": "undo" }[a.getAttribute("href")], m = a.textContent.match(/^\s*(\p{Extended_Pictographic}\uFE0F?)\s*/u);
      if (!nome || !m) return;
      a.dataset.rdEmoji = m[1]; a.innerHTML = glifo(nome) + " " + a.textContent.slice(m[0].length);
    });
    raiz.querySelectorAll(".tema-seg button[data-tema-op] > span:not([data-rd-emoji])").forEach(s => {
      const nome = GLIFO_TEMA[s.parentElement.dataset.temaOp]; if (!nome) return;
      s.dataset.rdEmoji = s.textContent.trim(); s.innerHTML = glifo(nome);
    });
  }
  function atributosNavegacao() {
    const tabs = $rd("#tabs");
    if (tabs) tabs.setAttribute("aria-orientation", window.innerWidth > 900 ? "vertical" : "horizontal");
  }
  // Legendas do menu, anel da meta de hoje, concurso no alto, novidades e nível: tudo lido do estado do app.
  const SUBS = { hoje: "Roteiro do dia", cronograma: "Cronograma do edital", sessao: "Questões e modos", leiseca: "Lei, julgados e doutrina", estatisticas: "Gráficos e análise" };
  function pintarTrilha() {
    if (typeof S !== "object" || S.mode === "loading") return;
    const sub = (tab, txt) => { const s = $rd("#tab-" + tab + " span"); if (s && s.dataset.rdSub !== txt) s.dataset.rdSub = txt; };
    for (const [t, txt] of Object.entries(SUBS)) sub(t, txt);
    const n = typeof DECK === "object" && DECK && Array.isArray(DECK.cartoes) ? DECK.cartoes.length : 0;   // o que a Biblioteca guarda, não só o liberado para revisão
    sub("biblioteca", n >= 1000 ? `${Math.round(n / 100) / 10} mil cartões`.replace(".", ",") : `${n} ${n === 1 ? "cartão" : "cartões"}`);
    const m = typeof missaoProva === "function" ? missaoProva() : null, dia = typeof rotinaDiaria === "function" ? rotinaDiaria() : null;
    const pct = dia && dia.meta ? Math.min(100, Math.round(100 * Math.min(dia.feitos, dia.meta) / dia.meta)) : 0;
    $rd("#rdAnel")?.setAttribute("stroke-dasharray", `${pct} 100`);
    const leg = $rd("#rdLegenda"); if (leg) leg.textContent = `${pct}% da meta de hoje` + (m && m.dias > 0 ? ` · ${m.dias} dias para a prova` : "");
    const rot = $rd("#rdTrilhaRot"); if (rot) rot.textContent = m ? `Sua trilha · ${m.titulo}` : "Sua trilha";
    const eb = $rd(".rd-page .rd-eyebrow"); if (eb) eb.textContent = m ? `Concurso ${m.titulo}${m.dias > 0 ? ` · faltam ${m.dias} dias` : ""}` : "Review DPE";
    const nv = typeof novUnread === "function" ? novUnread() : 0, sn = $rd("#rdSinoN"); if (sn) { sn.hidden = !nv; sn.textContent = nv > 99 ? "99+" : String(nv); }
    const ni = typeof nivelInfo === "function" ? nivelInfo() : null;
    if (ni) { const x = $rd("#rdNivelN"), y = $rd("#rdNivelNome"); if (x) x.textContent = `Nível ${ni.lvl}`; if (y) y.textContent = ni.nome || ""; }
  }
  function atualizarShell() {
    const main = $rd("#main");
    if (main) main.dataset.rdView = S.mode === "loading" ? "carregando" : S.tab;
    const ajustes = $rd("#rdAjustes");
    ajustes?.setAttribute("aria-pressed", String(S.tab === "ajustes" || S.tab === "admin"));
    const titulo = $rd("#rdTitulo");
    if (titulo) titulo.textContent = S.mode === "loading" ? "Carregando" : tituloDe(S.tab);
    marcarGrupos();
    const presenca = $rd("#rdSequencia"), legenda = $rd("#rdLegenda");
    if (presenca && legenda) {
      if (S.mode === "loading") { presenca.textContent = "Seu progresso"; legenda.textContent = "carregando os registros"; }
      else {
        const n = streakInfo().n;
        presenca.textContent = `${n} ${n === 1 ? "dia com estudo" : "dias com estudo"}`;
        legenda.textContent = "Descansar não apaga o que você fez.";
      }
    }
    try { pintarTrilha(); } catch (_) {}
    atributosNavegacao();
  }
  function montarShell() {
    if ($rd("#" + MARCA)) return;
    const tabs = $rd("#tabs"), header = $rd("header.top"), logo = header?.querySelector(".brand h1");
    if (!tabs || !header || !logo) return;
    const skip = document.createElement("a");
    skip.className = "rd-skip-link"; skip.href = "#main"; skip.textContent = "Ir para o conteúdo";
    skip.onclick = () => $rd("#main")?.focus();
    document.body.prepend(skip);
    const side = document.createElement("aside");
    side.id = MARCA; side.className = "rd-sidebar"; side.setAttribute("aria-label", "Menu do Review DPE");
    const marca = document.createElement("button");
    marca.type = "button"; marca.className = "rd-logo"; marca.setAttribute("aria-label", "Review DPE — ir para Hoje");
    marca.innerHTML = logo.innerHTML; marca.onclick = () => go("hoje");
    side.appendChild(marca);
    tabs.setAttribute("aria-label", "Navegação principal");
    side.appendChild(tabs);   // o próprio nó mantém os listeners, IDs, abas e badges existentes
    const rodape = document.createElement("div");
    rodape.className = "rd-sidebar-footer";
    rodape.innerHTML = `<div class="rd-presenca rd-trilha"><small class="rd-trilha-rot" id="rdTrilhaRot">Sua trilha</small><div class="rd-trilha-corpo"><svg class="rd-anel" viewBox="0 0 36 36" aria-hidden="true"><circle class="rd-anel-fundo" cx="18" cy="18" r="15"/><circle class="rd-anel-valor" id="rdAnel" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="0 100"/></svg><div><strong id="rdSequencia">Seu progresso</strong><p id="rdLegenda">carregando os registros</p></div></div></div><button type="button" id="rdAjustes" class="rd-settings">${icone("settings")}<span>Ajustes</span></button><button type="button" id="rdCompactar" class="rd-compact-toggle" aria-pressed="false" aria-label="Recolher menu" title="Recolher menu">${icone("chevron")}</button>`;
    side.appendChild(rodape);
    // O fixed precisa ficar fora de shells que possam criar containing block.
    document.body.appendChild(side);
    $rd("#rdAjustes").onclick = () => go("ajustes");
    $rd("#rdCompactar").onclick = () => menuCompacto(document.documentElement.dataset.rdNav !== "compacto");
    let compactoSalvo = false;
    try { compactoSalvo = localStorage.getItem(MENU_KEY) === "compacto"; } catch (_) {}
    menuCompacto(compactoSalvo);
    // Título da página ao lado das ações do cabeçalho (o logotipo fica no celular e no menu lateral).
    const pagina = document.createElement("div");
    pagina.className = "rd-page";
    pagina.innerHTML = `<span class="rd-eyebrow">Review DPE</span><strong id="rdTitulo" aria-live="polite">Hoje</strong>`;
    logo.after(pagina);
    // Busca, novidades e nível no cabeçalho (no celular ficam o ícone de busca e o menu de baixo).
    const salvo = $rd("#save");
    if (salvo && !$rd("#rdBusca")) {
      salvo.insertAdjacentHTML("afterend", `<button type="button" class="iconbtn rd-sino" id="rdSino" aria-label="Novidades legislativas" title="Novidades legislativas">${icone("bell")}<span class="rd-sino-n" id="rdSinoN" hidden></span></button><form id="rdBusca" class="rd-busca" role="search">${glifo("search")}<input type="search" placeholder="Buscar" aria-label="Pesquisar julgados, teses, súmulas e lei" autocomplete="off"></form>`);
      salvo.parentElement.insertAdjacentHTML("beforeend", `<button type="button" class="rd-nivel" id="rdNivel" title="Ver o seu progresso"><b id="rdNivelN">Nível 1</b><small id="rdNivelNome"></small></button>`);
      $rd("#rdBusca").onsubmit = e => { e.preventDefault(); const campo = e.target.querySelector("input"); S.buscaQ = campo.value.trim(); S.buscaEsc = ""; campo.value = ""; go("busca"); };
      $rd("#rdSino").onclick = () => go("novidades");
      $rd("#rdNivel").onclick = () => go("estatisticas");
    }
    marcarGrupos();
    logo.classList.add("rd-mobile-logo");
    $rd("#goBusca").innerHTML = icone("search");
    $rd("#main")?.setAttribute("tabindex", "-1");
    tabs.addEventListener("keydown", e => {
      if (!e.target.matches("button[role=tab]")) return;
      const vertical = tabs.getAttribute("aria-orientation") === "vertical";
      const avancar = vertical ? "ArrowDown" : "ArrowRight", voltar = vertical ? "ArrowUp" : "ArrowLeft";
      if (![avancar, voltar, "Home", "End"].includes(e.key)) return;
      const botoes = [...tabs.querySelectorAll("button[role=tab]")].filter(b => !b.hidden && !b.disabled);
      const i = botoes.indexOf(e.target); if (i < 0 || !botoes.length) return;
      const j = e.key === "Home" ? 0 : e.key === "End" ? botoes.length - 1 : (i + (e.key === avancar ? 1 : -1) + botoes.length) % botoes.length;
      e.preventDefault(); botoes[j].focus(); botoes[j].click();
    });
    window.addEventListener("resize", atributosNavegacao);
    const medirNavegacao = () => {
      const altura = side.getBoundingClientRect().height;
      document.documentElement.style.setProperty("--rd-nav-space", `${Math.ceil(altura)}px`);
    };
    medirNavegacao();
    if (typeof ResizeObserver === "function") {
      const observador = new ResizeObserver(medirNavegacao);
      observador.observe(side);
    } else {
      window.addEventListener("resize", medirNavegacao);
    }
    const ajustarTeclado = evento => {
      const alvo = evento?.type === "focusin" ? evento.target : document.activeElement;
      const campo = alvo?.matches?.("textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])");
      document.documentElement.classList.toggle("rd-editando", window.innerWidth <= 900 && !!campo);
      medirNavegacao();
    };
    document.addEventListener("focusin", ajustarTeclado, true);
    document.addEventListener("focusout", () => requestAnimationFrame(ajustarTeclado));
    window.addEventListener("resize", ajustarTeclado);
    window.visualViewport?.addEventListener("resize", ajustarTeclado);
    document.documentElement.dataset.rdDesign = "figma";
    document.body.classList.add("rd-shell");
    if (typeof S === "object") atualizarShell();
    ajustarTeclado();
  }
  function decorarHoje() {
    atualizarShell();
    if (S.mode === "loading" || S.tab !== "hoje") return;
    const main = $rd("#main"), hero = main?.querySelector(".hero");
    if (!main || !hero || main.querySelector(".rd-dashboard")) return;
    const frase = hero.querySelector(".frase"), metas = hero.querySelector(".day-metas");
    if ((frase || metas) && !hero.querySelector(".rd-goal-details")) {
      const detalhes = document.createElement("details"); detalhes.className = "rd-goal-details";
      const resumo = document.createElement("summary"); resumo.textContent = "Ajustar meta diária e ver detalhes";
      detalhes.appendChild(resumo);
      const explicacao = metas?.nextElementSibling;
      if (frase) detalhes.appendChild(frase);
      if (metas) {
        detalhes.appendChild(metas);
        if (explicacao?.classList.contains("count")) detalhes.appendChild(explicacao);
      }
      hero.appendChild(detalhes);
    }
    const data = dayToDate(today()), hora = new Date().getHours(), oi = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
    const welcome = document.createElement("section");
    welcome.className = "rd-welcome";
    welcome.innerHTML = `<div><span class="rd-eyebrow">${oi}</span><h2 class="rd-title">Seu estudo, no seu ritmo.</h2><p>Uma sessão pequena, com atenção ao que você sabe e ao que precisa revisar.</p></div><div class="rd-date" aria-label="Dia de estudo: ${esc(data.toLocaleDateString("pt-BR"))}"><span>HOJE</span><b>${data.getDate()}</b><small>${esc(data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toUpperCase())}</small></div>`;
    main.prepend(welcome);
    const dashboard = document.createElement("div"); dashboard.className = "rd-dashboard";
    const lado = document.createElement("div"); lado.className = "rd-side";
    const semana = [...main.querySelectorAll(":scope > section.panel")].find(p => p.querySelector("h3")?.textContent.trim() === "Sua semana");
    hero.before(dashboard); dashboard.appendChild(hero); dashboard.appendChild(lado);
    if (semana) { semana.classList.add("rd-week"); lado.appendChild(semana); }
    for (const id of ["filaHoje", "mcMissoes", "extrasHoje"]) {
      const el = main.querySelector("#" + id); if (el) lado.appendChild(el);
    }
    const recursos = document.createElement("section"); recursos.className = "rd-resources";
    recursos.innerHTML = `<div class="rd-section-heading"><div><span class="rd-eyebrow">Escolha seu caminho</span><h2>Recursos de estudo</h2><p>Os recursos completos continuam aqui. Explore quando fizer sentido para você.</p></div></div><div class="rd-resource-grid">${[
      ["leiseca", "scale", "Ler e aprender", "Lei seca", "Artigos e novidades legislativas"],
      ["sessao", "book", "Praticar e revisar", "Modos de estudo", "Temas, questões, erros e segunda fase"],
      ["biblioteca", "library", "Consultar e organizar", "Biblioteca", "Seu baralho, filtros e cartões sinalizados"],
    ].map(([aba, icon, tag, titulo, desc]) => `<button type="button" class="rd-resource" data-rd-go="${aba}">${icone(icon)}<span class="rd-resource-copy"><small>${tag}</small><b>${titulo}</b><span>${desc}</span></span>${icone("arrow")}</button>`).join("")}</div>`;
    dashboard.after(recursos);
    recursos.querySelectorAll("[data-rd-go]").forEach(b => b.onclick = () => go(b.dataset.rdGo));
    hero.classList.add("rd-focus");
    const modos = main.querySelector("#goEstudar");
    if (modos) modos.textContent = "Ver modos →";
  }
  function decorarSessao() {
    atualizarShell();
    const main = $rd("#main");
    if (!main || S.mode === "loading" || S.tab !== "sessao") return;
    main.classList.toggle("rd-studying", !!S.session);
    main.querySelector(".card")?.classList.add("rd-flashcard");
    main.querySelector(".mc-plan")?.classList.add("rd-planning");
  }
  function instalar() {
    if (document.documentElement.dataset.rdInterfaceReady === "true") return;
    document.documentElement.dataset.rdDesign = "figma";
    document.body.classList.add("rd-shell");
    montarShell();
    if (!document.body.classList.contains("rd-shell")) return;
    const antesHoje = renderHoje;
    renderHoje = function () { const out = antesHoje.apply(this, arguments); decorarHoje(); return out; };
    const antesSessao = renderSession;
    renderSession = function () { const out = antesSessao.apply(this, arguments); decorarSessao(); return out; };
    const antesRender = render;
    render = function () {
      const out = antesRender.apply(this, arguments);
      atualizarShell();
      $rd("#main")?.classList.toggle("rd-studying", S.tab === "sessao" && !!S.session);
      trocarIcones($rd("#main"));
      return out;
    };
    // Módulos que redesenham partes de #main sem passar por render() também recebem os glifos.
    const principal = $rd("#main");
    if (principal && typeof MutationObserver === "function") {
      let agendado = false;
      new MutationObserver(() => { if (agendado) return; agendado = true; setTimeout(() => { agendado = false; trocarIcones(principal); }, 0); }).observe(principal, { childList: true, subtree: true });
    }
    const antesTema = temaAplicar;
    temaAplicar = function () {
      const out = antesTema.apply(this, arguments), btn = $rd("#goTema");
      if (btn) btn.innerHTML = icone(temaEscuro() ? "sun" : "moon");
      // A cor da barra do sistema vem do token --rd-bg (interface.css); os valores fixos só servem se a folha não carregou.
      const fundo = getComputedStyle(document.documentElement).getPropertyValue("--rd-bg").trim() || (temaEscuro() ? "#151917" : "#f4f1e9");
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute("content", fundo));
      return out;
    };
    temaAplicar();
    render();
    document.documentElement.dataset.rdInterfaceReady = "true";
  }
  function pronto() {
    try { return typeof S === "object" && S.ajustes && typeof render === "function" && typeof renderHoje === "function" && typeof renderSession === "function" && typeof temaAplicar === "function" && typeof dayToDate === "function" && !!$rd("#tabs") && !!$rd("header.top .brand h1"); }
    catch (_) { return false; }
  }
  // Prepara tokens e navegação antes do primeiro render do app, evitando o flash do tema legado.
  if ($rd("#tabs") && $rd("header.top .brand h1")) {
    document.documentElement.dataset.rdDesign = "figma";
    document.body.classList.add("rd-shell");
    montarShell();
  }
  (function esperar() { if (pronto()) instalar(); else setTimeout(esperar, 250); })();
})();
