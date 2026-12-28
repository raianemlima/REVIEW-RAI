import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = p => readFileSync(new URL(p, raiz), "utf8");
const aba = ler("ferramentas/ajustes/aba_informativos/aba.js");
// a busca é comum às telas do app e mora no app-src.txt
const codigo = ler("app-src.txt"), busca = codigo.slice(codigo.indexOf("// ===================== busca inteligente"), codigo.indexOf("// ===================== fim da busca inteligente"));

// ambiente mínimo do app: helpers globais, estado e fetch lendo arquivos/informativos do disco
function ambiente() {
  const dom = new JSDOM(`<main id="main"></main>`, { runScripts: "outside-only" });
  const w = dom.window;
  const helpers = `
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\\s+/g, " ").trim();
    const plural = (n, a, b) => n + " " + (n === 1 ? a : b);
    var S = { ajustes: {} }; let filas = [];
    const ensureAj = () => S.ajustes; const queue = k => filas.push(k);
  `;
  w.fetch = async url => {
    const nome = String(url).replace("arquivos/informativos/", "");
    try { const txt = readFileSync(new URL("arquivos/informativos/" + nome, raiz), "utf8"); return { ok: true, status: 200, json: async () => JSON.parse(txt) }; }
    catch { return { ok: false, status: 404 }; }
  };
  w.eval(helpers + busca + aba + "\nwindow.renderInformativos = renderInformativos; window.infAreas = infAreas; window.getS = () => S; window.infJunta = infJunta; window.infMarcar = infMarcar;");
  return w;
}
const espera = ms => new Promise(r => setTimeout(r, ms));

test("dados dos informativos: indice confere com os arquivos e há STF e STJ desde 2019", () => {
  const indice = JSON.parse(ler("arquivos/informativos/indice.json"));
  const arqs = readdirSync(new URL("arquivos/informativos/", raiz)).filter(f => /^st[fj]-\d{4}\.json$/.test(f));
  assert.equal(indice.length, arqs.length);
  assert.ok(indice.some(i => i.tribunal === "STF" && i.ano === "2024") && indice.some(i => i.tribunal === "STJ" && i.ano === "2026"));
  for (const t of ["STF", "STJ"]) assert.deepEqual(indice.filter(i => i.tribunal === t).map(i => i.ano), ["2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"], `${t}: um arquivo por ano, sem buraco`);
  for (const i of indice) {
    const eds = JSON.parse(ler("arquivos/informativos/" + i.arquivo));
    assert.equal(eds.length, i.edicoes);
    assert.equal(eds.reduce((n, e) => n + e.itens.length, 0), i.itens);
    assert.equal(Math.min(...eds.map(e => e.info)), i.de); assert.equal(Math.max(...eds.map(e => e.info)), i.ate);
    for (const e of eds) {
      assert.equal(e.data.slice(0, 4), i.ano, `${i.tribunal} ${e.info} fora do ano do arquivo`);
      assert.ok(e.data >= "2019-01-01", `${i.tribunal} ${e.info} anterior a 2019`);
      for (const it of e.itens) assert.ok(it.titulo || it.tema, `${i.tribunal} ${e.info}: item sem título`);
    }
    // coleta de dezembro de 2026 (todos os anos): sem acento corrompido; no STF, todo julgado tem corpo e a linha do processo,
    // que não vira título de outro julgado (no STJ, afetação de repetitivo vem só com o tema)
    for (const e of eds) for (const it of e.itens) {
      assert.ok(!/Ã[§£©¡³ª]|[\u0080-\u009f]/.test(JSON.stringify(it)), `${i.tribunal} ${e.info}: texto com acento corrompido`);
      if (i.tribunal === "STJ") { assert.ok(it.processo, `STJ ${e.info}: item sem processo`); continue; }
      assert.ok(it.resumo || it.tese, `STF ${e.info}: julgado sem resumo nem tese`);
      assert.ok(it.fecho || e.info === 1185, `STF ${e.info}: julgado sem a linha do processo`);   // na 1185, um julgado saiu sem a linha na própria página
      assert.ok(!/^[A-Z][A-Za-z]{1,7} \d.*(rel\.|relator)/.test(it.titulo), `STF ${e.info}: linha de processo no título`);
      assert.ok(!/^Com base ness|^Supremo Tribunal Federal/.test(it.titulo), `STF ${e.info}: parágrafo do resumo ou rodapé no título`);
    }
  }
});

