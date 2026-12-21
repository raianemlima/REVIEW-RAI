// Marcas de "lido" entre aparelhos (Teses do STJ, Lei seca e Doutrina; as dos Informativos estão em aba-informativos.test.mjs):
// na sincronização, as marcas dos dois aparelhos se somam e, no mesmo item, vale o gesto mais recente, marcar ou desmarcar.
// Antes, as das Teses ficavam inteiras com o aparelho de ajustes mais novos, e a marca desfeita na Lei seca ou na Doutrina voltava.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = f => readFileSync(new URL(f, raiz), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const cpp = { id: "cpp-dls", nome: "Código de Processo Penal", curto: "CPP", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "Prisão", itens: [
  { a: "311", x: "Art. 311. Em qualquer fase da investigação policial ou do processo penal, caberá a prisão preventiva." },
  { a: "312", x: "Art. 312. A prisão preventiva poderá ser decretada como garantia da ordem pública." }] }] };

const doutrina = { obras: [{ id: "ob1", autor: "Autoria fictícia", titulo: "Manual" }], conceitos: [
  { id: "cn1", obra: "ob1", area: "Constitucional", titulo: "Assistência jurídica integral", texto: "Conceito fictício.", base: ["art. 5º, LXXIV, da CF"] },
  { id: "cn2", obra: "ob1", area: "Constitucional", titulo: "Custos vulnerabilis", texto: "Outro conceito fictício.", base: [] }] };

