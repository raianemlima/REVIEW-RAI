// Lei seca "3 em 1": camadas (grifos, questões, jurisprudência, doutrina), julgados que citam o artigo (índice público em
// arquivos/citacoes), conceitos de doutrina ligados pela base legal e a ordem de leitura das leis pelo edital padrão (DPE/RN).
// Também o atalho do Hoje para salvar a data prevista da prova do edital.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const catalogos = ["cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-pesos.js"].map(f => ler("arquivos/" + f));

const cf = { id: "cf-dls", nome: "Constituição Federal · com grifos", curto: "CF", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "Direitos", itens: [
  { h: "TÍTULO II · Dos Direitos" },
  { a: "5", n: 7, g: [["Art. 5º Todos são iguais perante a lei. ", ""], ["LXXIV - assistência jurídica integral e gratuita", "A"], [" aos que comprovarem insuficiência de recursos.", ""]] },
  { q: "Assertiva fictícia sobre o art. 5º.", b: "CESPE 2015 - Defensor (DPE-RN)", g: "Certo", c: "Comentário fictício." },
  { a: "134", n: 3, x: "Art. 134. A Defensoria Pública é instituição permanente." },
  { a: "200", x: "Art. 200. Texto fictício sem questão, sem julgado e sem doutrina." },
] }] };
const cpc = { id: "cpc-dls", nome: "CPC", curto: "CPC", disc: "dpc", fonte: "Fixture", completa: true, grupos: [{ nome: "Partes", itens: [{ a: "72", x: "Art. 72. O juiz nomeará curador especial." }] }] };
const lc80 = { id: "lc80", nome: "LC 80/1994", curto: "LC 80", disc: "dc", fonte: "Fixture", completa: false, grupos: [{ nome: "Geral", itens: [{ a: "1", x: "Art. 1º A Defensoria Pública é instituição permanente." }] }] };
const doutrina = { obras: [{ id: "ob1", autor: "Autoria fictícia", titulo: "Manual" }], conceitos: [
  { id: "cn1", obra: "ob1", area: "Constitucional", titulo: "Assistência jurídica integral", texto: "Conceito fictício.", base: ["art. 5º, LXXIV, da CF", "art. 134 da CF"] },
  { id: "cn2", obra: "ob1", area: "Processo Civil", titulo: "Curadoria especial", texto: "Conceito fictício 2.", base: ["art. 72 do CPC"] },
  { id: "cn3", obra: "ob1", area: "Constitucional", titulo: "Sem base", texto: "Conceito sem base legal." },
] };
const citacoesCF = { "5": [
  { s: "inf", h: "STF · Info 1200 · 10/03/2026", x: "Tese fictícia do STF sobre o art. 5º, LXXIV, da CF.", p: "RE 1.234.567-RN", a: "stf-2026.json", i: 1200 },
  { s: "tes", h: "STJ · Jurisprudência em Teses · ed. 10 (Defensoria)", x: "Tese fictícia do STJ sobre assistência jurídica.", a: "ramo-direito-constitucional.json", i: 10, n: 1 },
], "134": [{ s: "inf", h: "STJ · Info 1190 · 01/01/2026", x: "1) Tese fictícia sobre a autonomia da Defensoria Pública estadual.", p: "Processo em segredo de justiça", a: "stj-2026.json", i: 1190 }] };