test("dados dos informativos: sem dado pessoal nem marcador de coleta", () => {
  for (const f of readdirSync(new URL("arquivos/informativos/", raiz))) {
    const t = ler("arquivos/informativos/" + f);
    assert.ok(!/uid:|cpfCnpj|Baixado por|Nenhum caso foi selecionado/.test(t), f);
  }
});

test("aba Informativos: lista, filtra por tribunal e busca, e guarda o lido em S.ajustes.inf", async () => {
  const w = ambiente();
  await w.renderInformativos(); await espera(20);
  const doc = w.document;
  assert.ok(doc.querySelectorAll(".inf-item").length > 0);
  assert.match(doc.querySelector(".inf-cont").textContent, /julgados/);
  doc.querySelector("#infT").value = "STJ"; doc.querySelector("#infT").dispatchEvent(new w.Event("change"));
  await espera(300);
  assert.ok([...doc.querySelectorAll(".inf-trib")].every(e => e.textContent === "STJ"));
  const busca = doc.querySelector("#infQ"); busca.value = "zzzxxxqqq"; busca.dispatchEvent(new w.Event("input"));
  await espera(900);
  assert.equal(doc.querySelectorAll(".inf-item").length, 0);
  assert.match(doc.querySelector(".inf-lista").textContent, /Nada com esses filtros/);
  w.getS().infF.q = ""; await w.renderInformativos(); await espera(20);
  const caixa = doc.querySelector("[data-inf-lido]");
  caixa.checked = true; caixa.dispatchEvent(new w.Event("change"));
  assert.equal(Object.keys(w.getS().ajustes.inf.lidos).length, 1);
  assert.ok(caixa.closest(".inf-item").classList.contains("lido"));
  // a marca guarda a hora; desmarcar tira a marca e guarda a hora da desmarcação
  const id = caixa.dataset.infLido, inf = w.getS().ajustes.inf;
  assert.ok(inf.lidos[id] > 1e12 && !inf.des[id]);
  caixa.checked = false; caixa.dispatchEvent(new w.Event("change"));
  assert.equal(Object.keys(inf.lidos).length, 0); assert.ok(inf.des[id] > 1e12);
  assert.ok(!caixa.closest(".inf-item").classList.contains("lido"));
  caixa.checked = true; caixa.dispatchEvent(new w.Event("change"));
  assert.ok(inf.lidos[id] && !(id in inf.des), "marcar de novo apaga a desmarcação");
});

test("sincronização: as marcas de lido dos dois aparelhos se somam e, no mesmo julgado, vale o gesto mais recente", () => {
  const w = ambiente(), junta = (a, b) => JSON.parse(JSON.stringify(w.infJunta(a, b)));
  // cada aparelho marcou um julgado: ficam os dois (antes ficava só o do aparelho com ajustes mais novos)
  assert.deepEqual(junta({ lidos: { "STF1125-0": 1 }, pos: 2 }, { lidos: { "STJ900-0": 1 }, pos: 2 }), { lidos: { "STF1125-0": 1, "STJ900-0": 1 }, des: {}, pos: 2 });
  // um lado só abriu a aba, ou nunca abriu: as marcas do outro continuam
  assert.deepEqual(junta({ lidos: { "STF1125-0": 1 }, pos: 2 }, { lidos: {}, pos: 2 }).lidos, { "STF1125-0": 1 });
  assert.deepEqual(junta(undefined, { lidos: { "STF1125-0": 1 }, pos: 2 }).lidos, { "STF1125-0": 1 });
  // o lado que ainda está na posição antiga é convertido antes de somar (STF1162-4 antigo é o STF1162-3 de hoje; o 3 antigo era falso)
  assert.deepEqual(junta({ lidos: { "STF1162-3": 5 }, pos: 2 }, { lidos: { "STF1162-4": 1, "STF1162-3": 1, "STJ880-15": 1 } }).lidos, { "STF1162-3": 5, "STJ880-0": 1 });
  assert.deepEqual(junta({ lidos: { "STF1162-4": 1 } }, { lidos: { "STF1162-4": 1 } }), { lidos: { "STF1162-3": 1 }, des: {}, pos: 2 });
  // desmarcar depois de marcar vence, nos dois sentidos; marcar depois de desmarcar também
  assert.deepEqual(junta({ lidos: {}, des: { "STJ900-0": 200 }, pos: 2 }, { lidos: { "STJ900-0": 100 }, pos: 2 }), { lidos: {}, des: { "STJ900-0": 200 }, pos: 2 });
  assert.deepEqual(junta({ lidos: { "STJ900-0": 100 }, pos: 2 }, { lidos: {}, des: { "STJ900-0": 200 }, pos: 2 }).lidos, {});
  assert.deepEqual(junta({ lidos: { "STJ900-0": 300 }, pos: 2 }, { lidos: {}, des: { "STJ900-0": 200 }, pos: 2 }), { lidos: { "STJ900-0": 300 }, des: {}, pos: 2 });
  // marca antiga (valor 1, sem hora) perde para qualquer desmarcação e ganha da falta de registro
  assert.deepEqual(junta({ lidos: { "STJ900-0": 1 }, pos: 2 }, { lidos: {}, des: { "STJ900-0": 200 }, pos: 2 }).lidos, {});
  // dado estranho vindo de fora não quebra
  assert.deepEqual(junta("x", { lidos: ["a"], des: 3, pos: 2 }), { lidos: {}, des: {}, pos: 2 });
});

