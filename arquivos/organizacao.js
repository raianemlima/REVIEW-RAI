// Review DPE · organização das telas: um caminho claro para começar e o resto recolhido.
//
// Hoje abre com o "Próximo passo": um botão para o que fazer agora (ler os trechos do assunto pendente, revisar,
// retomar). Abaixo, um roteiro de três passos, na ordem em que o app funciona:
//   1. Estude o assunto de hoje (cada assunto com botões diretos: trechos, lei seca, questões; e "Marcar como estudado");
//   2. Revise os cartões (só entram cartões de assunto já estudado);
//   3. Pratique com questões (opcional).
// O que é acompanhamento (semana, fila, reflexão, recursos, instalar) fica em "Mais", recolhido.
// Estudar mostra primeiro o que está disponível; modos ainda sem conteúdo e leituras extras ficam recolhidos.
// A barra de baixo fica com o essencial, com o Plano (Cronograma) fixo ao lado de Hoje; Informativos, Defensoria e
// Teses continuam em Estudar. Os contadores do topo dizem o que contam ("dias para a prova", "dias seguidos").
// Só reorganiza o que as outras partes do app já desenharam (os mesmos elementos e ações): nada de estudo muda aqui.
(function () {
  "use strict";
  if (window.__organizacaoInstalada) return;
  const $o = (s, r = document) => r.querySelector(s);
  const ABAS_RECOLHIDAS = ["informativos", "defensoria", "teses"];   // continuam em Estudar → Ler e aprender
  const LEITURA_PRINCIPAL = ["goEb", "leiseca", "informativos"];
  const escO = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function estilo() {
    if ($o("#orgEstilo")) return;
    const st = document.createElement("style"); st.id = "orgEstilo";
    st.textContent = `
.hoje-guia { background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 16px; margin: 4px 0 14px; }
.hg-topo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 4px; }
.hg-topo h2 { margin: 2px 0 0; font: 700 1.35rem/1.2 var(--f-ui); }
.hg-topo small { color: var(--accent); font: 700 .72rem var(--f-ui); letter-spacing: .08em; text-transform: uppercase; }
.hg-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.hg-progresso { color: var(--muted); font-size: .85rem; margin: 2px 0 10px; }
.hg-proximo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; background: var(--accent-soft); border: 1px solid var(--accent); border-radius: 16px; padding: 14px 16px; margin: 4px 0 6px; }
.hg-proximo-tx { display: grid; gap: 2px; min-width: 0; flex: 1 1 260px; }
.hg-proximo-tx small { color: var(--accent); font: 700 .7rem var(--f-ui); letter-spacing: .08em; text-transform: uppercase; }
.hg-proximo-tx b { font: 700 1.1rem/1.3 var(--f-ui); color: var(--ink); }
.hg-proximo-tx span { color: var(--muted); font-size: .85rem; }
.hg-proximo-bt { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.hg-proximo-bt .btn.primary { min-height: 44px; padding: 10px 18px; font-size: 1rem; }
.hg-passos { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 12px; }
.hg-passo { display: grid; grid-template-columns: 34px 1fr; gap: 10px; border: 1px solid var(--line); border-radius: 16px; padding: 12px; background: var(--bg); }
.hg-passo[data-estado="agora"] { border: 2px solid var(--accent); background: var(--surface); }
.hg-passo[data-estado="feito"] { opacity: .85; }
.hg-num { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font: 700 .95rem var(--f-ui); background: var(--accent-soft); color: var(--accent); }
.hg-passo[data-estado="agora"] .hg-num { background: var(--accent); color: var(--accent-ink); }
.hg-passo[data-estado="feito"] .hg-num { background: var(--ok-soft); color: var(--ok); }
.hg-corpo { min-width: 0; }
.hg-corpo > h3 { margin: 3px 0 2px; font: 700 1.02rem/1.3 var(--f-ui); text-transform: none; letter-spacing: 0; color: var(--ink); }
.hg-corpo > p.hg-dica { margin: 0 0 8px; color: var(--muted); font-size: .86rem; line-height: 1.4; }
.hoje-guia .hg-corpo > .cr-today { margin: 6px 0 0 !important; border: 0 !important; padding: 0 !important; background: none !important; box-shadow: none !important; }
.hoje-guia .hg-corpo > .cr-today:not(.cr-hoje-conteudo) > div { display: none; }
.hoje-guia .cr-today { margin: 6px 0 0 !important; border: 0 !important; padding: 0 !important; background: none !important; box-shadow: none !important; }
.hoje-guia .cr-hoje-conteudo > div:first-child > b, .hoje-guia .cr-hoje-conteudo > div:first-child > p, .hoje-guia .cr-hoje-conteudo > div:first-child > small, .hoje-guia .cr-app-resumo { display: none; }
.hoje-guia .cr-hoje-conteudo { display: flex !important; flex-direction: column; gap: 0; }
.hoje-guia .cr-hoje-conteudo > div:first-child { display: none; }
.hoje-guia .cr-hoje-conteudo > .cr-hoje-blocos { margin-top: 0; }
.hoje-guia .cr-hoje-conteudo #goCronograma { order: 2; align-self: flex-start; margin-top: 10px; min-height: 32px; padding: 4px 10px; font-size: .8rem; }
.hg-feito-det > summary { cursor: pointer; color: var(--accent); font: 600 .86rem var(--f-ui); padding: 4px 0; }
.hg-linha { margin: 2px 0 8px; font-size: .9rem; color: var(--ink); }
.hg-acoes { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.hoje-mais .hg-metas { margin: 0 4px 10px; }
.hg-corpo .cr-today > div:first-child small, .hg-corpo .cr-today .cr-eyebrow { display: none; }
.hg-corpo .cr-hoje-blocos { margin-top: 8px; }
.hg-corpo .hero[hidden] { display: none !important; }
.hoje-mais { margin: 14px 0; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
.hoje-mais > summary { cursor: pointer; padding: 14px 16px; font: 600 .95rem var(--f-ui); list-style: none; display: flex; justify-content: space-between; gap: 10px; }
.hoje-mais > summary::-webkit-details-marker { display: none; }
.hoje-mais > summary::after { content: "▾"; color: var(--muted); }
.hoje-mais[open] > summary::after { content: "▴"; }
.hoje-mais > summary small { color: var(--muted); font-weight: 400; }
.hoje-mais-corpo { padding: 0 12px 6px; }
.hoje-mais-corpo .rd-dashboard { display: block; }
.es-recolhido { margin: 10px 0 4px; border: 1px dashed var(--line); border-radius: 14px; padding: 4px 12px; }
.es-recolhido > summary { cursor: pointer; padding: 10px 0; font: 600 .9rem var(--f-ui); color: var(--muted); }
.es-recolhido .es-grid { margin-bottom: 10px; }
@media (max-width: 560px) {
  .hoje-guia { padding: 12px; border-radius: 16px; }
  .hg-passo { display: block; padding: 12px 10px; }
  .hg-passo .hg-num { float: left; width: 26px; height: 26px; margin: 0 8px 0 0; font-size: .85rem; }
  .hg-corpo > h3 { line-height: 26px; margin: 0; }
  .hg-corpo > p.hg-dica { clear: left; margin-top: 6px; }
  .hg-corpo > *:not(h3) { clear: left; }
  .hoje-guia .cr-bloco { padding: 12px 10px; }
  .hg-proximo { padding: 12px; }
  .hg-proximo-bt { width: 100%; }
  .hg-proximo-bt .btn.primary { flex: 1 1 auto; }
}
`;
    document.head.appendChild(st);
  }

  // ---------- barra de navegação ----------
  function navegacao() {
    const tabs = $o("#tabs"); if (!tabs) return;
    for (const aba of ABAS_RECOLHIDAS) { const b = $o(`#tab-${aba}`); if (b) b.hidden = true; }
    if (!$o("#tab-cronograma")) {   // o plano (Cronograma) com lugar fixo na barra, logo depois de Hoje
      const b = document.createElement("button");
      b.setAttribute("role", "tab"); b.dataset.tab = "cronograma"; b.id = "tab-cronograma"; b.setAttribute("aria-selected", String(typeof S === "object" && S.tab === "cronograma"));
      b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M7.5 13.5h3M13.5 13.5h3M7.5 17h3"/></svg><span>Plano</span>';
      const hoje = $o("#tab-hoje"); if (hoje) hoje.after(b); else tabs.prepend(b);
    }
    // só grava quando muda: a barra é observada (aria-selected) e regravar o mesmo valor redesenharia sem fim
    const cr = $o("#tab-cronograma"), sel = String(typeof S === "object" && S.tab === "cronograma");
    if (cr && cr.getAttribute("aria-selected") !== sel) cr.setAttribute("aria-selected", sel);
    // aba aberta que não está na barra: marca Estudar, de onde ela se abre
    const visiveis = [...tabs.querySelectorAll("button[role=tab]")].filter(b => !b.hidden);
    if (typeof S === "object" && S.tab && !visiveis.some(b => b.getAttribute("aria-selected") === "true")) {
      const est = $o("#tab-sessao"); if (est && S.tab !== "ajustes" && S.tab !== "admin" && S.tab !== "busca") est.setAttribute("aria-selected", "true");
    }
  }

  // ---------- Hoje: roteiro em três passos ----------
  function passo(n, titulo, dica, estado) {
    const li = document.createElement("li"); li.className = "hg-passo"; li.dataset.estado = estado; li.dataset.passo = String(n);
    li.innerHTML = `<span class="hg-num" aria-hidden="true">${estado === "feito" ? "✓" : n}</span><div class="hg-corpo"><h3>${escO(titulo)}</h3>${dica ? `<p class="hg-dica">${escO(dica)}</p>` : ""}</div>`;
    return li;
  }
  // um único "próximo passo": o app decide a ação seguinte do dia
  function proximoPasso(guia, { cr, temPlano, R }) {
    const box = guia.querySelector(".hg-proximo"); if (!box) return;
    const pendente = cr ? [...cr.querySelectorAll(".cr-bloco")].find(b => { const c = b.querySelector("[data-cr-concluir]"); return c && !c.checked; }) : null;
    let titulo = "", contexto = "", botao = "", acao = null, extra = "";
    if (pendente) {
      const prim = pendente.querySelector(".cr-acoes .btn.primary") || pendente.querySelector(".cr-acoes .btn");
      titulo = pendente.querySelector("h4")?.textContent.trim() || "Assunto de hoje";
      contexto = pendente.querySelector("small")?.textContent.trim() || "";
      botao = prim ? prim.textContent.trim() : "Abrir o assunto";
      acao = () => prim ? prim.click() : go("cronograma");
      extra = `<button type="button" class="btn small" data-hg-marcar>✓ Já estudei: marcar</button>`;
      box._marcar = () => { const c = pendente.querySelector("[data-cr-concluir]"); if (c) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); } };
    } else if (R.aberta) { titulo = "Bloco de revisão em andamento"; botao = "Retomar a revisão"; acao = () => $o("#start")?.click(); }
    else if (R.restante && !R.concluida) { titulo = `Revisar ${R.n} ${R.n === 1 ? "cartão" : "cartões"}`; contexto = `cerca de ${R.min} min · revisão espaçada do que você já estudou`; botao = "Começar revisão"; acao = () => $o("#start")?.click(); }
    else if (!temPlano) { box.hidden = true; return; }   // sem plano, o passo 1 (Monte seu cronograma) já é o próximo passo
    else {
      let pr = null; try { pr = typeof missaoPratica === "function" ? missaoPratica() : null; } catch (e) {}
      if (pr && pr.retomar) { titulo = "Simulado em andamento"; contexto = "Retome de onde parou: o relógio ficou parado enquanto você esteve fora."; botao = "Retomar o simulado"; acao = () => go("simprova"); }
      else if (pr && pr.semanal) { titulo = pr.semanal === "completa" ? "Simulado da semana: prova completa" : "Simulado: meia prova"; contexto = pr.motivo; botao = "Abrir o simulado"; acao = () => go("simprova"); }
      else { titulo = "Tudo feito por hoje 🎉"; contexto = "Se quiser, pratique com questões."; botao = "Praticar questões"; acao = () => { S.session = null; go("sessao"); }; }
    }
    box.innerHTML = `<div class="hg-proximo-tx"><small>Próximo passo</small><b>${escO(titulo)}</b>${contexto ? `<span>${escO(contexto)}</span>` : ""}</div><div class="hg-proximo-bt"><button type="button" class="btn primary" data-hg-proximo>${escO(botao)}</button>${extra}</div>`;
    box.hidden = false;
    box.querySelector("[data-hg-proximo]").addEventListener("click", acao);
    box.querySelector("[data-hg-marcar]")?.addEventListener("click", () => box._marcar && box._marcar());
  }
  // ---------- Hoje como painel: barra de foco, roteiro do dia em linha do tempo, próximo passo e três blocos ----------
  // Só reorganiza e acrescenta atalhos: os passos, os assuntos do Cronograma e o botão da revisão continuam os mesmos nós.
  const ic = n => (typeof window.RD_ICONE === "function" ? window.RD_ICONE(n) : "");
  const POMO = (window.__rdPomo = window.__rdPomo || { resta: 1500, fim: 0, t: null });
  const pomoSeg = () => POMO.fim ? Math.max(0, Math.round((POMO.fim - Date.now()) / 1000)) : POMO.resta;
  function pomoPinta() {
    const b = $o("#hdPomo"); if (!b) return; const s = pomoSeg();
    b.querySelector("b").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    b.setAttribute("aria-pressed", String(!!POMO.fim)); b.title = POMO.fim ? "Pausar o cronômetro de foco" : "Começar 25 minutos de foco";
  }
  function pomoAlternar() {
    clearInterval(POMO.t); POMO.t = null;
    if (POMO.fim) { POMO.resta = pomoSeg(); POMO.fim = 0; }
    else {
      if (POMO.resta <= 0) POMO.resta = 1500;
      POMO.fim = Date.now() + POMO.resta * 1000;
      POMO.t = setInterval(() => {
        if (pomoSeg() <= 0) { clearInterval(POMO.t); POMO.t = null; POMO.fim = 0; POMO.resta = 1500; try { toast("25 minutos de foco concluídos. Faça uma pausa de 5 minutos."); snd("ok"); } catch (e) {} }
        pomoPinta();
      }, 1000);
    }
    pomoPinta();
  }
  const curto = n => { let s = (typeof nomeMateria === "function" ? nomeMateria(n) : String(n || "")).replace(/ da Defensoria Pública$/, "").replace("Processual ", "Proc. "); if (!/^Direitos /.test(s)) s = s.replace(/^Direito (da |do |das |dos )?/, ""); return s.replace(/^./, c => c.toUpperCase()); };
  // "Mudou desde que você leu": artigos lidos da Lei seca que ganharam julgado, tese ou súmula depois da leitura. O resumo
  // (arquivos/citacoes/recentes.json) chega depois da tela; o atalho entra quando chega, se o painel ainda estiver na página.
  function mudouHoje(pn) {
    if (typeof lsMudou !== "function" || typeof lsRecentes !== "function") return;
    const pinta = () => {
      const sec = pn.isConnected ? pn.querySelector('.hd-p[aria-label="Biblioteca e Lei seca"]') : null; if (!sec || sec.querySelector("[data-hd-mud]")) return;
      let mud = []; try { mud = lsMudou(); } catch (e) {} if (!mud.length) return;
      const leis = [...new Set(mud.map(m => m.dip.curto))], resto = mud.length - 1;
      const bt = document.createElement("button"); bt.type = "button"; bt.className = "hd-destaque hd-mud"; bt.dataset.hdMud = mud[0].k;
      bt.innerHTML = `<small>Mudou desde que você leu<span class="hd-n">${mud.length}</span></small><b>${escO(mud[0].dip.curto)}, art. ${escO(mud[0].a)}${resto ? ` e mais ${resto}` : ""}</b><span>Entrou julgado, tese ou súmula depois da sua leitura${leis.length > 1 ? ` em ${escO(leis.slice(0, 4).join(", "))}` : ""}. Toque para reler.</span>`;
      bt.addEventListener("click", () => lsMudouAbrir(bt.dataset.hdMud));
      const leisBox = sec.querySelector(".hd-leis"); if (leisBox) leisBox.after(bt); else sec.querySelector("h3").after(bt);
    };
    pinta(); Promise.resolve(lsRecentes()).then(pinta).catch(() => {});
  }
  function painelHoje(guia, c) {
    if (guia.dataset.hd === "1") return;
    guia.dataset.hd = "1"; guia.classList.add("hd");
    const R = c.R;
    const m = typeof missaoProva === "function" ? missaoProva() : null;
    const ag = typeof window.DPE_AGENDA_HOJE === "function" ? window.DPE_AGENDA_HOJE() : { ativo: false, blocos: [] };
    const pr = typeof missaoPratica === "function" ? missaoPratica() : null;
    const escuro = typeof temaEscuro === "function" && temaEscuro();
    // estudo da banca do edital em uso (e-book do Aprofundamento com o campo "banca")
    const banca = m && typeof ebLista === "function" ? ebLista().find(e => e.banca === m.id) : null;
    // 1. barra de foco e atalhos
    const barra = document.createElement("div"); barra.className = "hd-barra";
    barra.innerHTML = `<div class="hd-ferr"><button type="button" class="hd-pomo" id="hdPomo" aria-pressed="false">${ic("timer")}<b>25:00</b></button><button type="button" class="hd-mini" id="hdPomoZero" aria-label="Zerar o cronômetro de foco" title="Zerar">↺</button>
        <button type="button" class="hd-seg" id="hdFoco" aria-pressed="${!!S.hojeFoco}" title="Esconde o menu e os blocos de baixo">${ic("eye")}<span>Foco</span></button>
        <span class="hd-tema" role="group" aria-label="Tema"><button type="button" data-hd-tema="claro" aria-pressed="${!escuro}">Claro</button><button type="button" data-hd-tema="escuro" aria-pressed="${escuro}">Escuro</button></span></div>
      <div class="hd-atalhos"><button type="button" data-hd-ir="cronograma">${ic("calendar")}Cronograma</button><button type="button" data-hd-ir="simprova">${ic("clipboard")}Simulado</button><button type="button" data-hd-ir="busca">${ic("search")}Pesquisar</button>${m ? `<a href="${escO(m.pagina)}">${ic("map")}Plano da prova</a>` : ""}${banca ? `<button type="button" id="hdBanca">${ic("book")}Linha da banca</button>` : ""}</div>`;
    const btBanca = barra.querySelector("#hdBanca");
    if (btBanca) btBanca.onclick = () => { S.libView = "ebooks"; S.ebId = banca.id; S.ebCap = (S.ajustes.ebPos || {})[banca.id] || 0; go("biblioteca"); window.scrollTo(0, 0); };
    // 2. roteiro do dia
    const rot = document.createElement("section"); rot.className = "hd-roteiro";
    const topo = guia.querySelector(".hg-topo"), prog = guia.querySelector(".hg-progresso");
    if (topo) { rot.appendChild(topo); const h = topo.querySelector("h2"); if (h) h.textContent = "Seu roteiro de hoje"; }
    if (prog) rot.appendChild(prog);
    const pills = rot.querySelector(".hg-pills");
    if (pills && ag.ativo && ag.minutos) pills.insertAdjacentHTML("beforeend", `<span class="pill" title="tempo planejado para hoje no cronograma">⏱ ${Math.floor(ag.minutos / 60)}h${String(ag.minutos % 60).padStart(2, "0")} planejadas</span>`);
    if (ag.ativo) {
      const passos = ag.blocos.map(b => ({ rot: curto(b.nome), tit: b.topico, est: b.feito ? "feito" : "" }));
      const iPend = passos.findIndex(p => !p.est); if (iPend >= 0) passos[iPend].est = "agora";
      passos.push({ rot: "Revisão", tit: R.concluida ? "Meta de cartões cumprida" : `${R.feitos} de ${R.meta} cartões`, est: R.concluida ? "feito" : iPend < 0 && (R.restante || R.aberta) ? "agora" : "" });
      passos.push({ rot: "Questões", tit: "Prática do dia", est: "" });
      rot.insertAdjacentHTML("beforeend", `<ol class="hd-trilho" aria-label="Roteiro de hoje">${passos.map(p => `<li class="${p.est}" title="${escO(p.tit)}"><span class="hd-no" aria-hidden="true">${p.est === "feito" ? ic("check") : p.est === "agora" ? ic("bolt") : ""}</span><span class="hd-rot">${escO(p.rot)}</span><span class="rd-sr">${p.est === "feito" ? " (feito)" : p.est === "agora" ? " (agora)" : ""}</span></li>`).join("")}</ol>`);
    }
    const atraso = guia.querySelector("#crAtraso"); if (atraso) rot.appendChild(atraso);   // à vista: "O dia inteiro" vem recolhido
    const outro = typeof window.DPE_PLANO_DO_DIA === "function" ? window.DPE_PLANO_DO_DIA() : null;
    if (outro) {
      rot.insertAdjacentHTML("beforeend", `<div class="cr-atraso" id="hdOutroPlano"><span><b>Hoje é dia de ${escO(outro.nome)} no seu plano.</b> O plano em uso não tem estudo marcado para hoje.</span><button type="button" class="btn small">Estudar por ${escO(outro.nome)}</button></div>`);
      rot.querySelector("#hdOutroPlano button").onclick = () => { if (window.DPE_RETOMAR_PLANO(outro.id)) go("hoje"); };
    }
    if (m && m.diaDaProva) rot.insertAdjacentHTML("beforeend", `<p class="hd-fase"><b>Hoje é o dia da prova.</b> <span>Confira o local, leve caneta preta de material transparente e ${m.id === "dpu-2026" ? "só marque o que tiver mais chance de acertar: cada erro anula um acerto" : "não deixe questão em branco"}.</span></p>`);
    else if (m && m.fase) rot.insertAdjacentHTML("beforeend", `<p class="hd-fase"><b>Fase ${m.fase.n} de ${m.fase.total} · ${escO(m.fase.nome)}</b> <span>até ${escO(m.fase.ate)}. ${escO(m.fase.foco)}</span></p>`);
    if (!ag.ativo && m && typeof window.DPE_PLANO_RAPIDO === "function") {
      const dias = [["S", "segunda"], ["T", "terça"], ["Q", "quarta"], ["Q", "quinta"], ["S", "sexta"], ["S", "sábado"], ["D", "domingo"]];
      rot.insertAdjacentHTML("beforeend", `<div class="hd-montar"><b>Monte o plano da ${escO(m.titulo)} em um toque</b>
        <p>Prova em ${escO(m.provaBr)}${m.dias > 0 ? ` (faltam ${m.dias} dias)` : ""}. Diga quanto tempo você tem e o app distribui os assuntos do edital pelos seus dias.</p>
        <div class="hd-campos"><label>Horas por dia <select id="hdHoras">${[1, 2, 3, 4, 5, 6, 8].map(h => `<option value="${h}" ${h === 3 ? "selected" : ""}>${h} h</option>`).join("")}</select></label>
          <div class="hd-dias" role="group" aria-label="Dias de estudo">${dias.map(([l, nome], i) => `<button type="button" data-hd-dia="${i + 1}" aria-pressed="${i < 6}" aria-label="${nome}" title="${nome}">${l}</button>`).join("")}</div></div>
        <div class="hg-acoes"><button type="button" class="btn primary" id="hdMontar">Montar meu plano</button><button type="button" class="btn small ghost" data-hd-ir="cronograma">Escolher matérias e pesos</button></div><p class="hd-msg" id="hdMsg" role="status"></p></div>`);
    }
    // 3. próximo passo: contexto no alto, cartões que o assunto libera e as questões da matéria
    const box = guia.querySelector(".hg-proximo"), ol = guia.querySelector(".hg-passos");
    if (box && !box.hidden && box.querySelector("[data-hg-marcar]")) {
      const sm = box.querySelector(".hg-proximo-tx small"), ctx = box.querySelector(".hg-proximo-tx span"), pend = ag.blocos.find(b => !b.feito);
      if (sm) sm.textContent = "Próximo assunto" + (ctx && ctx.textContent ? " · " + ctx.textContent : "");
      let novos = 0; try { if (pend && typeof window.DPE_CARTOES_DO_ASSUNTO === "function") novos = window.DPE_CARTOES_DO_ASSUNTO(pend.chave).filter(id => !S.cards[id]).length; } catch (e) {}
      if (ctx) ctx.textContent = novos ? `${novos} ${novos === 1 ? "cartão novo entra" : "cartões novos entram"} na revisão quando você marcar como estudado.` : "Leia, resolva questões e marque como estudado para seguir o roteiro.";
      if (pr && pr.materia) box.querySelector("[data-hg-marcar]").insertAdjacentHTML("beforebegin", `<button type="button" class="btn small" data-hd-q>${pr.materia.n} questões de ${escO(curto(pr.materia.nome))}</button>`);
    }
    // 4. o dia inteiro (os três passos de sempre), recolhido quando o próximo passo já diz o que fazer
    const dia = document.createElement("details"); dia.className = "hd-dia";
    dia.innerHTML = `<summary>O dia inteiro: assuntos, revisão e prática</summary>`;
    if (ol) { ol.before(dia); dia.appendChild(ol); }
    dia.open = S.hojeDia !== undefined ? !!S.hojeDia : !!(box && box.hidden && !rot.querySelector(".hd-montar"));
    dia.addEventListener("toggle", () => { S.hojeDia = dia.open; });
    const p3 = guia.querySelector('.hg-passo[data-passo="3"] .hg-corpo > button');
    if (p3 && pr) p3.insertAdjacentHTML("beforebegin", `<div class="hg-acoes hd-p3">${pr.materia ? `<button type="button" class="btn small primary" data-hd-q>${pr.materia.n} questões de ${escO(curto(pr.materia.nome))}</button>` : ""}<button type="button" class="btn small" data-hd-ir="simprova">${pr.retomar ? "Retomar o simulado" : pr.semanal === "completa" ? "Simulado da semana: prova completa" : pr.semanal === "meia" ? "Simulado: meia prova" : "Simulado no formato da prova"}</button></div>`);
    // 5. três blocos
    const pn = document.createElement("div"); pn.className = "hd-paineis";
    const dips = typeof LS_DIPS === "function" ? LS_DIPS() : [];
    let ordem = null; try { ordem = dips.length && typeof lsOrdemEdital === "function" ? lsOrdemEdital(dips) : null; } catch (e) {}
    const leis = (ordem ? ordem.lista.map(x => x.dip) : dips).slice(0, 8);
    let nvs = []; try { nvs = typeof nvVisiveis === "function" ? nvVisiveis() : []; } catch (e) {}
    const lidas = S.ajustes.nvLidas || [], nova = nvs.find(n => !lidas.includes(n.id)) || nvs[0], nNov = nvs.filter(n => !lidas.includes(n.id)).length;
    let nEb = 0; try { nEb = typeof ebLista === "function" ? ebLista().length : 0; } catch (e) {}
    const nGl = (DECK.glossario || []).length, nQd = (DECK.quadros || []).length;
    const p1 = `<section class="hd-p" aria-label="Biblioteca e Lei seca"><h3>${ic("book")}Biblioteca e Lei seca</h3>
      ${leis.length ? `<div class="hd-leis">${leis.map(d => `<button type="button" data-hd-lei="${escO(d.id)}" title="${escO(d.nome)}">${escO(d.curto)}</button>`).join("")}${dips.length > leis.length ? `<button type="button" class="mais" data-hd-ir="leiseca">todas</button>` : ""}</div>` : ""}
      ${nova ? `<button type="button" class="hd-destaque" data-hd-ir="novidades"><small>Novidade legislativa${nNov ? `<span class="hd-n">${nNov}</span>` : ""}</small><b>${escO(nova.lei)}</b><span>${escO(nova.titulo)}</span></button>` : ""}
      <form class="hd-busca" id="hdBusca" role="search">${ic("search")}<input type="search" placeholder="Buscar artigo, julgado, súmula…" aria-label="Pesquisar em toda a base" autocomplete="off"></form>
      <div class="hd-chips">${nEb ? `<button type="button" data-hd-lib="ebooks">Aprofundamento (${nEb})</button>` : ""}${nGl ? `<button type="button" data-hd-lib="gloss">Glossário (${nGl})</button>` : ""}${nQd ? `<button type="button" data-hd-lib="quadros">Quadros (${nQd})</button>` : ""}<button type="button" data-hd-ir="informativos">Informativos</button><button type="button" data-hd-ir="tesesstj">Teses do STJ</button></div></section>`;
    const modoN = k => { try { return modoCards(k).length; } catch (e) { return 0; } };
    let est = null, ult = null; try { est = typeof simpEstrutura === "function" ? simpEstrutura() : null; ult = est ? simp().hist.filter(h => simpVale(h) && (typeof simpMesmo !== "function" || simpMesmo(h, est))).pop() : null; } catch (e) {}
    const tiles = [];
    if (est) tiles.push(`<button type="button" class="hd-t destaque" data-hd-ir="simprova">${ic("clipboard")}<span><b>Simulado no formato da prova</b><small>${pr && pr.retomar ? "Em andamento: toque para retomar" : ult ? `Último: ${typeof simpNotaH === "function" ? simpNotaH(ult) : simpNota(ult.certas, ult.total)} · ${est.total} questões` : `${est.total} questões em ${est.grupos.length} grupos, com relógio`}</small></span></button>`);
    const nErr = modoN("errados");
    tiles.push(`<button type="button" class="hd-t erro" data-hd-modo="errados" ${nErr ? "" : "disabled"}>${ic("undo")}<span><b>Só errados</b><small>${nErr ? `${nErr} ${nErr === 1 ? "cartão que você esqueceu" : "cartões que você esqueceu"}` : "Libera quando você errar"}</small></span></button>`);
    if (pr && pr.materia) tiles.push(`<button type="button" class="hd-t" data-hd-q>${ic("target")}<span><b>${pr.materia.n} questões de ${escO(curto(pr.materia.nome))}</b><small>A matéria do assunto de hoje, com gabarito</small></span></button>`);
    for (const [k, g, t, d] of [["relampago", "bolt", "Relâmpago", "5 minutos, 10 cartões"], ["sanguessuga", "drop", "Sanguessugas", "Cartões que você erra sempre"], ["juris", "scale", "Jurisprudência", "Teses e julgados em cartões"]]) {
      const n = modoN(k); tiles.push(`<button type="button" class="hd-t" data-hd-modo="${k}" ${n ? "" : "disabled"}>${ic(g)}<span><b>${t}</b><small>${n ? d : "Sem cartões ainda"}</small></span></button>`);
    }
    let ouvir = false; try { ouvir = typeof ouvirOk === "function" && ouvirOk(); } catch (e) {}
    if (ouvir) tiles.push(`<button type="button" class="hd-t" data-hd-ir="ouvir">${ic("headphones")}<span><b>Modo ouvir</b><small>Revise de olhos livres, em áudio</small></span></button>`);
    const p2 = `<section class="hd-p" aria-label="Treinar e fixar"><h3>${ic("target")}Treinar e fixar</h3><div class="hd-tiles">${tiles.join("")}</div>
      <div class="hd-chips"><button type="button" data-hd-ir="prova">Provas anteriores</button><button type="button" data-hd-ir="sessao">Todos os modos</button></div></section>`;
    let cob = null; try { cob = typeof missaoCobertura === "function" ? missaoCobertura() : null; } catch (e) {}
    const p3html = cob ? `<section class="hd-p" aria-label="Análise do edital"><h3>${ic("chart")}Análise do edital</h3>
      <p class="hd-sub">${escO(cob.titulo)} · <b>${cob.feitos} de ${cob.total}</b> assuntos estudados${cob.ultimo ? ` · último simulado ${cob.ultimo}` : ""}</p>
      ${cob.grupos.map(g => `<div class="hd-g"><div><b>${escO(g.rotulo)}</b><span>${g.feitos}/${g.total} assuntos${g.sim ? ` · simulado ${g.sim[0]}/${g.sim[1]}` : ""}</span></div><div class="hd-gb" role="progressbar" aria-label="${escO(g.rotulo)}: assuntos estudados" aria-valuemin="0" aria-valuemax="${g.total}" aria-valuenow="${g.feitos}"><i style="width:${g.total ? Math.round(100 * g.feitos / g.total) : 0}%"></i></div></div>`).join("")}
      <div class="hd-chips"><button type="button" data-hd-ir="incidencia">Mapa de incidência</button><button type="button" data-hd-ir="estatisticas">Progresso</button></div></section>` : "";
    pn.innerHTML = p1 + p2 + p3html;
    guia.prepend(rot); guia.prepend(barra); guia.appendChild(pn);
    mudouHoje(pn);
    // ações
    guia.querySelectorAll("[data-hd-ir]").forEach(b => b.addEventListener("click", () => { const x = b.dataset.hdIr; if (x === "sessao") S.session = null; if (x === "prova") S.pvId = ""; go(x); }));
    guia.querySelectorAll("[data-hd-lei]").forEach(b => b.addEventListener("click", () => { S.lsDip = b.dataset.hdLei; S.lsGrp = 0; S.lsQ = ""; go("leiseca"); }));
    guia.querySelectorAll("[data-hd-lib]").forEach(b => b.addEventListener("click", () => { S.libView = b.dataset.hdLib; go("biblioteca"); }));
    guia.querySelectorAll("[data-hd-modo]").forEach(b => b.addEventListener("click", () => startModo(b.dataset.hdModo)));
    guia.querySelectorAll("[data-hd-q]").forEach(b => b.addEventListener("click", () => simpIniciarMateria(pr.materia.gi, pr.materia.mi)));
    guia.querySelector("#hdBusca").addEventListener("submit", e => { e.preventDefault(); S.buscaQ = e.target.querySelector("input").value.trim(); S.buscaEsc = ""; go("busca"); });
    guia.querySelectorAll("[data-hd-tema]").forEach(b => b.addEventListener("click", () => { temaEscolher(b.dataset.hdTema); const e2 = temaEscuro(); guia.querySelectorAll("[data-hd-tema]").forEach(x => x.setAttribute("aria-pressed", String((x.dataset.hdTema === "escuro") === e2))); }));
    guia.querySelector("#hdPomo").addEventListener("click", pomoAlternar);
    guia.querySelector("#hdPomoZero").addEventListener("click", () => { clearInterval(POMO.t); POMO.t = null; POMO.fim = 0; POMO.resta = 1500; pomoPinta(); });
    guia.querySelector("#hdFoco").addEventListener("click", e => { S.hojeFoco = !S.hojeFoco; e.currentTarget.setAttribute("aria-pressed", String(!!S.hojeFoco)); foco(); });
    guia.querySelectorAll("[data-hd-dia]").forEach(b => b.addEventListener("click", () => b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"))));
    const montar = guia.querySelector("#hdMontar");
    if (montar) montar.addEventListener("click", () => {
      const ds = [...guia.querySelectorAll('[data-hd-dia][aria-pressed="true"]')].map(b => +b.dataset.hdDia), horas = +guia.querySelector("#hdHoras").value || 3, msg = guia.querySelector("#hdMsg");
      if (!ds.length) { msg.textContent = "Escolha ao menos um dia da semana."; return; }
      const r = window.DPE_PLANO_RAPIDO(m.id, { horasSemana: horas * ds.length, dias: ds });
      if (!r.ok) { msg.textContent = r.msg || "Não foi possível montar o plano."; return; }
      if (!S.ajustes.prova) { S.ajustes.prova = m.prova; queue("ajustes"); }
      try { toast(`Plano montado: ${horas} h por dia, ${ds.length} ${ds.length === 1 ? "dia" : "dias"} por semana. O assunto de hoje já está no roteiro.`); } catch (e) {}
      renderHoje();
    });
    pomoPinta();
  }
  // modo foco: só no Hoje, esconde o menu e os blocos de baixo (o botão Foco continua à vista para sair)
  function foco() {
    const r = document.documentElement, on = typeof S === "object" && S.tab === "hoje" && !!S.hojeFoco;
    if (on) r.dataset.rdFoco = "1"; else delete r.dataset.rdFoco;
  }
  function organizarHoje(main) {
    const hero = main.querySelector(".hero");
    if (!hero) return;
    let guia = main.querySelector(":scope > .hoje-guia");
    if (!guia) {
      const cr = main.querySelector("#cronogramaHoje");
      const temPlano = !!(cr && cr.classList.contains("cr-hoje-conteudo"));
      const caixas = cr ? [...cr.querySelectorAll("[data-cr-concluir]")] : [];
      const estudou = temPlano && caixas.length > 0 && caixas.every(c => c.checked);
      const diaLivre = temPlano && !caixas.length;
      const R = { restante: 0, concluida: false, aberta: false, n: 0, min: 0, feitos: 0, meta: 0 };
      try {
        const p = plan(), b = selecionarBloco(p), d = rotinaDiaria();
        Object.assign(R, { restante: p.due.length + p.newToday.length, concluida: !!d.concluida, n: b.q.length, min: b.minutos, feitos: Math.min(d.feitos, d.meta), meta: d.meta });
        R.aberta = !!(S.session && S.session.ui && S.session.modo === "plano" && S.session.dia === today());
      } catch (e) {}
      const h = new Date().getHours(), oi = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
      guia = document.createElement("section"); guia.className = "hoje-guia"; guia.setAttribute("aria-label", "Seu estudo de hoje");
      guia.innerHTML = `<div class="hg-topo"><div><small>${oi}</small><h2>Seu estudo de hoje</h2></div><span class="hg-pills"></span></div>
        <p class="hg-progresso"></p><div class="hg-proximo" hidden></div><ol class="hg-passos"></ol>`;
      const pills = hero.querySelector(".pills");
      if (pills) {   // contadores com legenda
        for (const pl of pills.querySelectorAll(".pill")) {
          const n = +((pl.textContent.match(/\d+/) || [0])[0]), tt = pl.getAttribute("title") || "";
          if (/prova/.test(tt)) pl.textContent = `🎯 ${n} ${n === 1 ? "dia" : "dias"} para a prova`;
          else if (/seguidos/.test(tt)) pl.textContent = `🔥 ${n} ${n === 1 ? "dia seguido" : "dias seguidos"}`;
        }
        guia.querySelector(".hg-pills").appendChild(pills);
      }
      const nAss = caixas.length, nFeitos = caixas.filter(c => c.checked).length;
      guia.querySelector(".hg-progresso").textContent = temPlano
        ? (nAss ? `Hoje: ${nFeitos} de ${nAss} ${nAss === 1 ? "assunto estudado" : "assuntos estudados"} · ${R.feitos} de ${R.meta} cartões revisados` : `Hoje é dia livre no seu cronograma · ${R.feitos} de ${R.meta} cartões revisados`)
        : "";
      guia.querySelector(".hg-progresso").hidden = !temPlano;
      const ol = guia.querySelector(".hg-passos");
      // passo 1: estudar o conteúdo
      const p1 = temPlano
        ? passo(1, diaLivre ? "Dia livre no seu cronograma" : estudou ? (nAss > 1 ? "Assuntos de hoje estudados" : "Assunto de hoje estudado") : (nAss > 1 ? `Estude os ${nAss} assuntos de hoje` : "Estude o assunto de hoje"), diaLivre ? "Seu ciclo continua no próximo dia de estudo." : estudou ? "Os cartões deles já estão na sua revisão." : "Use os botões de cada assunto. Ao terminar, marque como estudado: os cartões dele entram na revisão.", estudou || diaLivre ? "feito" : "agora")
        : passo(1, "Monte seu cronograma", "Escolha o edital da sua Defensoria, as horas e os dias. O app indica o assunto de cada dia.", "agora");
      if (cr && temPlano && (estudou || diaLivre)) {   // passo feito: o conteúdo fica recolhido para o passo 2 aparecer
        const det = document.createElement("details"); det.className = "hg-feito-det";
        det.innerHTML = `<summary>${diaLivre ? "Ver o cronograma" : "Ver o assunto de hoje"}</summary>`; det.appendChild(cr);
        p1.querySelector(".hg-corpo").appendChild(det);
      } else if (cr) p1.querySelector(".hg-corpo").appendChild(cr);
      else p1.querySelector(".hg-corpo").insertAdjacentHTML("beforeend", `<button type="button" class="btn primary small" data-hg-ir="cronograma">Abrir o Cronograma</button>`);
      ol.appendChild(p1);
      // passo 2: revisar (resumo curto; o painel original fica oculto aqui dentro, com os mesmos botões e metas)
      const vazio = temPlano ? "Os cartões do assunto entram aqui depois que você marcar “Estudei este assunto”." : "Os cartões aparecem aqui depois que você estudar o primeiro assunto do cronograma.";
      const p2 = passo(2, "Revise os cartões", R.restante || R.aberta || R.concluida ? "" : vazio, R.concluida ? "feito" : ((R.restante || R.aberta) && (estudou || diaLivre || !temPlano)) ? "agora" : "depois");
      const c2 = p2.querySelector(".hg-corpo");
      if (R.aberta) c2.insertAdjacentHTML("beforeend", `<div class="hg-acoes"><button type="button" class="btn primary" data-hg-start>Retomar bloco</button></div>`);
      else if (R.concluida) c2.insertAdjacentHTML("beforeend", `<p class="hg-linha">Meta de hoje cumprida: ${R.feitos}/${R.meta} cartões.</p>${R.restante ? `<div class="hg-acoes"><button type="button" class="btn small" data-hg-start>Revisar mais (opcional)</button></div>` : ""}`);
      else if (R.restante) c2.insertAdjacentHTML("beforeend", `<p class="hg-linha"><b>${R.n} ${R.n === 1 ? "cartão" : "cartões"}</b> no próximo bloco · cerca de ${R.min} min · meta de hoje ${R.feitos}/${R.meta}</p><div class="hg-acoes"><button type="button" class="btn primary" data-hg-start>Começar revisão</button><button type="button" class="btn ghost small" data-hg-leve>Hoje, só 5 cartões</button></div>`);
      const metas = hero.querySelector(".rd-goal-details") || null;
      hero.hidden = true; hero.classList.add("hg-original"); c2.appendChild(hero);
      ol.appendChild(p2);
      if (metas) { metas.open = false; metas.classList.add("hg-metas"); guia.dataset.metas = "1"; guia._metas = metas; }
      // passo 3: praticar
      const p3 = passo(3, "Pratique com questões (opcional)", "Questões de prova, simulados e treino de 2ª fase.", "depois");
      p3.querySelector(".hg-corpo").insertAdjacentHTML("beforeend", `<button type="button" class="btn small" data-hg-ir="sessao">Abrir questões e modos de estudo</button>`);
      ol.appendChild(p3);
      main.prepend(guia);
      proximoPasso(guia, { cr, temPlano, R });
      try { painelHoje(guia, { R }); } catch (e) { console.warn("painel do Hoje", e); }
      guia.querySelectorAll("[data-hg-ir]").forEach(b => b.addEventListener("click", () => { if (b.dataset.hgIr === "sessao") S.session = null; go(b.dataset.hgIr); }));
      guia.querySelectorAll("[data-hg-start]").forEach(b => b.addEventListener("click", () => $o("#start")?.click()));
      guia.querySelectorAll("[data-hg-leve]").forEach(b => b.addEventListener("click", () => $o("#hojeLeve")?.click()));
    }
    // o restante vai para "Mais" (inclusive o que outro módulo acrescentar depois)
    let mais = main.querySelector(":scope > .hoje-mais");
    if (!mais) {
      mais = document.createElement("details"); mais.className = "hoje-mais"; mais.id = "hojeMais";
      if (S.hojeMaisAberto) mais.open = true;
      mais.innerHTML = `<summary><span>Mais: meta, semana, fila e recursos</span></summary><div class="hoje-mais-corpo"></div>`;
      mais.addEventListener("toggle", () => { S.hojeMaisAberto = mais.open; });
      guia.after(mais);
    }
    const corpo = mais.querySelector(".hoje-mais-corpo");
    if (guia._metas && guia._metas.parentNode !== corpo) corpo.prepend(guia._metas);   // ajustar a meta diária: em "Mais"
    for (const el of [...main.children]) {
      if (el === guia || el === mais || el.classList.contains("mv-assina")) continue;
      if (el.classList.contains("rd-welcome")) { el.remove(); continue; }      // a saudação já está no roteiro
      if (el.classList.contains("note") && el.classList.contains("warn")) continue;   // aviso de backup continua à vista (logo antes de "Mais")
      if (el.querySelector && el.querySelector("#goEstudar")) { el.remove(); continue; }   // repetia o passo 3
      corpo.appendChild(el);
    }
    const aviso = main.querySelector(":scope > .note.warn"); if (aviso && mais.previousElementSibling !== aviso) mais.before(aviso);
  }

  // ---------- Estudar: primeiro o disponível ----------
  function recolher(grade, tiles, titulo) {
    if (!tiles.length) return;
    const d = document.createElement("details"); d.className = "es-recolhido";
    d.innerHTML = `<summary>${escO(titulo)} (${tiles.length})</summary><div class="es-grid"></div>`;
    const g = d.querySelector(".es-grid"); tiles.forEach(t => g.appendChild(t));
    grade.after(d);
  }
  function organizarEstudar(main) {
    const grades = [...main.querySelectorAll(":scope > .es-grid")];
    if (!grades.length || grades[0].dataset.org === "1") return;   // a tela nova (innerHTML) traz grades sem a marca
    grades[0].dataset.org = "1";
    const [ler, ...resto] = grades;
    if (ler) {
      const tiles = [...ler.querySelectorAll(":scope > .es-t")];
      const chave = t => t.id || t.dataset.estab || "";
      const extras = tiles.filter(t => !LEITURA_PRINCIPAL.includes(chave(t)));
      // Aprofundamento (resumos por matéria) primeiro
      const eb = tiles.find(t => t.id === "goEb"); if (eb) ler.prepend(eb);
      recolher(ler, extras, "Mais materiais de leitura");
    }
    for (const g of resto) {
      const off = [...g.querySelectorAll(":scope > .es-t[disabled]")];
      if (!off.length) continue;
      const sec = g.previousElementSibling && g.previousElementSibling.classList.contains("es-sec") ? g.previousElementSibling : null;
      if (off.length === g.querySelectorAll(":scope > .es-t").length && sec && sec.id === "es-erros") {
        // nenhum erro ainda: a seção inteira some, com o atalho
        sec.hidden = true; g.hidden = true;
        const at = main.querySelector('.es-atalhos a[href="#es-erros"]'); if (at) at.hidden = true;
        continue;
      }
      recolher(g, off, "Modos que liberam conforme você estuda");
    }
    const prox = main.querySelector(":scope > .es-hoje");
    if (prox && prox.querySelector("#esStart[disabled]")) prox.hidden = true;   // sem cartões: o caminho está em Hoje
  }

  function organizar() {
    try {
      navegacao(); foco();
      if (typeof S !== "object" || S.mode === "loading") return;
      const main = $o("#main"); if (!main) return;
      if (S.tab === "hoje") organizarHoje(main);
      else if (S.tab === "sessao" && !S.session) organizarEstudar(main);
    } catch (e) { console.warn("organização da tela", e); }
  }
  function instalar() {
    window.__organizacaoInstalada = true;
    estilo();
    const main = $o("#main");
    // depois que todas as partes do app desenham a tela (microtarefa), organiza; mudanças dentro de #main repetem
    let agendado = false;
    const agendar = () => { if (agendado) return; agendado = true; Promise.resolve().then(() => { agendado = false; organizar(); }); };
    new MutationObserver(agendar).observe(main, { childList: true });
    const nav = $o("#tabs"); if (nav) new MutationObserver(agendar).observe(nav, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
    window.DPE_ORGANIZAR = organizar;
    organizar();
  }
  (function esperar() {
    try { if (typeof S === "object" && typeof renderHoje === "function" && typeof go === "function" && $o("#main") && $o("#tabs")) { instalar(); return; } } catch (e) {}
    setTimeout(esperar, 150);
  })();
})();