function abrir() {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [], leiseca: [cpp], doutrina })};`);
  run(motor); run(app); run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  const mescla = (local, remoto) => JSON.parse(run(`JSON.stringify(mesclar({ ajustes: ${JSON.stringify(local)} }, { ajustes: ${JSON.stringify(remoto)} }).ajustes)`));
  return { d: dom.window.document, w: dom.window, run, mescla, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => dom.window.close() };
}
const ordem = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));

test("Teses do STJ: as marcas dos dois aparelhos se somam e a desmarcação mais recente vence", () => {
  const a = abrir();
  try {
    // o celular (ajustes mais antigos) marcou duas edições; o computador (mais novo) marcou outra e desmarcou uma das do celular
    const celular = { atualizadoEm: 10, teses: { lidos: { ed12: 100, ed40: 100 } } };
    const computador = { atualizadoEm: 20, teses: { lidos: { ed7: 150 }, des: { ed40: 180 } } };
    for (const [x, y] of [[celular, computador], [computador, celular]]) assert.deepEqual(a.mescla(x, y).teses, { lidos: { ed12: 100, ed7: 150 }, des: { ed40: 180 } });
    // marcar de novo depois da desmarcação vence; marca antiga (valor 1, sem hora) perde para a desmarcação
    assert.deepEqual(a.mescla({ atualizadoEm: 1, teses: { lidos: { ed40: 300 } } }, computador).teses, { lidos: { ed40: 300, ed7: 150 }, des: {} });
    assert.deepEqual(a.mescla({ atualizadoEm: 30, teses: { lidos: { ed40: 1, ed9: 1 } } }, computador).teses, { lidos: { ed9: 1, ed7: 150 }, des: { ed40: 180 } });
    // quem só abriu a tela, ou nunca abriu, não apaga as marcas do outro; sem marcas dos dois lados, o campo nem aparece
    assert.deepEqual(a.mescla(celular, { atualizadoEm: 30, teses: { lidos: {} } }).teses.lidos, { ed12: 100, ed40: 100 });
    assert.deepEqual(a.mescla(celular, { atualizadoEm: 30 }).teses.lidos, { ed12: 100, ed40: 100 });
    assert.equal("teses" in a.mescla({ atualizadoEm: 1 }, { atualizadoEm: 2 }), false);
    // dado estranho vindo de fora não quebra
    assert.deepEqual(a.mescla({ atualizadoEm: 1, teses: "x" }, { atualizadoEm: 2, teses: { lidos: ["ed1"], des: 3 } }).teses, { lidos: {}, des: {} });
  } finally { a.close(); }
});

test("Lei seca: lsLidos continua lista, as marcas se somam e a desmarcada num aparelho não volta pelo outro", () => {
  const a = abrir();
  try {
    const soma = a.mescla({ atualizadoEm: 10, lsLidos: ["cpp-dls:311"], lsEm: { "cpp-dls:311": 100 } }, { atualizadoEm: 20, lsLidos: ["cpp-dls:312", "cf-dls:5"], lsEm: { "cpp-dls:312": 150 } });
    assert.deepEqual([...soma.lsLidos].sort(), ["cf-dls:5", "cpp-dls:311", "cpp-dls:312"]);
    assert.deepEqual(ordem(soma.lsEm), { "cpp-dls:311": 100, "cpp-dls:312": 150 }, "marca antiga, sem hora, não ganha hora inventada"); assert.deepEqual(soma.lsDes, {});
    // o caso que falhava: marcado nos dois, desmarcado no computador; na sincronização a marca do celular trazia de volta
    const celular = { atualizadoEm: 10, lsLidos: ["cpp-dls:311", "cpp-dls:312"], lsEm: { "cpp-dls:312": 100 } };
    const computador = { atualizadoEm: 20, lsLidos: ["cpp-dls:311"], lsDes: { "cpp-dls:312": 180 } };
    for (const [x, y] of [[celular, computador], [computador, celular]]) {
      const m = a.mescla(x, y);
      assert.deepEqual(m.lsLidos, ["cpp-dls:311"]); assert.deepEqual(m.lsDes, { "cpp-dls:312": 180 }); assert.deepEqual(m.lsEm, {});
    }
    // um só aparelho: desmarca e sincroniza com a própria cópia remota, que ainda tem a marca
    assert.deepEqual(a.mescla({ atualizadoEm: 20, lsLidos: [], lsDes: { "cpp-dls:311": 180 } }, { atualizadoEm: 10, lsLidos: ["cpp-dls:311"] }).lsLidos, []);
    // marcar de novo depois vence a desmarcação; aparelho com a versão anterior do app (sem horas) só soma
    const m = a.mescla({ atualizadoEm: 30, lsLidos: ["cpp-dls:312"], lsEm: { "cpp-dls:312": 300 } }, computador);
    assert.deepEqual([...m.lsLidos].sort(), ["cpp-dls:311", "cpp-dls:312"]); assert.deepEqual(m.lsDes, {}); assert.deepEqual(m.lsEm, { "cpp-dls:312": 300 });
    assert.deepEqual([...a.mescla({ atualizadoEm: 1, lsLidos: ["a"] }, { atualizadoEm: 2, lsLidos: ["b"] }).lsLidos].sort(), ["a", "b"]);
    // progresso vindo de fora com campos malformados é limpo antes de mesclar
    const limpo = a.json('limparProgresso({ ajustes: { lsLidos: "x", lsEm: [1], lsDes: "y", teses: 3, inf: [] } }).ajustes');
    assert.deepEqual(limpo, {});
    assert.deepEqual(a.mescla({ atualizadoEm: 1, lsLidos: ["a"], lsEm: "x", lsDes: 5 }, { atualizadoEm: 2 }).lsLidos, ["a"]);
  } finally { a.close(); }
});

test("Lei seca na tela: marcar grava a hora, desmarcar guarda a desmarcação e a sincronização respeita", () => {
  const a = abrir();
  try {
    a.run('S.lsDip = "cpp-dls"; S.lsGrp = 0; S.lsQ = ""; go("leiseca")');
    const caixa = () => a.d.querySelector("#ls-312 [data-lido]");
    assert.ok(caixa(), "o artigo 312 aparece com a caixa de lido");
    const chave = caixa().dataset.lido;
    caixa().checked = true; caixa().dispatchEvent(new a.w.Event("change"));
    assert.deepEqual(a.json("S.ajustes.lsLidos"), [chave]); assert.ok(a.run(`S.ajustes.lsEm[${JSON.stringify(chave)}]`) > 1e12);
    const remoto = a.json("({ ...S.ajustes })");   // a cópia que já foi para a nuvem, com a marca
    caixa().checked = false; caixa().dispatchEvent(new a.w.Event("change"));
    assert.deepEqual(a.json("S.ajustes.lsLidos"), []); assert.ok(a.run(`S.ajustes.lsDes[${JSON.stringify(chave)}]`) > 1e12);
    assert.equal(a.run(`${JSON.stringify(chave)} in S.ajustes.lsEm`), false);
    const depois = a.mescla(a.json("({ ...S.ajustes })"), remoto);
    assert.deepEqual(depois.lsLidos, [], "a marca desfeita não volta pela cópia remota");
    // e marcar outra vez volta a valer
    caixa().checked = true; caixa().dispatchEvent(new a.w.Event("change"));
    assert.equal(a.run(`${JSON.stringify(chave)} in S.ajustes.lsDes`), false);
    assert.deepEqual(a.mescla(a.json("({ ...S.ajustes })"), depois).lsLidos, [chave]);
  } finally { a.close(); }
});

test("Doutrina: os conceitos estudados se somam entre aparelhos e \"Marcar como não estudado\" se mantém", () => {
  const a = abrir();
  try {
    // sem marca nem desmarcação dos dois lados, os campos nem aparecem
    const vazio = a.mescla({ atualizadoEm: 1 }, { atualizadoEm: 2 });
    assert.equal("dtLidos" in vazio || "dtEm" in vazio || "dtDes" in vazio, false);
    assert.deepEqual([...a.mescla({ atualizadoEm: 1, dtLidos: ["cn1"] }, { atualizadoEm: 2, dtLidos: ["cn2"] }).dtLidos].sort(), ["cn1", "cn2"]);
    // estudado nos dois aparelhos, desfeito no computador: não volta pelo celular, em nenhum sentido
    const celular = { atualizadoEm: 10, dtLidos: ["cn1", "cn2"], dtEm: { cn2: 100 } }, computador = { atualizadoEm: 20, dtLidos: ["cn1"], dtDes: { cn2: 180 } };
    for (const [x, y] of [[celular, computador], [computador, celular]]) {
      const m = a.mescla(x, y);
      assert.deepEqual(m.dtLidos, ["cn1"]); assert.deepEqual(m.dtDes, { cn2: 180 }); assert.deepEqual(m.dtEm, {});
    }
    assert.deepEqual([...a.mescla({ atualizadoEm: 30, dtLidos: ["cn2"], dtEm: { cn2: 300 } }, computador).dtLidos].sort(), ["cn1", "cn2"], "marcar de novo depois vence");
    assert.deepEqual(a.json('limparProgresso({ ajustes: { dtLidos: 3, dtEm: "x", dtDes: [1] } }).ajustes'), {});
    // na tela: o botão alterna, grava a hora e, desfeita a marca, a cópia remota não a devolve
    a.run('S.dtQ = ""; S.dtObra = ""; S.dtArea = ""; go("doutrina")');
    const botao = () => a.d.querySelector('[data-dtlido="cn1"]');
    assert.equal(botao().textContent, "Marcar como estudado");
    botao().click();
    assert.deepEqual(a.json("S.ajustes.dtLidos"), ["cn1"]); assert.ok(a.run("S.ajustes.dtEm.cn1") > 1e12); assert.equal(botao().textContent, "Marcar como não estudado");
    const remoto = a.json("({ ...S.ajustes })");
    botao().click();
    assert.deepEqual(a.json("S.ajustes.dtLidos"), []); assert.ok(a.run("S.ajustes.dtDes.cn1") > 1e12); assert.equal(a.run('"cn1" in S.ajustes.dtEm'), false);
    assert.deepEqual(a.mescla(a.json("({ ...S.ajustes })"), remoto).dtLidos, []);
    botao().click();
    assert.equal(a.run('"cn1" in S.ajustes.dtDes'), false); assert.deepEqual(a.json("S.ajustes.dtLidos"), ["cn1"]);
  } finally { a.close(); }
});