test("sincronização no app: mesclar() soma as marcas de lido e mantém a desmarcação", () => {
  const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
  const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  try {
    run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [], leiseca: [] })};`);
    run(motor); run(app); run("S.mode = 'local'; ensureAj();");
    const mescla = (local, remoto) => JSON.parse(run(`JSON.stringify(mesclar({ ajustes: ${JSON.stringify(local)} }, { ajustes: ${JSON.stringify(remoto)} }).ajustes)`));
    // o celular (ajustes mais antigos) marcou dois julgados; o computador (mais novo) marcou outro e desmarcou um dos do celular
    const celular = { atualizadoEm: 10, inf: { lidos: { "STF1125-0": 100, "STJ900-0": 100 }, pos: 2 } };
    const computador = { atualizadoEm: 20, inf: { lidos: { "STF1200-1": 150 }, des: { "STJ900-0": 180 }, pos: 2 } };
    for (const [a, b] of [[celular, computador], [computador, celular]]) assert.deepEqual(mescla(a, b).inf, { lidos: { "STF1125-0": 100, "STF1200-1": 150 }, des: { "STJ900-0": 180 }, pos: 2 });
    // quem nunca abriu os Informativos não ganha o campo; quem abriu e não marcou não apaga as marcas do outro
    assert.equal("inf" in mescla({ atualizadoEm: 1 }, { atualizadoEm: 2 }), false);
    assert.deepEqual(mescla(celular, { atualizadoEm: 30, inf: { lidos: {} } }).inf.lidos, { "STF1125-0": 100, "STJ900-0": 100 });
    // depois da mesclagem, a tela lê as marcas sem converter de novo
    run(`S.ajustes = { ...DEFAULTS, ...mesclar({ ajustes: ${JSON.stringify({ atualizadoEm: 1, inf: { lidos: { "STF1162-4": 1 } } })} }, { ajustes: { atualizadoEm: 2 } }).ajustes }`);
    assert.deepEqual(JSON.parse(run("JSON.stringify(infLidos())")), { "STF1162-3": 1 });
    assert.deepEqual(JSON.parse(run("JSON.stringify(infLidos())")), { "STF1162-3": 1 });
  } finally { dom.window.close(); }
});

test("aba Informativos: a marca de lido acompanha o julgado que mudou de posição na recoleta, uma vez só", async () => {
  const mapa = JSON.parse(aba.match(/^const INF_REPOS = (\{.*\});$/m)[1]);
  assert.ok(Object.keys(mapa).length > 90);
  const edicoes = {};
  for (const i of JSON.parse(ler("arquivos/informativos/indice.json"))) if (i.ano >= "2024") for (const e of JSON.parse(ler("arquivos/informativos/" + i.arquivo))) edicoes[i.tribunal + e.info] = e.itens.length;
  for (const [de, para] of Object.entries(mapa)) {
    assert.match(de, /^ST[FJ]\d+-\d+$/); if (para === 0) continue;
    const [ed, pos] = para.split("-");
    assert.equal(ed, de.split("-")[0], "a marca não muda de edição"); assert.ok(+pos < edicoes[ed], `${de} -> ${para}: posição que não existe`);
  }
  const destinos = Object.values(mapa).filter(Boolean);
  assert.equal(new Set(destinos).size, destinos.length, "dois itens antigos não caem no mesmo julgado");
  assert.equal(mapa["STF1162-3"], 0); assert.equal(mapa["STF1162-4"], "STF1162-3"); assert.equal(mapa["STJ880-15"], "STJ880-0");
  // no app: STF1162-3 era um item falso (sai), STF1162-4 era o julgado que hoje está na posição 3, STF1125-0 não mudou
  const w = ambiente();
  w.getS().ajustes.inf = { lidos: { "STF1162-3": 1, "STF1162-4": 1, "STJ880-15": 1, "STF1125-0": 1, "STF950-2": 1 } };
  await w.renderInformativos(); await espera(20);
  assert.deepEqual(Object.keys(w.getS().ajustes.inf.lidos).sort(), ["STF1125-0", "STF1162-3", "STF950-2", "STJ880-0"]);
  assert.equal(w.getS().ajustes.inf.pos, 2);
  // já convertido: uma marca nova em posição que consta do mapa não é mexida de novo
  w.getS().ajustes.inf.lidos["STF1162-4"] = 1;
  await w.renderInformativos(); await espera(20);
  assert.ok(w.getS().ajustes.inf.lidos["STF1162-4"] && w.getS().ajustes.inf.lidos["STF1162-3"]);
});

test("aba Informativos: áreas do ramo viram nomes legíveis", () => {
  const w = ambiente();
  assert.deepEqual(Array.from(w.infAreas("DIREITO PENAL, DIREITO PROCESSUAL PENAL")), ["Direito Penal", "Direito Processual Penal"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO ADMINISTRATIVO – MILITAR; CONCURSO PÚBLICO")), ["Direito Administrativo"]);
  assert.deepEqual(Array.from(w.infAreas("")), []);
  // o STF também separa o ramo do tema com — ou -: sem isso o filtro "Matéria" ganhava opções de 250 caracteres e alargava a tela no celular
  assert.deepEqual(Array.from(w.infAreas("DIREITO CONSTITUCIONAL — RECURSOS DESTINADOS À SAÚDE; ORÇAMENTO PÚBLICO; PROCESSO LEGISLATIVO")), ["Direito Constitucional"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO TRIBUTÁRIO - CONTRIBUIÇÕES SOCIAIS; PIS; COFINS")), ["Direito Tributário"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO EMPRESARIAL, RECUPERAÇÃO JUDICIAL")), ["Direito Empresarial", "Recuperação Judicial"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO DA PESSOA COM DEFICIÊNCIA")), ["Direito da Pessoa com Deficiência"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO TRIBUTÃRIO")), ["Direito Tributário"]);
});

test("aba Informativos: nenhuma matéria do filtro passa de 60 caracteres nos dados publicados", () => {
  const w = ambiente(), dir = new URL("../arquivos/informativos/", import.meta.url);
  const areas = new Set();
  for (const f of readdirSync(dir).filter(f => /^st[fj]-\d{4}\.json$/.test(f)))
    for (const ed of JSON.parse(readFileSync(new URL(f, dir), "utf8"))) for (const it of ed.itens) for (const a of w.infAreas(it.ramo)) areas.add(a);
  const longas = [...areas].filter(a => a.length > 60);
  assert.deepEqual(longas, []);
  assert.ok(areas.size > 10 && areas.size < 80, `${areas.size} matérias`);
});

test("aba Informativos no celular: filtros em grade, sem caixa mais larga que a tela", () => {
  const css = ler("index.html");
  assert.match(css, /\.inf-filtros select \{ min-width: 0; max-width: 100%;/);
  assert.match(css, /@media \(max-width: 560px\) \{\n  \.inf-hero[\s\S]*?\.inf-filtros \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test("aba Informativos publicada: menu, estilo, rota e atalho em Hoje, uma vez cada", () => {
  const html = ler("index.html"), app = ler("app-src.txt");
  assert.equal(html.split('id="tab-informativos"').length - 1, 1);
  assert.equal(html.split("/* ---- aba Informativos (STF e STJ) ---- */").length - 1, 1);
  assert.equal(app.split("// ===================== aba Informativos: STF e STJ").length - 1, 1);
  assert.equal(app.split("informativos: typeof renderInformativos").length - 1, 1);
  assert.equal(app.split('tab: "informativos"').length - 1, 1);
});
