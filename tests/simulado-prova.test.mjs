// Simulado no formato da prova: estrutura do edital padrão (DPE/RN: 4 grupos de 25), sorteio sem repetir, relógio que
// pausa fora da tela, entrega com nota e placar por grupo, erros virando revisão e histórico somado na sincronização.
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
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [] })};`);
  run(motor); run(app); catalogos.forEach(run);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  return { d: dom.window.document, w: dom.window, run, json: s => JSON.parse(run(`JSON.stringify(${s})`)), espera: ms => new Promise(r => setTimeout(r, ms)), close: () => { run("simpPausar()"); dom.window.close(); } };
}

test("a estrutura vem do edital: DPE/RN com 4 grupos de 25, três matérias por grupo e questões suficientes no banco", () => {
  const a = abrir();
  try {
    const e = a.json("simpEstrutura()");
    assert.equal(e.id, "rn-2026"); assert.equal(e.total, 100); assert.equal(e.regra.piso, 0.6);
    assert.deepEqual(e.grupos.map(g => [g.rotulo, g.n, g.materias.length]), [["Grupo I", 25, 3], ["Grupo II", 25, 3], ["Grupo III", 25, 3], ["Grupo IV", 25, 3]]);
    const banco = a.json("simpEstrutura().grupos.map(g => g.materias.map(m => simpPool(m).length))");
    for (const g of banco) { assert.ok(g.reduce((x, y) => x + y, 0) >= 100, "cada grupo dá para pelo menos quatro provas sem repetir"); for (const n of g) assert.ok(n >= 20, "toda matéria tem questões"); }
    // matérias combinadas e de fora do edital
    assert.equal(a.run('simpCanon({ materia: "Direito Processual Penal e Execução Penal" })'), "direito_processual_penal");
    assert.equal(a.run('simpCanon({ materia: "Direito das Execuções Penais" })'), "execucao_penal");
    assert.equal(a.run('simpCanon({ materia: "Direito Penal e Criminologia" })'), "direito_penal");
    assert.equal(a.run('simpCanon({ materia: "Legislação estadual e institucional" })'), "");
    assert.equal(a.run('simpCanon({ materia: "Língua Portuguesa" })'), "");
    assert.equal(a.run('simpCanon({ d: "direito_ambiental_urbanistico", materia: "Direito Ambiental" })'), "direitos_difusos_e_coletivos");
    // repartição: mínimo igual e o resto pela extensão do programa; respeita o teto do banco
    assert.deepEqual(a.json("simpRepartir(25, [42, 15, 12], [99, 99, 99])"), [15, 6, 4]);
    assert.deepEqual(a.json("simpRepartir(25, [47, 35, 8], [99, 99, 3])"), [13, 9, 3]);
    assert.equal(a.json("simpRepartir(25, [1, 1, 1], [5, 5, 5])").reduce((x, y) => x + y, 0), 15, "sem questões que bastem, entrega o que há");
  } finally { a.close(); }
});

test("o sorteio monta 100, 50 ou 25 questões válidas, sem repetir, cada uma na matéria do seu grupo", () => {
  const a = abrir();
  try {
    const conf = tipo => a.json(`(m => m.itens.map(([k, gi, mi]) => { const x = simpQuestao(k); return { k, gi, mi, ok: !!x.q.alternativas[x.q.gabarito], canon: simpCanon(x.q), serve: m.est.grupos[gi].materias[mi].canon.includes(simpCanon(x.q)), alts: Object.keys(x.q.alternativas).join("") }; }))(simpMontar(${tipo}))`);
    const prova = conf('"completa"');
    assert.equal(prova.length, 100); assert.equal(new Set(prova.map(x => x.k)).size, 100);
    assert.deepEqual([0, 1, 2, 3].map(g => prova.filter(x => x.gi === g).length), [25, 25, 25, 25]);
    assert.ok(prova.every(x => x.ok && x.serve && x.alts === "ABCDE"), "gabarito válido, matéria certa e cinco alternativas");
    assert.deepEqual(prova.map(x => x.gi), [...prova.map(x => x.gi)].sort(), "a prova segue a ordem dos grupos");
    for (const g of [0, 1, 2, 3]) for (const m of [0, 1, 2]) assert.ok(prova.filter(x => x.gi === g && x.mi === m).length >= 4, `grupo ${g}, matéria ${m}: mínimo de 4`);
    const meia = conf('"meia"');
    assert.deepEqual([0, 1, 2, 3].map(g => meia.filter(x => x.gi === g).length), [13, 12, 13, 12]);
    const grupo = conf('"grupo", 2');
    assert.equal(grupo.length, 25); assert.ok(grupo.every(x => x.gi === 2));
  } finally { a.close(); }
});

test("prova completa: sem gabarito até a entrega, o relógio pausa fora da tela, e a entrega dá nota, placar por grupo e revisão dos erros", async () => {
  const a = abrir();
  try {
    a.run('go("simprova")');
    assert.match(a.d.querySelector("#main h2").textContent, /Simulado no formato da prova/);
    assert.match(a.d.querySelector('[data-simp="completa"]').textContent, /100 questões · 5 h/);
    assert.match(a.d.querySelector('[data-simp="meia"]').textContent, /50 questões · 2 h 30/);
    assert.equal(a.d.querySelectorAll(".simp-est tr").length, 4);
    a.d.querySelector('[data-simp="completa"]').click();
    assert.equal(a.run("S.tab"), "simprova"); assert.equal(a.run("S.ajustes.simProva.atual.itens.length"), 100); assert.equal(a.run("S.ajustes.simProva.atual.limite"), 18000);
    assert.equal(a.d.querySelector("#simpRel").textContent, "5:00:00");
    assert.match(a.d.querySelector(".simp-onde").textContent, /^Grupo I · /);
    // responde a 1ª: fica só selecionada, sem certo/errado nem fonte; dá para trocar e limpar
    a.d.querySelector('[data-simp-alt="B"]').click();
    assert.equal(a.d.querySelectorAll(".opt.sel").length, 1); assert.equal(a.d.querySelectorAll(".opt.right, .opt.wrong, .pv-res").length, 0);
    a.d.querySelector('[data-simp-alt="C"]').click(); assert.equal(a.run("S.ajustes.simProva.atual.r[0]"), "C");
    a.d.querySelector("#simpLimpar").click(); assert.equal(a.run("S.ajustes.simProva.atual.r[0]"), undefined);
    a.d.querySelector("#simpFlag").click(); assert.deepEqual(a.json("S.ajustes.simProva.atual.flag"), [0]);
    assert.ok(a.d.querySelector('[data-simp-ir="0"]').classList.contains("fl"));
    a.d.querySelector("#simpProx").click(); assert.match(a.d.querySelector("#main h3").textContent, /Questão 2/);
    // sair da tela pausa o relógio; ao voltar, a prova está pausada e retoma de onde parou
    a.run('go("hoje")'); assert.equal(a.run("S.ajustes.simProva.atual.desde"), 0);
    a.run('go("simprova")'); assert.match(a.d.querySelector("#main h2").textContent, /pausado/);
    a.d.querySelector("#simpRetomar").click(); assert.ok(a.run("S.ajustes.simProva.atual.desde") > 0); assert.match(a.d.querySelector("#main h3").textContent, /Questão 2/);
    // gabarita os grupos I e II, erra o III inteiro e deixa o IV em branco
    a.run(`(() => { const s = S.ajustes.simProva.atual; s.itens.forEach(([k, gi], i) => { const g = simpQuestao(k).q.gabarito; if (gi < 2) s.r[i] = g; else if (gi === 2) s.r[i] = g === "A" ? "B" : "A"; }); s.gasto = 3600; s.desde = Date.now(); })()`);
    a.run("renderSimProva()"); a.d.querySelector("#simpEntregarBt").click();
    assert.match(a.d.querySelector("#main h2").textContent, /Resultado do simulado/);
    assert.match(a.d.querySelector(".simp-nota h3").textContent, /^5,00 50 de 100 certas/);
    assert.match(a.d.querySelector(".simp-nota").textContent, /Abaixo do piso do edital: faltam 10 acertos para 6,00/);
    assert.match(a.d.querySelector(".simp-nota").textContent, /Abaixo da metade em: Grupo III, Grupo IV/);
    assert.match(a.d.querySelector(".simp-nota").textContent, /25 em branco/); assert.match(a.d.querySelector(".simp-nota").textContent, /Tempo: 1 h de 5 h/);
    assert.deepEqual([...a.d.querySelectorAll(".simp-g")].map(g => g.querySelector("b").textContent), ["25/25", "25/25", "0/25", "0/25"]);
    assert.deepEqual([...a.d.querySelectorAll(".simp-g")].map(g => g.className.replace("simp-g ", "")), ["ok", "ok", "bad", "bad"]);
    assert.equal(a.d.querySelectorAll(".simp-rev").length, 50, "revisão mostra só erradas e em branco");
    assert.equal(a.d.querySelectorAll(".simp-rev.no").length, 25); assert.equal(a.d.querySelectorAll(".simp-rev.br").length, 25);
    assert.match(a.d.querySelector(".simp-rev .src").textContent, /questão \d+ · gabarito/);
    // histórico, questões vistas e erros na revisão (um cartão por questão errada; em branco não vira cartão)
    const s = a.json("S.ajustes.simProva");
    assert.equal(s.atual, null); assert.equal(s.hist.length, 1); assert.equal(s.vistas.length, 100); assert.equal(s.ultimo.itens.length, 100);
    assert.deepEqual(s.hist[0].grupos, [[0, 25, 25], [1, 25, 25], [2, 0, 25], [3, 0, 25]]); assert.equal(s.hist[0].certas, 50); assert.equal(s.hist[0].seg, 3600);
    assert.equal(a.run('S.ajustes.meus.filter(m => m.origem === "Erro em prova").length'), 25);
    assert.match(a.d.querySelector(".simp-nota").textContent, /Erros viraram revisão: 25 cartões criados/);
    // o próximo simulado não repete o que já foi visto, e a tela inicial mostra a evolução
    assert.equal(a.run("(m => m.itens.filter(([k]) => S.ajustes.simProva.vistas.includes(k)).length)(simpMontar('completa'))"), 0);
    a.d.querySelector("#simpInicio").click();
    assert.match(a.d.querySelector(".simp-ultimo h3").textContent, /Último: 5,00/);
    assert.equal(a.d.querySelectorAll(".simp-hist tr").length, 2);
    assert.deepEqual([...a.d.querySelectorAll(".simp-hist .simp-chip")].map(c => c.textContent), ["I 25/25", "II 25/25", "III 0/25", "IV 0/25"]);
    a.run('S.session = null; go("sessao")');
    assert.match(a.d.querySelector('[data-estab="simprova"]').textContent, /Simulado no formato da prova.*último: 5,00/s);
  } finally { a.close(); }
});

test("treino por grupo mostra o gabarito a cada questão; o tempo esgotado entrega a prova; app reaberto volta pausado", async () => {
  const a = abrir();
  try {
    a.run('go("simprova")');
    a.d.querySelector("#simpFb").checked = true; a.d.querySelector("#simpG").value = "1";
    a.d.querySelector('[data-simp="grupo"]').click();
    assert.equal(a.run("S.ajustes.simProva.atual.itens.length"), 25); assert.equal(a.run("S.ajustes.simProva.atual.limite"), 4500);
    assert.match(a.d.querySelector(".simp-onde").textContent, /^Grupo II · /);
    const gab = a.run("simpQuestao(S.ajustes.simProva.atual.itens[0][0]).q.gabarito"), errada = gab === "A" ? "B" : "A";
    a.d.querySelector(`[data-simp-alt="${errada}"]`).click();
    assert.ok(a.d.querySelector(".opt.right") && a.d.querySelector(".opt.wrong")); assert.match(a.d.querySelector(".pv-res.no").textContent, new RegExp(`Gabarito: ${gab}`));
    assert.ok([...a.d.querySelectorAll("[data-simp-alt]")].every(b => b.disabled), "no treino a resposta trava");
    assert.ok(a.d.querySelector('[data-simp-ir="0"]').classList.contains("no"));
    // app reaberto no meio da prova (relógio "correndo" gravado): volta pausado, sem contar o tempo fora
    a.run("_simpAberta = false; S.ajustes.simProva.atual.gasto = 100; S.ajustes.simProva.atual.desde = Date.now() - 9e6; renderSimProva()");
    assert.match(a.d.querySelector("#main h2").textContent, /pausado/); assert.equal(a.run("S.ajustes.simProva.atual.gasto"), 100);
    a.d.querySelector("#simpRetomar").click();
    // faltando 1 segundo: o relógio entrega sozinho
    a.run("S.ajustes.simProva.atual.gasto = S.ajustes.simProva.atual.limite - 1; S.ajustes.simProva.atual.desde = Date.now(); renderSimProva()");
    await a.espera(2300);
    assert.equal(a.run("S.ajustes.simProva.atual"), null);
    assert.match(a.d.querySelector("#main h2").textContent, /Resultado do simulado/); assert.match(a.d.querySelector("#main .sub").textContent, /Um grupo \(treino\)/);
    assert.equal(a.run("S.ajustes.simProva.hist[0].fb"), true);
    a.d.querySelector("#simpNovo").click();
    assert.equal(a.d.querySelector(".simp-ultimo"), null, "treino e grupo isolado não entram na evolução da nota");
  } finally { a.close(); }
});

test("sincronização soma o histórico e as questões vistas dos dois aparelhos", () => {
  const a = abrir();
  try {
    const r = a.json(`mesclar({ cards: {}, logs: {}, ajustes: { atualizadoEm: 2, simProva: { hist: [{ em: 10, certas: 60, total: 100 }], vistas: ["a:1", "a:2"] } } }, { cards: {}, logs: {}, ajustes: { atualizadoEm: 1, simProva: { hist: [{ em: 5, certas: 55, total: 100 }, { em: 10, certas: 60, total: 100 }], vistas: ["a:2", "b:3"], atual: { id: 1 } } } }).ajustes.simProva`);
    assert.deepEqual(r.hist.map(h => h.em), [5, 10]); assert.deepEqual(r.vistas.sort(), ["a:1", "a:2", "b:3"]);
  } finally { a.close(); }
});
