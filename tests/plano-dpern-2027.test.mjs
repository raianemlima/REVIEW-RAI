// Plano estratégico da DPE/RN 2027 (plano-dpern-2027.html): regras do Edital nº 1/2026 (Cebraspe), simuladores da
// objetiva e da nota final, mapa do programa casado com o catálogo e diagnóstico por matéria guardado no aparelho.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import vm from "node:vm";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ler = arquivo => readFileSync(resolve(raiz, arquivo), "utf8");
const ID = "rn-2026";

function catalogos() {
  const ambiente = { window: {} };
  vm.createContext(ambiente);
  for (const f of ["cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-pesos.js"]) vm.runInContext(ler(`arquivos/${f}`), ambiente);
  return { programas: ambiente.window.DPE_CONTEUDOS_EDITAIS, pesos: ambiente.window.DPE_PESOS_EDITAIS };
}
async function abrirPagina() {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM(ler("plano-dpern-2027.html"), { url: "https://review-dpe.test/plano-dpern-2027.html", runScripts: "dangerously", pretendToBeVisual: true });
  await new Promise(r => setTimeout(r, 0));
  return dom;
}
const digitar = (dom, el, valor) => { el.value = String(valor); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); };

test("o plano é publicado, guardado offline, copiado no deploy e ligado ao edital do catálogo", () => {
  const { programas } = catalogos();
  assert.equal(programas[ID].plano, "plano-dpern-2027.html");
  assert.ok(existsSync(resolve(raiz, "plano-dpern-2027.html")));
  assert.match(ler("sw.js"), /"plano-dpern-2027\.html"/);
  assert.match(ler(".github/workflows/pages.yml"), /cp [^\n]*plano-dpern-2027\.html/);
  const html = ler("plano-dpern-2027.html");
  assert.doesNotMatch(html, /<script[^>]+src=/, "a página não depende de script externo");
  assert.doesNotMatch(html, /#6c5ce7|#1e1b4b|#7c3aed/i, "sem a paleta antiga: a página segue o design system");
  assert.match(html, /--brand: #173b32/); assert.match(html, /--gold: #b99a62/);
});

test("a página traz as regras do edital, as fases datadas e o mapa casado com o catálogo", async () => {
  const { programas } = catalogos();
  const dom = await abrirPagina();
  try {
    const { document } = dom.window;
    assert.match(document.querySelector("#countdown").textContent, /prova/);
    assert.equal(document.querySelectorAll("#bars .bar-row").length, 4);
    assert.equal(document.querySelectorAll("#fases tbody tr").length, 5);
    assert.equal(document.querySelectorAll("#weeks .week").length, 4);
    assert.equal(document.querySelectorAll("#checklist [data-check]").length, 12);
    const texto = document.body.textContent;
    for (const trecho of ["04/04/2027", "16/05/2027", "16/02/2027", "22/03/2027", "04/05/2027", "400", "subitens 7.1", "item 14.1", "legislação não comentada", "Cebraspe"]) assert.ok(texto.includes(trecho), `falta ${trecho}`);
    const linhas = [...document.querySelectorAll("#mapa tbody tr[data-rubrica]")];
    assert.equal(linhas.length, 12);
    for (const d of programas[ID].disciplinas) {
      const linha = document.querySelector(`#mapa tr[data-rubrica="${d.id}"]`);
      assert.ok(linha, `mapa sem ${d.id}`);
      assert.equal(Number(linha.dataset.assuntos), d.topicos.length, `contagem de assuntos de ${d.id} divergiu do catálogo`);
    }
    assert.ok(texto.includes("289 assuntos"));
    // o método 3 em 1 está descrito com as cinco camadas
    assert.equal(document.querySelectorAll("#metodo .camada").length, 5);
  } finally { dom.window.close(); }
});

test("simulador da objetiva: 0,10 por acerto, piso de 6,00 e aviso de grupo fraco; nota final com pesos 2/4/2/1", async () => {
  const dom = await abrirPagina();
  try {
    const { document } = dom.window;
    const g = n => document.querySelector(`#simG${n}`), nota = () => document.querySelector("#simNota").textContent.trim(), status = () => document.querySelector("#simStatus").textContent;
    digitar(dom, g(1), 15); digitar(dom, g(2), 15); digitar(dom, g(3), 15); digitar(dom, g(4), 14);
    assert.equal(nota(), "5,90"); assert.match(status(), /faltam 1 acertos/);
    digitar(dom, g(4), 15);
    assert.equal(nota(), "6,00"); assert.match(status(), /piso de 6,00/); assert.match(status(), /400 primeiros/);
    digitar(dom, g(1), 25); digitar(dom, g(2), 10);
    assert.match(status(), /grupo II abaixo de 13/);
    digitar(dom, g(3), 40);   // acima do máximo: fica em 25
    assert.equal(g(3).value, "25");
    const nf = id => document.querySelector(id);
    digitar(dom, nf("#nfPO"), "7,00"); digitar(dom, nf("#nfPED"), "6,50"); digitar(dom, nf("#nfPO2"), "7"); digitar(dom, nf("#nfPPT"), "2");
    // (7×2 + 6,5×4 + 7×2 + 2) / 9 = 56 / 9 = 6,222… → 6,23 (arredonda para cima na terceira casa, item 14.8)
    assert.equal(nf("#nfNota").textContent.trim(), "6,23");
    digitar(dom, nf("#nfPED"), "5,9");
    assert.match(nf("#nfStatus").textContent, /discursivas abaixo de 6,00 eliminam/);
  } finally { dom.window.close(); }
});

test("diagnóstico por matéria: ranking só com 5+ questões, ordenado pela taxa de erro, salvo neste aparelho", async () => {
  const dom = await abrirPagina();
  try {
    const { document } = dom.window;
    assert.equal(document.querySelectorAll("#diagTabela tbody tr").length, 12);
    assert.equal(document.querySelectorAll("#diagRank li").length, 0);
    assert.equal(document.querySelectorAll("#diagFalta li").length, 12);
    const set = (id, a, t) => { digitar(dom, document.querySelector(`[data-diag-acertos="${id}"]`), a); digitar(dom, document.querySelector(`[data-diag-total="${id}"]`), t); };
    set("direito_civil", 6, 10); set("direito_penal", 9, 10); set("execucao_penal", 2, 3);
    const rank = [...document.querySelectorAll("#diagRank li")].map(li => li.dataset.rubrica);
    assert.deepEqual(rank, ["direito_civil", "direito_penal"]);
    assert.match(document.querySelector("#diagRank li").textContent, /40% de erro/);
    assert.ok([...document.querySelectorAll("#diagFalta li")].some(li => li.dataset.rubrica === "execucao_penal"));
    const salvo = JSON.parse(dom.window.localStorage.getItem("review-dpe:plano-dpern-2027:diag:v1"));
    assert.deepEqual(salvo.direito_civil, [6, 10]);
    // acertos acima do total são limitados ao total
    set("direito_do_consumidor", 9, 5);
    assert.equal(document.querySelector('[data-diag-acertos="direito_do_consumidor"]').value, "5");
    document.querySelector("#resetDiag").click();
    assert.equal(dom.window.localStorage.getItem("review-dpe:plano-dpern-2027:diag:v1"), null);
    assert.equal(document.querySelectorAll("#diagRank li").length, 0);
  } finally { dom.window.close(); }
});

test("piloto e checklist guardam as marcações e o tema segue a escolha salva pelo app", async () => {
  const dom = await abrirPagina();
  try {
    const { document } = dom.window;
    const cb = document.querySelector('[data-week="1"]'); cb.checked = true; cb.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("review-dpe:plano-dpern-2027:piloto:v1")), [1]);
    assert.equal(document.querySelector("#pilotProgressText").textContent, "1 de 4 produtos");
    const ck = document.querySelector('[data-check="6"]'); ck.checked = true; ck.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("review-dpe:plano-dpern-2027:datas:v1")), [6]);
    document.querySelector("#resetChecklist").click();
    assert.equal(document.querySelectorAll("#checklist input:checked").length, 0);
    assert.equal(document.documentElement.dataset.theme, "light");
    document.querySelector("#themeBtn").click();
    assert.equal(document.documentElement.dataset.theme, "dark");
  } finally { dom.window.close(); }
});
