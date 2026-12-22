// Biblioteca por matéria: a tela abre nas matérias, entra nos temas e só então mostra os cartões. Atalhos e filtros ficam em
// grade, o atalho da DPESP saiu, e a lista de cartões ganhou tipo, tema e situação em cada caixa, com "Mostrar mais".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));

const cartao = (id, disc, tema, extra = {}) => ({ id, disc, tema, tipo: "conceito", frente: `Pergunta ${id} sobre ${tema}`, verso: `Resposta ${id}`, origem: "Fixture", inc: 1, peso: 3, ...extra });
const cartoes = [
  ...Array.from({ length: 70 }, (_, i) => cartao("c" + i, "dc", i < 40 ? "Direitos fundamentais" : "Organização do Estado")),
  cartao("p1", "dp", "Teoria do crime", { tipo: "pegadinha" }), cartao("p2", "dp", "Teoria do crime"), cartao("p3", "dp", "Penas"),
];
function abrir() {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }, { id: "dp", nome: "Direito Penal", curto: "Penal", peso: 1 }, { id: "vz", nome: "Sem cartões", curto: "Vazia", peso: 1 }], cartoes, glossario: [{ t: "Termo", d: "Definição" }], quadros: [] })};`);
  run(motor); run(app);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  // 10 cartões de Constitucional já estudados: 4 vencem hoje, 2 maduros; 1 de Penal suspenso
  run(`(() => { const t = today(); for (let i = 0; i < 10; i++) S.cards["c" + i] = { s: i < 2 ? 30 : 3, d: 5, due: i < 4 ? t : t + 9, reps: 2, lapses: 0, last: t - 1 }; S.cards.p3 = { s: 3, d: 5, due: t, reps: 1, lapses: 0, last: t - 1, x: 1 }; })();`);
  run('go("biblioteca")');
  const d = dom.window.document;
  return { d, w: dom.window, run, json: s => JSON.parse(run(`JSON.stringify(${s})`)), muda: (sel, v) => { const e = d.querySelector(sel); e.value = v; e.dispatchEvent(new dom.window.Event("change", { bubbles: true })); }, close: () => dom.window.close() };
}

test("a Biblioteca abre nas matérias: sem lista de cartões, com atalhos e filtros em grade e sem o atalho da DPESP", () => {
  const a = abrir();
  try {
    assert.equal(a.d.querySelector("#main h2").textContent, "Biblioteca");
    assert.match(a.d.querySelector("#main .sub").textContent, /^73 cartões em 3 disciplinas, versão f\. Escolha a matéria ou busque direto\.$/);
    assert.equal(a.d.querySelector("ul.lib"), null, "os cartões só aparecem depois de escolher ou buscar");
    assert.equal(a.d.querySelector(".lib-trilha"), null);
    // atalhos: os de sempre, menos a DPESP
    assert.deepEqual([...a.d.querySelectorAll(".lib-atalhos .btn")].map(b => b.id), ["glBtn", "quBtn", "meBtn"]);
    assert.equal(a.d.querySelector("#dhLink"), null); assert.doesNotMatch(a.d.querySelector("#main").textContent, /DPESP/);
    // filtros: a busca e os quatro seletores dentro da mesma grade; tema espera a disciplina
    assert.deepEqual([...a.d.querySelectorAll(".lib-filtros > *")].map(e => e.id), ["lq", "ld", "lt", "lp", "ls"]);
    assert.equal(a.d.querySelector("#lt").disabled, true);
    for (const e of a.d.querySelectorAll(".lib-filtros > *")) assert.ok(e.getAttribute("aria-label"), `${e.id} tem rótulo`);
    // matérias: só as que têm cartão, com contagem, temas, estudado e devidos hoje
    const mats = [...a.d.querySelectorAll(".lib-mat")];
    assert.deepEqual(mats.map(m => m.dataset.libDisc), ["dc", "dp"]);
    assert.equal(mats[0].querySelector("b").textContent, "Direito Constitucional");
    assert.equal(mats[0].querySelector("small").textContent, "70 cartões · 2 temas");
    assert.equal(mats[0].querySelector(".lib-bar").getAttribute("aria-valuenow"), "14");
    assert.equal(mats[0].querySelector(".lib-mat-p").textContent, "14% estudado · 4 para hoje");
    assert.equal(mats[1].querySelector(".lib-mat-p").textContent, "0% estudado", "cartão suspenso não conta como estudado nem como devido");
    assert.doesNotMatch(a.d.querySelector("#main").textContent, /undefined|NaN/);
  } finally { a.close(); }
});

test("matéria → temas → cartões, com trilha para voltar", () => {
  const a = abrir();
  try {
    a.d.querySelector('.lib-mat[data-lib-disc="dc"]').click();
    assert.equal(a.d.querySelector("#main h2").textContent, "Direito Constitucional");
    assert.equal(a.d.querySelector(".lib-trilha").textContent, "Biblioteca›Direito Constitucional");
    assert.equal(a.d.querySelector(".lib-atalhos"), null); assert.equal(a.d.querySelector("ul.lib"), null);
    const temas = [...a.d.querySelectorAll(".lib-temas button")];
    assert.deepEqual(temas.map(b => b.querySelector("b").textContent), ["Direitos fundamentais", "Organização do Estado"]);
    assert.equal(temas[0].querySelector("small").textContent, "40 cartões · 4 para hoje"); assert.equal(temas[0].querySelector(".lib-tema-p").textContent, "25%");
    assert.equal(temas[1].querySelector("small").textContent, "30 cartões");
    assert.equal(a.d.querySelector("#lt").disabled, false); assert.equal(a.d.querySelector("#ld").value, "dc");
    assert.match(a.d.querySelector("#lq").placeholder, /^Buscar em Constitucional:/);
    temas[1].click();
    assert.equal(a.json("S.libTema"), "Organização do Estado");
    assert.equal(a.d.querySelector("#main h2").textContent, "Organização do Estado");
    assert.equal(a.d.querySelector(".lib-trilha").textContent, "Biblioteca›Direito Constitucional›Organização do Estado");
    assert.ok(a.d.querySelector("#libEnc"), "estudar o tema em sequência continua disponível");
    assert.equal(a.d.querySelectorAll("ul.lib.lib-c > li").length, 30);
    assert.equal(a.d.querySelector("#main .count").textContent.trim(), "30 cartões");
    // dentro do tema a caixa não repete o tema; mostra o tipo e a situação
    const li = a.d.querySelector("ul.lib.lib-c > li");
    assert.equal(li.querySelector(".lib-c-m").textContent, "Conceito"); assert.equal(li.querySelector(".lib-st").textContent, "novo"); assert.ok(li.querySelector(".lib-st.st-novo"));
    assert.ok(li.querySelector("details[data-id] .body .answer"), "o verso continua dentro do cartão");
    // voltar pela trilha
    a.d.querySelector('.lib-trilha [data-lib-ir="disc"]').click();
    assert.equal(a.json("S.libTema"), ""); assert.equal(a.d.querySelectorAll(".lib-temas button").length, 2);
    a.d.querySelector('.lib-trilha [data-lib-ir=""]').click();
    assert.equal(a.json("S.libDisc"), ""); assert.equal(a.d.querySelectorAll(".lib-mat").length, 2);
  } finally { a.close(); }
});

test("busca e filtros abrem a lista em qualquer ponto, com tema em cada caixa e Mostrar mais", async () => {
  const a = abrir();
  try {
    const campo = a.d.querySelector("#lq"); campo.value = "pergunta"; campo.dispatchEvent(new a.w.Event("input", { bubbles: true }));
    await new Promise(r => setTimeout(r, 260));
    assert.equal(a.d.querySelector(".lib-trilha").textContent, "Biblioteca›Resultado");
    assert.equal(a.d.querySelector("#main .count").textContent.trim(), "73 cartões · mostrando 60");
    assert.equal(a.d.querySelectorAll("ul.lib.lib-c > li").length, 60);
    assert.equal(a.d.querySelector("ul.lib.lib-c .lib-c-m").textContent, "ConceitoConstitucional · Direitos fundamentais");
    assert.equal(a.d.querySelector("#libMais").textContent, "Mostrar mais 13");
    a.d.querySelector("#libMais").click();
    assert.equal(a.d.querySelectorAll("ul.lib.lib-c > li").length, 73); assert.equal(a.d.querySelector("#libMais"), null);
    // situação: maduro, aprendendo, suspenso
    a.muda("#ls", "maduro"); assert.deepEqual([...a.d.querySelectorAll("ul.lib.lib-c > li > details")].map(x => x.dataset.id), ["c0", "c1"]);
    assert.ok(a.d.querySelector(".lib-st.st-maduro")); assert.match(a.d.querySelector("ul.lib.lib-c .st small").textContent, /^volta hoje$/);
    a.muda("#ls", "suspenso"); assert.deepEqual([...a.d.querySelectorAll("ul.lib.lib-c > li > details")].map(x => x.dataset.id), ["p3"]);
    assert.equal(a.d.querySelector("ul.lib.lib-c .st small"), null, "suspenso não tem data de volta");
    a.muda("#ls", ""); a.muda("#lp", "pegadinha");
    assert.deepEqual([...a.d.querySelectorAll("ul.lib.lib-c > li > details")].map(x => x.dataset.id), ["p1"]);
    // nada encontrado: aviso em vez de lista vazia
    a.run('S.libQuery = "zzzz"; renderLib()');
    assert.equal(a.d.querySelector("ul.lib"), null); assert.match(a.d.querySelector(".lib-vazio").textContent, /Nenhum cartão com esses filtros/);
    // a trilha limpa busca e filtros
    a.d.querySelector('.lib-trilha [data-lib-ir=""]').click();
    assert.deepEqual(a.json("[S.libQuery, S.libTipo, S.libStatus, S.libDisc]"), ["", "", "", ""]); assert.equal(a.d.querySelectorAll(".lib-mat").length, 2);
  } finally { a.close(); }
});

test("quem chega de fora com matéria e tema cai direto nos cartões; o seletor de disciplina entra na matéria", () => {
  const a = abrir();
  try {
    a.run('S.libDisc = "dp"; S.libTema = "Teoria do crime"; go("biblioteca")');
    assert.equal(a.d.querySelector("#main h2").textContent, "Teoria do crime"); assert.equal(a.d.querySelectorAll("ul.lib.lib-c > li").length, 2);
    a.muda("#ld", "dc");
    assert.equal(a.json("S.libTema"), ""); assert.equal(a.d.querySelectorAll(".lib-temas button").length, 2);
    a.muda("#lt", "Direitos fundamentais");
    assert.equal(a.d.querySelectorAll("ul.lib.lib-c > li").length, 40);
    // "ver todos os cartões da matéria"
    a.muda("#lt", ""); a.d.querySelector("#libTudo").click();
    assert.equal(a.d.querySelector(".lib-trilha").textContent, "Biblioteca›Direito Constitucional›Todos os cartões");
    assert.equal(a.d.querySelector("#main .count").textContent.trim(), "70 cartões · mostrando 60");
    // disciplina que não existe mais no baralho volta para as matérias
    a.run('S.libDisc = "xx"; S.libTema = ""; S.libTudo = false; renderLib()');
    assert.equal(a.json("S.libDisc"), ""); assert.equal(a.d.querySelectorAll(".lib-mat").length, 2);
    // suspender dentro da lista mantém a tela
    a.run('S.libDisc = "dp"; S.libTema = "Penas"; renderLib()');
    a.d.querySelector('[data-susp="p3"]').click();
    assert.equal(a.d.querySelector("#main h2").textContent, "Penas"); assert.equal(a.d.querySelector('[data-susp="p3"]').textContent, "Suspender");
  } finally { a.close(); }
});

test("os estilos da Biblioteca nova existem: grade dos filtros, matérias, temas e a lista em caixas", () => {
  for (const s of [".lib-atalhos {", ".lib-filtros {", ".lib-filtros input { grid-column: 1 / -1; }", ".lib-mats {", ".lib-temas button {", ".lib.lib-c li {", ".lib-st.st-maduro"]) assert.ok(html.includes(s), `falta ${s}`);
  assert.match(html, /@media \(max-width: 640px\) \{\s*\.lib-filtros \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
});
