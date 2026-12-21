// Atalho pessoal para o DOD Leis no leitor de Lei seca: escondido por padrão, ligado com #dod-on,
// abre a lei certa no DOD e copia "Art. N" para o campo "Ir para item".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));

const lei = (id, nome, curto) => ({ id, nome, curto, disc: "dc", fonte: "Fixture", completa: true,
  grupos: [{ nome: "Parte", itens: [{ a: "300", x: "Art. 300. Texto fictício." }, { a: "301", x: "Art. 301. Outro texto." }] }] });
const LEIS = [
  lei("cpc-dls", "Código de Processo Civil · com grifos", "CPC"),
  lei("l9099", "Lei nº 9.099/1995 · Juizados Especiais Cíveis e Criminais", "Lei 9.099"),
  lei("l13146", "Lei nº 13.146/2015 · Estatuto da Pessoa com Deficiência", "PcD"),
];

function leitor(hash, dip) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/" + hash, runScripts: "outside-only", pretendToBeVisual: true });
  const abertos = [], copiados = [];
  dom.window.scrollTo = () => {}; dom.window.fetch = () => { throw Error("Rede bloqueada"); };
  dom.window.open = (u) => { abertos.push(u); return null; };
  Object.defineProperty(dom.window.navigator, "clipboard", { value: { writeText: async t => { copiados.push(t); } }, configurable: true });
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [], leiseca: LEIS })};`);
  run(motor); run(app);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  run(`S.lsDip = ${JSON.stringify(dip)}; S.lsGrp = 0; S.lsQ = ""; go("leiseca")`);
  return { doc: dom.window.document, run, abertos, copiados, close: () => dom.window.close() };
}

test("sem #dod-on o leitor não mostra nada do DOD (assinantes não veem)", () => {
  const l = leitor("", "cpc-dls");
  try { assert.equal(l.doc.querySelectorAll("[data-dod], #lsDod").length, 0); assert.doesNotMatch(l.doc.querySelector("#main").textContent, /DOD/); }
  finally { l.close(); }
});

test("com #dod-on: botão por artigo abre o CPC no DOD e copia 'Art. 300'", async () => {
  const l = leitor("#dod-on", "cpc-dls");
  try {
    assert.equal(l.run("S.ajustes.dod"), true, "fica salvo nos ajustes (sincroniza pela conta)");
    const bts = l.doc.querySelectorAll("[data-dod]");
    assert.equal(bts.length, 2);
    bts[0].click(); await new Promise(r => setTimeout(r, 0));
    assert.deepEqual(l.abertos, ["https://dodleis.iadod.com.br/leis/9"]);
    assert.deepEqual(l.copiados, ["Art. 300"]);
  } finally { l.close(); }
});

test("mapeia a lei pública pelo número e esconde o botão quando o DOD não tem a lei", () => {
  const l = leitor("#dod-on", "l9099");
  try {
    assert.equal(l.run("dodLeiId(LS_DIPS()[1])"), 5, "Lei 9.099 = /leis/5");
    assert.equal(l.run("dodLeiId(LS_DIPS()[2])"), null, "Estatuto da PcD não está no DOD");
    l.run('S.lsDip = "l13146"; renderLeiSeca()');
    assert.equal(l.doc.querySelectorAll("[data-dod], #lsDod").length, 0);
  } finally { l.close(); }
});

test("mapa: códigos e leis comuns caem no id certo do DOD", () => {
  const l = leitor("", "cpc-dls");
  try {
    const id = (i, n, c) => l.run(`dodLeiId(${JSON.stringify({ id: i, nome: n, curto: c })})`);
    assert.equal(id("cpp-dls", "Código de Processo Penal", "CPP"), 11);
    assert.equal(id("cp-dls", "Código Penal", "CP"), 10);
    assert.equal(id("cc-dls", "Código Civil", "CC"), 67);
    assert.equal(id("cf-dls", "Constituição Federal", "CF"), 1);
    assert.equal(id("lep-dls", "Lei de Execução Penal", "LEP"), 86);
    assert.equal(id("lindb", "Decreto-Lei nº 4.657/1942 · LINDB", "LINDB"), 78);
    assert.equal(id("l7347", "Lei nº 7.347/1985 · Ação civil pública", "Lei 7.347"), 3);
    assert.equal(id("cdc-dls", "Código de Defesa do Consumidor", "CDC"), null);
    assert.equal(id("eca-dls", "Estatuto da Criança e do Adolescente", "ECA"), null);
  } finally { l.close(); }
});

// A aba precisa abrir dentro do próprio toque. Com "await" antes do window.open, o Safari (iPhone) barra a aba como pop-up.
test("o botão abre a aba na hora, sem esperar a cópia, e avisa quando o navegador não deixa copiar", async () => {
  const l = leitor("#dod-on", "cpc-dls");
  try {
    const janela = l.doc.defaultView, avisos = () => [...l.doc.querySelectorAll(".toast")].map(t => t.textContent);
    // cópia que nunca termina: a aba abre mesmo assim, de forma síncrona
    Object.defineProperty(janela.navigator, "clipboard", { value: { writeText: t => { l.copiados.push(t); return new Promise(() => {}); } }, configurable: true });
    l.doc.querySelectorAll("[data-dod]")[0].click();
    assert.deepEqual(l.abertos, ["https://dodleis.iadod.com.br/leis/9"], "window.open no mesmo instante do clique");
    assert.deepEqual(l.copiados, ["Art. 300"], "a cópia começa antes de abrir a aba, com a tela ainda em foco");
    // cópia recusada pelo navegador: a aba abre e o aviso manda digitar
    Object.defineProperty(janela.navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("negado")) }, configurable: true });
    l.doc.querySelectorAll("[data-dod]")[1].click(); await new Promise(r => setTimeout(r, 5));
    assert.equal(l.abertos.length, 2);
    assert.ok(avisos().some(t => /Digite "Art\. 301" em "Ir para item": não foi possível copiar/.test(t)), avisos().join(" | "));
    // navegador sem área de transferência: mesma coisa, sem erro
    Object.defineProperty(janela.navigator, "clipboard", { value: undefined, configurable: true });
    l.doc.querySelectorAll("[data-dod]")[0].click(); await new Promise(r => setTimeout(r, 5));
    assert.equal(l.abertos.length, 3);
    // botão do topo: abre a lei, sem copiar nada
    l.doc.querySelector("#lsDod").click();
    assert.equal(l.abertos.length, 4); assert.ok(avisos().includes("Lei aberta no DOD Leis."));
    assert.doesNotMatch(app.slice(app.indexOf("function dodAbrir"), app.indexOf("function renderLeiSeca")), /await/, "nenhum await antes de abrir a aba");
  } finally { l.close(); }
});

test("no celular, a caixa 'lido' e o atalho não quebram de linha; no computador, o cabeçalho fica em uma linha", () => {
  assert.match(html, /\.ls-top \.ls-lido, \.ls-top \.ls-dod \{ flex: 0 0 auto; white-space: nowrap; \}/);
  assert.match(html, /\.ls-top > span:first-child \{ min-width: 0; \}/);
  const css = ler("arquivos/interface.css"), bloco = css.slice(css.indexOf("Cabeçalho em uma linha no computador"));
  assert.ok(bloco.length > 200, "bloco do cabeçalho em interface.css");
  assert.match(bloco, /@media \(min-width: 901px\) \{[\s\S]*header\.top \.brand \{ flex-wrap: nowrap; \}[\s\S]*\.rd-page \{ flex: 1 1 auto; min-width: 0; \}[\s\S]*text-overflow: ellipsis/);
  assert.doesNotMatch(bloco, /#[0-9a-fA-F]{3,8}\b/, "sem cor fixa");
});
