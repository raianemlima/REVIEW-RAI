// Autópsia do erro: depois de errar uma questão de prova ou do simulado, um toque diz a causa (não sabia, confundi, li errado,
// chutei, faltou tempo, distração). O resultado do simulado separa os pontos perdidos por conteúdo, confusão e técnica de
// prova; o Caderno de erros soma cartões e questões; "Treinar" por motivo inclui os cartões criados das questões.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const catalogos = ["cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-pesos.js"].map(f => ler("arquivos/" + f));

function abrir() {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [{ id: "k1", disc: "dc", tema: "T", tipo: "conceito", frente: "F", verso: "V", origem: "Fixture", inc: 1 }] })};`);
  run(motor); run(app); catalogos.forEach(run);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj(); globalThis.__toasts = []; toast = m => __toasts.push(m);");
  return { d: dom.window.document, w: dom.window, run, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => { try { run("simpPausar()"); } catch (e) {} dom.window.close(); } };
}
// simulado de um grupo (25 questões): as 5 primeiras erradas, a 6ª em branco, o resto certo
function simuladoEntregue(a) {
  a.run(`simpIniciar("grupo", 0); (() => { const at = S.ajustes.simProva.atual; at.itens.forEach(([k], i) => { const g = simpQuestao(k).q.gabarito; if (i < 5) at.r[i] = g === "A" ? "B" : "A"; else if (i > 5) at.r[i] = g; }); })(); simpEntregar();`);
  return a.json(`S.ajustes.simProva.ultimo.itens.slice(0, 6).map(([k]) => { const x = simpQuestao(k); return causaChave(x.P, x.q); })`);
}
const toque = (a, chave, causa) => a.d.querySelector(`.causa-q[data-cq="${chave}"] [data-cq-c="${causa}"]`).click();

test("resultado do simulado: cada questão errada ou em branco pergunta a causa, e um toque grava", () => {
  const a = abrir();
  try {
    const ks = simuladoEntregue(a);
    const barras = [...a.d.querySelectorAll(".simp-rev-lista .causa-q")];
    assert.equal(barras.length, 6, "cinco erradas e uma em branco");
    assert.deepEqual(barras.map(b => b.dataset.cq), ks);
    assert.deepEqual([...barras[0].querySelectorAll("[data-cq-c]")].map(b => b.dataset.cqC), ["ns", "cf", "pg", "ch", "tp", "ds"]);
    assert.deepEqual([...barras[0].querySelectorAll("[data-cq-c]")].map(b => b.textContent.replace(/^\S+\s/, "")), ["Não sabia", "Confundi com outra regra", "Li errado", "Chutei", "Faltou tempo", "Distração"]);
    assert.equal(barras[0].querySelector("span").textContent, "Por que errou?"); assert.equal(barras[5].querySelector("span").textContent, "Por que ficou em branco?");
    assert.equal(barras[0].dataset.cqO, "sim"); assert.equal(barras[0].dataset.cqG, "Grupo I");
    assert.ok(barras[0].previousElementSibling.matches("details.simp-rev.no"), "a pergunta fica logo abaixo da questão, sem precisar abri-la");
    // antes de qualquer toque: convite; nada gravado
    assert.match(a.d.querySelector("#autopsiaResumo").textContent, /Marque com um toque por que errou cada uma das 6 questões/);
    assert.deepEqual(a.json("S.ajustes.causasQ"), []);
    toque(a, ks[0], "pg");
    const g = a.json("S.ajustes.causasQ");
    assert.equal(g.length, 1); assert.deepEqual(g[0].slice(1), [ks[0], "pg", "sim", "Grupo I"]); assert.ok(g[0][0] > 1.7e12);
    assert.equal(barras[0].querySelector('[data-cq-c="pg"]').getAttribute("aria-pressed"), "true");
    assert.match(barras[0].querySelector(".causa-q-dica").textContent, /leia até o fim/); assert.equal(barras[0].querySelector(".causa-q-dica").hidden, false);
    // trocar a causa substitui; tocar de novo na mesma desfaz
    toque(a, ks[0], "cf");
    assert.deepEqual(a.json("S.ajustes.causasQ").map(e => e.slice(1, 3)), [[ks[0], "cf"]]);
    assert.equal(barras[0].querySelector('[data-cq-c="pg"]').getAttribute("aria-pressed"), "false");
    toque(a, ks[0], "cf");
    assert.equal(a.run(`causaDe(${JSON.stringify(ks[0])})`), ""); assert.equal(barras[0].querySelector(".causa-q-dica").hidden, true);
    assert.equal(a.json("S.ajustes.causasQ").length, 1, "a anotação desfeita fica gravada, para a sincronização não trazer a antiga de volta");
    assert.doesNotMatch(a.d.querySelector("#main").textContent, /undefined|NaN/);
  } finally { a.close(); }
});

test("o resumo separa os pontos por conteúdo, confusão e técnica de prova, e aponta a causa mais comum", () => {
  const a = abrir();
  try {
    const ks = simuladoEntregue(a), res = () => a.d.querySelector("#autopsiaResumo");
    toque(a, ks[0], "ns"); toque(a, ks[1], "ch"); toque(a, ks[2], "cf");
    assert.match(res().textContent, /3 de 6 erros classificados/);
    assert.deepEqual([...res().querySelectorAll(".aut-chip")].map(c => [c.className.replace("aut-chip ", ""), c.querySelector("b").textContent]), [["conteudo", "2"], ["confusao", "1"], ["tecnica zero", "0"]]);
    assert.match(res().textContent, /Nenhum ponto perdido por técnica de prova até aqui/);
    toque(a, ks[3], "tp"); toque(a, ks[4], "tp"); toque(a, ks[5], "tp");
    assert.match(res().textContent, /6 de 6 erros classificados/);
    assert.match(res().textContent, /3 pontos perdidos por técnica de prova: voltam sem estudar conteúdo novo\./);
    assert.match(res().textContent, /Causa mais comum: faltou tempo\./);
    assert.match(res().textContent, /Neste simulado você gastou .* por questão; o tempo dado era de /);
    assert.deepEqual(a.json(`autopsiaBalanco(${JSON.stringify(ks)})`), { n: 6, total: 6, por: { ns: 1, ch: 1, cf: 1, tp: 3 }, grupos: { conteudo: 2, confusao: 1, tecnica: 3 }, top: "tp" });
    // as causas ficam com a questão: reabrir o resultado mostra o que foi marcado
    a.run("renderSimProva()");
    assert.equal(a.d.querySelector(`.causa-q[data-cq="${ks[3]}"] [data-cq-c="tp"]`).getAttribute("aria-pressed"), "true");
    assert.match(res().textContent, /6 de 6 erros classificados/);
    // com todas as questões à vista, a questão certa não pergunta nada
    const so = a.d.querySelector("#simpSoErr"); so.checked = false; so.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    assert.equal(a.d.querySelectorAll(".simp-rev-lista details").length, 25); assert.equal(a.d.querySelectorAll(".simp-rev-lista .causa-q").length, 6);
  } finally { a.close(); }
});

test("simulado sem erro não mostra a autópsia", () => {
  const a = abrir();
  try {
    a.run(`simpIniciar("grupo", 0); (() => { const at = S.ajustes.simProva.atual; at.itens.forEach(([k], i) => { at.r[i] = simpQuestao(k).q.gabarito; }); })(); simpEntregar();`);
    assert.equal(a.d.querySelector("#autopsiaResumo"), null); assert.equal(a.d.querySelector(".causa-q"), null);
  } finally { a.close(); }
});

test("provas anteriores: a pergunta aparece depois do erro, não depois do acerto nem em questão anulada", () => {
  const a = abrir();
  try {
    const P = a.json(`(() => { const p = provasDados().find(p => p.questoes[0] && p.questoes[0].gabarito !== "X"); return { id: p.id }; })()`);
    a.run(`S.pvId = ${JSON.stringify(P.id)}; S.pvMat = ""; S.pvI = 0; go("prova")`);
    const q = a.json(`(() => { const p = provasDados().find(p => p.id === S.pvId); const n = +document.querySelector("#main h3").textContent.replace(/\\D+/g, ""); const q = p.questoes.find(x => x.n === n); return { n: q.n, g: q.gabarito, materia: q.materia }; })()`);
    assert.equal(a.d.querySelector(".causa-q"), null, "antes de responder não há pergunta");
    const errada = q.g === "A" ? "B" : "A";
    a.d.querySelector(`[data-pvalt="${errada}"]`).click();
    const barra = a.d.querySelector(".causa-q");
    assert.ok(barra, "errou: pergunta a causa"); assert.equal(barra.dataset.cq, `pv:${P.id}:${q.n}`); assert.equal(barra.dataset.cqO, "prova"); assert.equal(barra.dataset.cqG, q.materia);
    barra.querySelector('[data-cq-c="ch"]').click();
    assert.deepEqual(a.json("S.ajustes.causasQ").map(e => e.slice(1)), [[`pv:${P.id}:${q.n}`, "ch", "prova", q.materia]]);
    // refazer e acertar: sem pergunta
    a.d.querySelector("#pvRefazer").click(); a.d.querySelector(`[data-pvalt="${q.g}"]`).click();
    assert.equal(a.d.querySelector(".causa-q"), null);
  } finally { a.close(); }
});

test("Caderno de erros: soma cartões e questões, mostra as seis causas e o balanço dos últimos 30 dias", () => {
  const a = abrir();
  try {
    const agora = Date.now(), velho = agora - 40 * 864e5;
    a.run(`S.ajustes.erros = [[${agora}, "k1", "ns"], [${agora}, "k1", "pg"], [${velho}, "k1", "ds"]];
      S.ajustes.causasQ = [[${agora}, "pv:x:1", "cf", "sim", "Grupo I"], [${agora}, "pv:x:2", "tp", "sim", "Grupo I"], [${agora}, "pv:x:3", "tp", "prova", "Penal"], [${agora}, "pv:x:4", "", "sim", "Grupo I"], [${velho}, "pv:x:5", "ch", "sim", "Grupo II"]];`);
    const c = a.json("(c => ({ porMotivo: c.porMotivo, grupos: c.grupos, recentes: c.recentes, total: c.total }))(caderno())");
    assert.deepEqual(c.porMotivo, { ns: 1, pg: 1, ds: 1, cf: 1, tp: 2, ch: 1 });
    assert.equal(c.total, 7, "a anotação desfeita não conta");
    assert.deepEqual(c.grupos, { conteudo: 1, confusao: 1, tecnica: 3 }); assert.equal(c.recentes, 5, "só os últimos 30 dias");
    a.run('$("#main").innerHTML = cadernoHtml(); bindCaderno()');
    assert.deepEqual([...a.d.querySelectorAll(".mrow > span")].map(s => s.textContent.replace(/^\S+\s/, "")), ["Não sabia", "Confundi dois institutos", "Caí na pegadinha", "Distração", "Chutei", "Faltou tempo"]);
    assert.match(a.d.querySelector("#main").textContent, /7 erros anotados, de cartões, provas e simulados/);
    assert.match(a.d.querySelector("#main").textContent, /Com 5 erros anotados ainda é cedo para concluir/);
    // com volume, o balanço diz quanto não é falta de conteúdo
    a.run(`S.ajustes.causasQ = [...S.ajustes.causasQ, ...[6, 7, 8, 9].map(n => [${agora}, "pv:x:" + n, n % 2 ? "pg" : "ns", "sim", "Grupo I"])]; $("#main").innerHTML = cadernoHtml();`);
    assert.match(a.d.querySelector("#main").textContent, /67% dos erros anotados não são falta de conteúdo: 1 por confusão entre regras e 5 por técnica de prova\./);
    assert.deepEqual([...a.d.querySelectorAll(".aut-chip b")].map(b => b.textContent), ["3", "1", "5"]);
  } finally { a.close(); }
});

test("o cartão continua com os quatro motivos de sempre, e Treinar por motivo inclui o cartão criado da questão", () => {
  const a = abrir();
  try {
    assert.deepEqual(a.json("MOTIVOS_CARTAO"), ["ns", "cf", "pg", "ds"]);
    assert.deepEqual([...new a.w.DOMParser().parseFromString(a.run("errBarHtml()"), "text/html").querySelectorAll("[data-m]")].map(b => b.dataset.m), ["ns", "cf", "pg", "ds", ""]);
    const ks = simuladoEntregue(a);   // com a correção automática ligada, cada erro vira um cartão mc-pv-<prova>-<n>
    const id = a.run(`causaCartaoId(${JSON.stringify(ks[0])})`);
    assert.match(id, /^mc-pv-.+-\d+$/); assert.ok(a.json(`!!byId[${JSON.stringify(id)}]`), "o cartão da questão errada existe");
    toque(a, ks[0], "cf"); toque(a, ks[1], "ns");
    assert.deepEqual(a.json('modoCards("motivo", "cf")'), [id]);
    assert.deepEqual(a.json('modoCards("motivo", "ns")'), [a.run(`causaCartaoId(${JSON.stringify(ks[1])})`)]);
    assert.deepEqual(a.json('modoCards("motivo", "tp")'), []);
    // cartão errado na revisão continua exigindo que o cartão já tenha sido visto
    a.run('S.ajustes.erros = [[Date.now(), "k1", "cf"]]');
    assert.deepEqual(a.json('modoCards("motivo", "cf")'), [id], "k1 ainda não foi estudado");
  } finally { a.close(); }
});

test("sincronização e backup: vale a anotação mais recente de cada questão; dado malformado é descartado", () => {
  const a = abrir();
  try {
    const j = a.json(`mesclar(
      { cards: {}, ajustes: { atualizadoEm: 2, causasQ: [[100, "pv:x:1", "ns", "sim", "G"], [300, "pv:x:2", "", "sim", "G"], [50, "pv:x:3", "tp", "prova", "M"]] } },
      { cards: {}, ajustes: { atualizadoEm: 1, causasQ: [[200, "pv:x:1", "pg", "sim", "G"], [250, "pv:x:2", "cf", "sim", "G"]] } }).ajustes.causasQ`);
    assert.deepEqual(j, [[50, "pv:x:3", "tp", "prova", "M"], [200, "pv:x:1", "pg", "sim", "G"], [300, "pv:x:2", "", "sim", "G"]]);
    assert.deepEqual(a.json(`limparProgresso({ ajustes: { causasQ: [[1, "pv:x:1", "ns"], "lixo", null, { a: 1 }] } }).ajustes.causasQ`), [[1, "pv:x:1", "ns"]]);
    assert.equal(a.json(`"causasQ" in limparProgresso({ ajustes: { causasQ: "texto" } }).ajustes`), false);
    a.run('S.ajustes.causasQ = "quebrado"; ensureAj()'); assert.deepEqual(a.json("S.ajustes.causasQ"), []);
    // causa desconhecida não é gravada nem contada
    a.run('registrarCausaQ("pv:x:9", "zz", "sim", "G")'); assert.deepEqual(a.json("S.ajustes.causasQ"), []);
    a.run('S.ajustes.causasQ = [[1, "pv:x:9", "zz", "sim", "G"]]'); assert.equal(a.run('causaDe("pv:x:9")'), ""); assert.equal(a.json("caderno().total"), 0);
  } finally { a.close(); }
});