function abrir({ comCatalogo = true, fetchCitacoes = true, aba = "leiseca", ajustes = "" } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {};
  const pedidos = [];
  dom.window.fetch = url => {
    pedidos.push(String(url));
    if (!fetchCitacoes) throw Error("Rede bloqueada");
    const m = /arquivos\/citacoes\/([a-z0-9]+)\.json$/.exec(String(url));
    if (m) return Promise.resolve({ ok: m[1] === "cf", json: async () => (m[1] === "cf" ? citacoesCF : {}) });
    return Promise.reject(Error("Rede bloqueada"));
  };
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }, { id: "dpc", nome: "Direito Processual Civil", curto: "Proc. Civil", peso: 1 }], cartoes: [], leiseca: [cf, cpc, lc80], doutrina })};`);
  run(motor); run(app);
  if (comCatalogo) catalogos.forEach(run);
  run(`S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ${ajustes} ensureAj();`);
  run(`S.lsDip = "cf-dls"; S.lsGrp = 0; S.lsQ = ""; go(${JSON.stringify(aba)})`);
  return { d: dom.window.document, w: dom.window, run, pedidos, tick: () => new Promise(r => setTimeout(r, 5)), close: () => dom.window.close() };
}

test("cada artigo mostra a jurisprudência que o cita (baixada uma vez por lei) e a doutrina cuja base legal é o artigo", async () => {
  const a = abrir();
  try {
    await a.tick(); await a.tick();
    assert.equal(a.pedidos.filter(u => /citacoes\/cf\.json$/.test(u)).length, 1, "o índice da CF é pedido uma vez");
    const art5 = a.d.querySelector("#ls-5"), art134 = a.d.querySelector("#ls-134"), art200 = a.d.querySelector("#ls-200");
    assert.equal(art5.querySelector(".badge.ls-cit-n").textContent.trim(), "⚖️ 2");
    assert.match(art5.querySelector(".ls-cit > summary").textContent, /Jurisprudência que cita o Art\. 5º? \(2\)|Jurisprudência que cita o art\. 5 \(2\)/);
    const itens = [...art5.querySelectorAll(".ls-cit .ls-jx")];
    assert.equal(itens.length, 2);
    assert.match(itens[0].textContent, /STF · Info 1200/); assert.match(itens[0].textContent, /RE 1\.234\.567-RN/);
    assert.equal(itens[0].querySelector("[data-ls-ir]").dataset.lsIr, "inf"); assert.equal(itens[1].querySelector("[data-ls-ir]").dataset.lsIr, "tes");
    assert.match(art5.querySelector(".ls-dout > summary").textContent, /Doutrina ligada ao .*\(1\)/);
    assert.match(art5.querySelector(".ls-dout").textContent, /Assistência jurídica integral/); assert.match(art5.querySelector(".ls-dout").textContent, /Autoria fictícia/);
    assert.equal(art134.querySelectorAll(".ls-cit .ls-jx").length, 1); assert.equal(art134.querySelectorAll(".ls-dout .ls-jx").length, 1);
    assert.equal(art200.querySelector(".ls-cit"), null); assert.equal(art200.querySelector(".ls-dout"), null); assert.equal(art200.querySelector(".ls-cit-n"), null);
    assert.doesNotMatch(a.d.querySelector("#main").textContent, /undefined/);
    // "com jurisprudência" filtra os artigos citados
    const f = a.d.querySelector("#lsJur"); assert.ok(f, "o filtro só aparece quando há índice da lei");
    f.checked = true; f.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    assert.deepEqual([...a.d.querySelectorAll("#lsList .ls-a")].map(x => x.id), ["ls-5", "ls-134"]);
    // o conceito sem base legal e o CPC (outra lei) não entram no art. 5º
    assert.doesNotMatch(art5.querySelector(".ls-dout").textContent, /Curadoria especial|Sem base/);
  } finally { a.close(); }
});

test("os botões dos julgados e da doutrina abrem Informativos, Teses e Doutrina com a busca preenchida", async () => {
  const a = abrir();
  try {
    await a.tick(); await a.tick();
    const art5 = a.d.querySelector("#ls-5");
    art5.querySelector('[data-ls-ir="inf"]').click();
    assert.equal(a.run("S.tab"), "informativos"); assert.equal(a.run("S.infF.q"), "RE 1.234.567-RN"); assert.equal(a.run("S.infF.trib"), "STF");
    await a.tick();   // a tela de Informativos termina de desenhar (sem rede, mostra o aviso) antes de voltar
    a.run('go("leiseca")'); await a.tick();
    a.d.querySelector('#ls-5 [data-ls-ir="tes"]').click();
    assert.equal(a.run("S.tab"), "tesesstj"); assert.match(a.run("S.tesF.q"), /^Tese fictícia do STJ sobre assistência jurídica/);
    await a.tick(); a.run('go("leiseca")'); await a.tick();
    // processo em segredo de justiça não serve de busca: vão o tribunal e as primeiras palavras da tese
    a.d.querySelector('#ls-134 [data-ls-ir="inf"]').click();
    assert.equal(a.run("S.infF.trib"), "STJ"); assert.equal(a.run("S.infF.q"), "Tese fictícia sobre a autonomia da Defensoria");
    await a.tick(); a.run('go("leiseca")'); await a.tick();
    a.d.querySelector("#ls-134 [data-ls-dout]").click();
    assert.equal(a.run("S.tab"), "doutrina"); assert.equal(a.run("S.dtQ"), "Assistência jurídica integral");
  } finally { a.close(); }
});

test("camadas: ligar e desligar grifos, questões, jurisprudência e doutrina sem redesenhar, e a escolha fica nos ajustes", async () => {
  const a = abrir();
  try {
    await a.tick(); await a.tick();
    const botoes = [...a.d.querySelectorAll(".ls-camadas [data-camada]")];
    assert.deepEqual(botoes.map(b => b.dataset.camada), ["g", "q", "j", "d"]);
    assert.ok(botoes.every(b => b.getAttribute("aria-pressed") === "true"));
    const lista = a.d.querySelector("#lsList");
    assert.equal(lista.className.trim(), "ls-list");
    botoes[2].click(); botoes[0].click();
    assert.equal(botoes[2].getAttribute("aria-pressed"), "false");
    assert.ok(lista.classList.contains("sem-j") && lista.classList.contains("sem-g") && !lista.classList.contains("sem-q"));
    assert.deepEqual(a.run("JSON.stringify(S.ajustes.lsCamadas)"), JSON.stringify({ g: false, q: true, j: false, d: true }));
    assert.ok(a.d.querySelector("#ls-5 .ls-cit"), "o conteúdo continua no DOM: a camada é só CSS");
    // o CSS esconde as camadas desligadas
    const css = html.slice(html.indexOf(".ls-list.sem-g"), html.indexOf(".ls-cit, .ls-dout"));
    assert.match(css, /\.ls-list\.sem-j \.ls-j, \.ls-list\.sem-j \.ls-cit/); assert.match(css, /\.ls-list\.sem-d \.ls-dout \{ display: none; \}/);
    // redesenhar mantém a escolha
    a.run("renderLeiSeca()");
    assert.ok(a.d.querySelector("#lsList").classList.contains("sem-j"));
    assert.equal(a.d.querySelector('.ls-camadas [data-camada="j"]').getAttribute("aria-pressed"), "false");
  } finally { a.close(); }
});

test("ordem de leitura para a DPE/RN: leis citadas no edital, das que atravessam mais grupos para as demais; some sem catálogo", async () => {
  const a = abrir();
  try {
    const ordem = a.d.querySelector(".ls-ordem");
    assert.ok(ordem, "há ordem de leitura porque o edital padrão (rn-2026) está no catálogo");
    assert.match(ordem.querySelector("summary").textContent, /Ordem de leitura para DPE RN 2026 \(\d+ leis do edital\)/);
    const itens = [...ordem.querySelectorAll(".ls-ordem-lista li")];
    assert.equal(itens.length, 3, "as três leis do baralho aparecem no edital: CF, CPC e LC 80");
    assert.equal(itens[0].querySelector("button").textContent, "CF", "a CF atravessa mais grupos");
    assert.match(itens[0].textContent, /Grupo I/); assert.match(itens[0].textContent, /assuntos/);
    assert.ok(itens.some(li => li.textContent.includes("LC 80")));
    assert.equal(ordem.querySelector(".btn.primary").textContent, "CF", "a lei aberta fica destacada");
    itens.find(li => li.textContent.includes("LC 80")).querySelector("button").click();
    assert.equal(a.run("S.lsDip"), "lc80");
    assert.equal(a.d.querySelector(".ls-ordem .btn.primary").textContent, "LC 80");
    assert.equal(a.d.querySelector(".ls-ordem").open, true, "a lista continua aberta depois de trocar a lei");
  } finally { a.close(); }
  const b = abrir({ comCatalogo: false, fetchCitacoes: false });
  try {
    assert.equal(b.d.querySelector(".ls-ordem"), null);
    assert.equal(b.d.querySelector("#lsJur"), null);
    assert.ok(b.d.querySelector("#ls-5"), "sem rede e sem catálogo o leitor funciona como antes");
    assert.ok(b.d.querySelector("#ls-5 .ls-dout"), "a doutrina vem do baralho, não da rede");
  } finally { b.close(); }
});

test("Hoje oferece a data prevista da prova do edital padrão (DPE/RN: 04/04/2027) e a salva com um toque", async () => {
  const a = abrir({ aba: "hoje" });
  try {
    const btn = a.d.querySelector("#fprev");
    assert.ok(btn, "botão da data prevista"); assert.equal(btn.dataset.d, "2027-04-04"); assert.match(btn.textContent, /Prova DPE RN 2026: 04\/04\/2027/);
    btn.click();
    assert.equal(a.run("S.ajustes.prova"), "2027-04-04");
    assert.equal(a.d.querySelector("#fprev"), null, "com a data salva, o Hoje mostra as fases");
    assert.ok(a.d.querySelector(".fases"));
  } finally { a.close(); }
  const b = abrir({ aba: "hoje", comCatalogo: false });
  try { assert.equal(b.d.querySelector("#fprev"), null, "sem catálogo não há data a oferecer"); assert.ok(b.d.querySelector("#fdate")); } finally { b.close(); }
});
