// Plano estratégico da DPU 2027 (plano-dpu-2027.html): regras do Edital nº 1, de 30/12/2026 (Cebraspe), nota com
// desconto por erro, mapa casado com o catálogo e diagnóstico por matéria guardado no aparelho.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const catalogo = () => { const w = {}; vm.runInNewContext(ler("arquivos/cronograma-conteudo.js"), { window: w }); return w.DPE_CONTEUDOS_EDITAIS["dpu-2026"]; };
const abrir = () => new JSDOM(ler("plano-dpu-2027.html"), { url: "https://review-dpe.test/plano-dpu-2027.html", runScripts: "dangerously", pretendToBeVisual: true });
const digitar = (dom, sel, valor) => { const el = dom.window.document.querySelector(sel); el.value = String(valor); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); };

test("o plano é publicado, guardado offline e ligado ao edital do catálogo", () => {
  assert.equal(catalogo().plano, "plano-dpu-2027.html");
  assert.match(ler("sw.js"), /"plano-dpu-2027\.html"/);
  assert.match(ler(".github/workflows/pages.yml"), /cp [^\n]*plano-dpu-2027\.html/);
  assert.doesNotMatch(ler("plano-dpu-2027.html"), /<script[^>]+src=/);
});

test("mapa com as 25 matérias e as mesmas contagens A, B e C do catálogo; datas e regras do edital", () => {
  const dom = abrir(), { document } = dom.window;
  try {
    const ed = catalogo();
    assert.equal(document.querySelectorAll("#mapa tr[data-rubrica]").length, 25);
    for (const d of ed.disciplinas) {
      const tr = document.querySelector(`#mapa tr[data-rubrica="${d.id}"]`); assert.ok(tr, d.id);
      assert.equal(Number(tr.dataset.assuntos), d.topicos.length, d.id);
      const n = p => d.topicos.filter(t => t.prioridade === p).length;
      assert.deepEqual([...tr.querySelectorAll(".apri .tag")].map(x => x.textContent), [`${n("A")} A`, `${n("B")} B`, `${n("C")} C`], d.id);
    }
    const texto = document.body.textContent;
    for (const t of ["14/03/2027", "25/01/2027", "27/01/2027", "R$ 300,00", "9.13.4", "10.12.9", "17.33.1", "484 blocos", "hipótese"]) assert.ok(texto.includes(t), t);
    assert.equal(document.querySelectorAll("#fases tr[data-inicio]").length, 5);
    assert.match(document.querySelector("#tabDuas").textContent, /83 dos 192[\s\S]*109 blocos A/);
    assert.equal(document.querySelectorAll("#checklist [data-check]").length, 13);
  } finally { dom.window.close(); }
});

test("nota: cada erro anula um acerto, grupo zerado elimina e a média final não arredonda", () => {
  const dom = abrir(), { document } = dom.window, nota = () => document.querySelector("#simNota").textContent, st = () => document.querySelector("#simStatus").textContent;
  try {
    for (const i of [0, 1, 2, 3]) { digitar(dom, "#c" + i, 35); digitar(dom, "#e" + i, 10); }
    assert.equal(nota(), "50,00"); assert.match(st(), /Atinge o mínimo/); assert.match(st(), /20 em branco/);
    digitar(dom, "#e0", 11); assert.equal(nota(), "49,50"); assert.match(st(), /faltam 0,50/);
    digitar(dom, "#e0", 40); assert.equal(document.querySelector("#e0").value, "15", "certas e erradas cabem nos 50 itens");
    digitar(dom, "#c0", 10); digitar(dom, "#e0", 10); assert.match(st(), /grupo I com 0,00 ou menos/);
    digitar(dom, "#nfPO", "61,57"); digitar(dom, "#nfPDE", "65,33"); digitar(dom, "#nfPOR", "70,01"); digitar(dom, "#nfT", "12");
    // 15,3925 + 29,3985 + 14,002 + 1,2 = 59,993
    assert.equal(document.querySelector("#nfNota").textContent, "59,99");
    digitar(dom, "#nfPDE", "49,99"); assert.match(document.querySelector("#nfStatus").textContent, /dissertativas abaixo de 50,00 eliminam/);
  } finally { dom.window.close(); }
});

test("diagnóstico ordena pela perda estimada, exige 10 itens e fica salvo; piloto e datas guardam marcações", () => {
  const dom = abrir(), { document, localStorage } = dom.window;
  try {
    const set = (id, c, e) => { digitar(dom, `[data-diag-certas="${id}"]`, c); digitar(dom, `[data-diag-erradas="${id}"]`, e); };
    set("sociologia_juridica", 5, 5); set("direito_penal", 6, 4); set("direito_civil", 3, 3);
    assert.deepEqual([...document.querySelectorAll("#diagRank li")].map(l => l.dataset.rubrica), ["direito_penal", "sociologia_juridica"]);
    assert.deepEqual(JSON.parse(localStorage.getItem("review-dpe:plano-dpu-2027:diag:v1")).direito_civil, [3, 3]);
    const cb = document.querySelector('[data-week="1"]'); cb.checked = true; cb.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assert.deepEqual(JSON.parse(localStorage.getItem("review-dpe:plano-dpu-2027:piloto:v1")), [1]);
    document.querySelector("#resetDiag").click(); assert.equal(document.querySelectorAll("#diagRank li[data-rubrica]").length, 0);
  } finally { dom.window.close(); }
});
