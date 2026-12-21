// ===================== aba Informativos: STF e STJ desde 2019 =====================
// Texto oficial público dos Informativos, coletado por ferramentas/conteudo/informativos/coletar.py e publicado em
// arquivos/informativos/ (indice.json + um arquivo por tribunal e ano). Carrega sob demanda e fica no cache do
// service worker. O "lido" fica em S.ajustes.inf.lidos e sincroniza com os demais ajustes.
const INF_PASSO = 25;
const infCache = {};
let _infIndice = null;
async function infJson(arq) {
  if (infCache[arq]) return infCache[arq];
  const r = await fetch("arquivos/informativos/" + arq);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return (infCache[arq] = await r.json());
}
// Recoleta de dezembro de 2026: em 26 edições do STF de 2024 a 2026 saíram itens falsos (a segunda linha de processo de um
// julgamento conjunto virava um item) e, nas edições 804 e 880, o STJ mudou a ordem da página. A marca de "lido" é guardada pela
// posição do julgado na edição: aqui ela acompanha o julgado, uma vez (id antigo -> id novo; 0 = o item era falso e saiu).
const INF_REPOS = {"STF1121-2":0,"STF1121-3":"STF1121-2","STF1121-4":"STF1121-3","STF1121-5":"STF1121-4","STF1121-6":"STF1121-5","STF1121-7":"STF1121-6","STF1121-8":"STF1121-7","STF1121-9":"STF1121-8","STF1121-10":"STF1121-9","STF1126-2":0,"STF1126-3":"STF1126-2","STF1129-1":0,"STF1129-2":"STF1129-1","STF1129-3":"STF1129-2","STF1129-4":"STF1129-3","STF1131-6":0,"STF1132-5":0,"STF1135-3":0,"STF1135-4":"STF1135-3","STF1135-5":"STF1135-4","STF1136-1":0,"STF1136-2":"STF1136-1","STF1136-3":"STF1136-2","STF1136-4":"STF1136-3","STF1143-2":0,"STF1143-3":"STF1143-2","STF1143-4":"STF1143-3","STF1143-5":"STF1143-4","STF1143-6":"STF1143-5","STF1143-7":"STF1143-6","STF1143-8":"STF1143-7","STF1143-9":"STF1143-8","STF1143-10":"STF1143-9","STF1146-3":0,"STF1146-4":"STF1146-3","STF1146-5":"STF1146-4","STF1146-6":"STF1146-5","STF1146-7":"STF1146-6","STF1146-8":"STF1146-7","STF1146-9":"STF1146-8","STF1154-5":0,"STF1158-5":0,"STF1158-6":"STF1158-5","STF1158-7":"STF1158-6","STF1162-3":0,"STF1162-4":"STF1162-3","STF1163-7":0,"STF1163-8":"STF1163-7","STF1163-9":"STF1163-8","STF1163-10":"STF1163-9","STF1163-11":"STF1163-10","STF1168-1":0,"STF1168-2":"STF1168-1","STF1171-7":0,"STF1184-4":0,"STF1184-5":"STF1184-4","STF1184-6":"STF1184-5","STF1198-3":0,"STF1203-5":0,"STF1203-6":"STF1203-5","STF1203-7":"STF1203-6","STF1203-8":"STF1203-7","STF1203-9":"STF1203-8","STF1203-10":"STF1203-9","STF1203-11":"STF1203-10","STF1207-5":0,"STF1207-6":"STF1207-5","STF1207-7":0,"STF1210-1":0,"STF1210-2":0,"STF1210-3":"STF1210-1","STF1210-4":"STF1210-2","STF1210-5":"STF1210-3","STF1210-6":"STF1210-4","STF1210-7":"STF1210-5","STF1213-2":0,"STF1213-3":0,"STF1214-2":0,"STF1214-3":"STF1214-2","STF1214-4":"STF1214-3","STF1217-2":0,"STF1224-4":0,"STF1225-4":0,"STF1231-4":0,"STF1231-5":"STF1231-4","STF1231-6":"STF1231-5","STF1231-7":0,"STJ804-0":"STJ804-1","STJ804-1":"STJ804-2","STJ804-2":"STJ804-3","STJ804-3":"STJ804-0","STJ880-0":"STJ880-1","STJ880-1":"STJ880-2","STJ880-2":"STJ880-3","STJ880-3":"STJ880-4","STJ880-4":"STJ880-5","STJ880-5":"STJ880-6","STJ880-6":"STJ880-7","STJ880-7":"STJ880-8","STJ880-8":"STJ880-9","STJ880-9":"STJ880-10","STJ880-10":"STJ880-11","STJ880-11":"STJ880-12","STJ880-12":"STJ880-13","STJ880-13":"STJ880-14","STJ880-14":"STJ880-15","STJ880-15":"STJ880-0"};
const infMapa = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function infConv(inf) {   // as marcas de um aparelho na posição atual dos julgados, sem mexer no que foi recebido
  const antes = infMapa(infMapa(inf).lidos); if (infMapa(inf).pos === 2) return { ...antes };
  const depois = {}; for (const k of Object.keys(antes)) { const d = k in INF_REPOS ? INF_REPOS[k] : k; if (d) depois[d] = antes[k]; }
  return depois;
}
function infLidos() {
  ensureAj(); const inf = (S.ajustes.inf = infMapa(S.ajustes.inf)); inf.lidos = infMapa(inf.lidos);
  if (inf.pos !== 2) { const mudou = Object.keys(inf.lidos).some(k => k in INF_REPOS); inf.lidos = infConv(inf); inf.pos = 2; if (mudou) queue("ajustes"); }
  return inf.lidos;
}
// Marcar grava a hora; desmarcar tira a marca e guarda a hora em inf.des. Na sincronização, as marcas dos dois aparelhos se
// somam e, para o mesmo julgado, vale o gesto mais recente: sem a hora da desmarcação, a marca do outro aparelho voltava.
function infMarcar(id, lido) {
  const l = infLidos(), des = (S.ajustes.inf.des = infMapa(S.ajustes.inf.des));
  if (lido) { l[id] = Date.now(); delete des[id]; } else { delete l[id]; des[id] = Date.now(); }
  queue("ajustes");
}
function infJunta(a, b) {   // a e b: ajustes.inf de cada aparelho
  const la = infConv(a), lb = infConv(b), da = infMapa(infMapa(a).des), db = infMapa(infMapa(b).des), lidos = {}, des = {};
  for (const id of new Set([...Object.keys(la), ...Object.keys(lb), ...Object.keys(da), ...Object.keys(db)])) {
    const lido = Math.max(+la[id] || 0, +lb[id] || 0), fora = Math.max(+da[id] || 0, +db[id] || 0);
    if (lido > fora) lidos[id] = lido; else if (fora) des[id] = fora;
  }
  const tarde = Object.entries(des).sort((x, y) => y[1] - x[1]).slice(0, 2000);   // desmarcações antigas já chegaram a todo aparelho
  return { lidos, des: Object.fromEntries(tarde), pos: 2 };
}
// "DIREITO PENAL – CÓDIGO PENAL; ..." ou "DIREITO PENAL, DIREITO PROCESSUAL PENAL" -> ["Direito Penal", ...]
function infAreas(ramo) {
  const base = String(ramo || "").split(/\s+[–—-]\s+/)[0];   // "DIREITO X – tema; tema" (o STF usa –, — ou -)
  return [...new Set(base.split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean)
    .map(x => x.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase())
      .replace(/(?!^)\b(Do|Da|De|E|Dos|Das|Com|Em|No|Na|A|À|O|Para)\b/g, m => m.toLowerCase())
      .replace(/Tribut\S*rio/, "Tributário").replace(/Crian\S*a\b/, "Criança").replace("Cosntitucional", "Constitucional")))];   // erros de digitação da fonte
}
function infAchata(eds) {
  const out = [];
  for (const ed of eds) ed.itens.forEach((it, i) => out.push({
    id: ed.tribunal + ed.info + "-" + i, trib: ed.tribunal, info: ed.info, data: ed.data, orgao: it.orgao || "",
    areas: infAreas(it.ramo), ramo: it.ramo || "", titulo: it.titulo || it.tema || "", processo: it.processo || it.fecho || "",
    tese: it.tese || "", resumo: it.resumo || "", extra: it.adicionais || "", notas: it.notas || []
  }));
  return out;
}
const infData = iso => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "";
function infCard(x, lidos) {
  const par = t => String(t || "").split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
  return `<article class="inf-item${lidos[x.id] ? " lido" : ""}">
    <header><span class="inf-trib" data-t="${x.trib}">${x.trib}</span><span class="inf-meta">Info ${x.info} · ${infData(x.data)}${x.orgao ? " · " + esc(x.orgao) : ""}</span>
      <label class="inf-lido"><input type="checkbox" data-inf-lido="${esc(x.id)}" ${lidos[x.id] ? "checked" : ""}> lido</label></header>
    <h4>${esc(x.titulo)}</h4>
    ${x.areas.length ? `<p class="inf-areas">${x.areas.map(a => `<span>${esc(a)}</span>`).join("")}</p>` : ""}
    ${x.tese ? `<div class="inf-tese"><b>${x.trib === "STJ" ? "Destaque" : "Tese"}</b>${par(x.tese)}</div>` : ""}
    ${x.resumo ? `<details><summary>${x.trib === "STJ" ? "Inteiro teor (resumo)" : "Resumo"}</summary><div class="inf-res">${par(x.resumo)}</div></details>` : ""}
    ${x.extra ? `<details><summary>Legislação e precedentes</summary><div class="inf-res">${par(x.extra.replace(/ \| /g, "\n"))}</div></details>` : ""}
    ${x.notas.length ? `<details><summary>Notas (${x.notas.length})</summary><div class="inf-res">${x.notas.map(n => `<p>${esc(n)}</p>`).join("")}</div></details>` : ""}
    ${x.processo ? `<p class="inf-proc">${esc(x.processo)}</p>` : ""}
  </article>`;
}
async function renderInformativos() {
  const F = (S.infF ||= { trib: "", ano: "", area: "", q: "", tese: false, nao: false, n: INF_PASSO });
  $("#main").innerHTML = `<h2>Informativos</h2><p class="sub">Carregando…</p>`;
  try { _infIndice ||= await infJson("indice.json"); }
  catch (e) { $("#main").innerHTML = `<h2>Informativos</h2><p class="sub">Os informativos ainda não foram baixados. Conecte-se à internet uma vez nesta tela para guardá-los no aparelho.</p>`; return; }
  const anos = [...new Set(_infIndice.map(i => i.ano))].sort().reverse();
  const arqs = _infIndice.filter(i => (!F.trib || i.tribunal === F.trib) && (!F.ano || i.ano === F.ano));
  let todos = [];
  try { for (const a of arqs) todos = todos.concat(infAchata(await infJson(a.arquivo))); }
  catch (e) { $("#main").innerHTML = `<h2>Informativos</h2><p class="sub">Não foi possível carregar os dados agora. Tente de novo com internet.</p>`; return; }
  todos.sort((a, b) => (b.data || "").localeCompare(a.data || "") || b.info - a.info);
  const areas = [...new Set(todos.flatMap(x => x.areas))].sort((a, b) => a.localeCompare(b, "pt"));
  const lidos = infLidos(), palavras = norm(F.q).split(" ").filter(Boolean);
  const lista = todos.filter(x => (!F.area || x.areas.includes(F.area)) && (!F.tese || x.tese) && (!F.nao || !lidos[x.id])
    && (!palavras.length || (t => palavras.every(w => t.includes(w)))(norm([x.titulo, x.tese, x.resumo, x.processo, x.ramo, x.extra].join(" ")))));
  const mostra = lista.slice(0, F.n);
  const n = (t) => _infIndice.filter(i => i.tribunal === t).reduce((s, i) => s + i.itens, 0);
  $("#main").innerHTML = `
    <section class="inf-hero"><p class="inf-kicker">STF e STJ · desde 2019</p><h2>Informativos</h2>
      <p>Texto oficial dos Informativos de Jurisprudência, com busca e filtros por matéria. Confira sempre a fonte antes de citar.</p>
      <div class="inf-stats"><div><b>${n("STF")}</b><span>julgados do STF</span></div><div><b>${n("STJ")}</b><span>julgados do STJ</span></div><div><b>${Object.keys(lidos).length}</b><span>marcados como lidos</span></div></div></section>
    <div class="inf-filtros">
      <input type="search" id="infQ" placeholder="Buscar por tema, tese, artigo ou processo" value="${esc(F.q)}" aria-label="Buscar nos informativos">
      <select id="infT" aria-label="Tribunal"><option value="">STF e STJ</option><option value="STF"${F.trib === "STF" ? " selected" : ""}>STF</option><option value="STJ"${F.trib === "STJ" ? " selected" : ""}>STJ</option></select>
      <select id="infA" aria-label="Ano"><option value="">Todos os anos</option>${anos.map(a => `<option${F.ano === a ? " selected" : ""}>${a}</option>`).join("")}</select>
      <select id="infR" aria-label="Matéria"><option value="">Todas as matérias</option>${areas.map(a => `<option${F.area === a ? " selected" : ""}>${esc(a)}</option>`).join("")}</select>
      <label><input type="checkbox" id="infTese" ${F.tese ? "checked" : ""}> com tese/destaque</label>
      <label><input type="checkbox" id="infNao" ${F.nao ? "checked" : ""}> só não lidos</label>
    </div>
    <p class="inf-cont" aria-live="polite">${plural(lista.length, "julgado", "julgados")}</p>
    <div class="inf-lista">${mostra.map(x => infCard(x, lidos)).join("") || `<p class="sub">Nada com esses filtros.</p>`}</div>
    ${lista.length > mostra.length ? `<p style="text-align:center"><button class="btn" id="infMais">Mostrar mais (${lista.length - mostra.length})</button></p>` : ""}
    <p class="src">Fontes: Informativo do STF (portal.stf.jus.br) e Informativo de Jurisprudência do STJ (processo.stj.jus.br). Resumos oficiais, sem alteração de conteúdo.</p>`;
  const vol = () => { F.n = INF_PASSO; renderInformativos(); };
  let tq; $("#infQ").oninput = e => { F.q = e.target.value; clearTimeout(tq); tq = setTimeout(() => { F.n = INF_PASSO; renderInformativos().then(() => { const i = $("#infQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 350); };
  $("#infT").onchange = e => { F.trib = e.target.value; vol(); };
  $("#infA").onchange = e => { F.ano = e.target.value; vol(); };
  $("#infR").onchange = e => { F.area = e.target.value; vol(); };
  $("#infTese").onchange = e => { F.tese = e.target.checked; vol(); };
  $("#infNao").onchange = e => { F.nao = e.target.checked; vol(); };
  $("#infMais")?.addEventListener("click", () => { F.n += INF_PASSO; renderInformativos(); });
  document.querySelectorAll("[data-inf-lido]").forEach(b => b.onchange = () => {
    infMarcar(b.dataset.infLido, b.checked);
    b.closest(".inf-item").classList.toggle("lido", b.checked);
  });
}
// ===================== fim da aba Informativos =====================
