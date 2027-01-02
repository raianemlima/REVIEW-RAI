// Missão da prova (DPE/RN): fases datadas do plano, plano de estudo em um toque, agenda de hoje e a prática indicada
// (questões da matéria do dia e o simulado da semana conforme a fase).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const fontes = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js"].map(f => ler("arquivos/" + f));

function abrir() {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [], ebooks: [] })};`);
  run(motor); run(app); run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();"); fontes.forEach(run);
  return { d: dom.window.document, run, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => { run("simpPausar()"); dom.window.close(); } };
}

test("fases do plano da DPE/RN seguem as datas da página do plano, e os dias contam até a prova", () => {
  const a = abrir();
  try {
    const em = (y, m, d) => a.json(`missaoProva(new Date(${y}, ${m - 1}, ${d}))`);
    const hoje = em(2026, 12, 21);
    assert.equal(hoje.id, "rn-2026"); assert.equal(hoje.dias, 104); assert.equal(hoje.prova, "2027-04-04"); assert.equal(hoje.pagina, "plano-dpern-2027.html"); assert.equal(hoje.dataSalva, false);
    assert.deepEqual([hoje.fase.n, hoje.fase.total, hoje.fase.nome], [1, 5, "Diagnóstico e base"], "antes do início vale a primeira fase");
    assert.deepEqual([em(2027, 1, 10).fase.n, em(2027, 1, 11).fase.n, em(2027, 2, 21).fase.n, em(2027, 2, 22).fase.n, em(2027, 3, 22).fase.n, em(2027, 4, 3).fase.n], [1, 2, 2, 3, 4, 4]);
    assert.equal(em(2027, 1, 15).fase.nome, "Cobertura por grupos"); assert.match(em(2027, 1, 15).fase.ate, /^21\/02(\/2027)?$/, "o ano só aparece quando não é o corrente");
    assert.equal(em(2027, 4, 4).diaDaProva, true); assert.equal(em(2027, 4, 4).fase, null); assert.equal(em(2027, 4, 4).dias, 0);
    assert.equal(em(2027, 4, 10).fase.nome, "Discursivas"); assert.equal(em(2027, 6, 1).fase, null); assert.equal(em(2027, 6, 1).dias, -58);
    // as fases do app são as mesmas datas da página do plano
    const pagina = ler("plano-dpern-2027.html");
    for (const [ini, fim] of a.json('PLANOS_PROVA["rn-2026"].fases')) assert.ok(pagina.includes(`data-inicio="${ini}" data-fim="${fim}"`), `fase ${ini} a ${fim} na página do plano`);
    // data própria salva pela usuária vale no lugar da prevista
    a.run('S.ajustes.prova = "2027-04-11"');
    assert.equal(em(2026, 12, 21).dias, 111); assert.equal(em(2026, 12, 21).dataSalva, true);
    assert.equal(a.run("provaPrevista().data"), "2027-04-04");
  } finally { a.close(); }
});

test("plano em um toque: cria o cronograma da DPE/RN com as 12 matérias e a agenda de hoje traz os assuntos do dia", () => {
  const a = abrir();
  try {
    assert.equal(a.json("window.DPE_AGENDA_HOJE()").ativo, false);
    assert.deepEqual(a.json('window.DPE_PLANO_RAPIDO("xx-0000", { horasSemana: 10, dias: [1, 2, 3] })'), { ok: false, msg: "Este edital não tem o programa no catálogo." });
    assert.equal(a.json('window.DPE_PLANO_RAPIDO("rn-2026", { horasSemana: 1, dias: [1, 2, 3, 4, 5, 6, 7] })').ok, false, "menos de 15 minutos por dia não vira plano");
    assert.equal(a.run("S.ajustes.cronograma"), undefined);
    assert.deepEqual(a.json('window.DPE_PLANO_RAPIDO("rn-2026", { horasSemana: 19, dias: [1, 2, 3, 4, 5, 6, 7] })'), { ok: true });
    const p = a.json("S.ajustes.cronograma");
    assert.equal(p.ativo, true); assert.equal(p.v, 2); assert.equal(p.conteudoId, "rn-2026"); assert.equal(p.horasSemana, 19); assert.equal(p.subjects.length, 12); assert.deepEqual(p.dias, [1, 2, 3, 4, 5, 6, 7]);
    assert.ok(Math.abs(Object.values(p.pesos).reduce((x, y) => x + y, 0) - 100) < 0.01, "pesos sugeridos pelo edital somam 100");
    const ag = a.json("window.DPE_AGENDA_HOJE()");
    assert.equal(ag.ativo, true); assert.equal(ag.edital, "rn-2026"); assert.ok(ag.blocos.length >= 1 && ag.minutos > 100);
    for (const b of ag.blocos) { assert.ok(b.chave.startsWith("rn-2026:") && b.topico && b.nome && b.canonicais.length && b.minutos > 0); assert.equal(b.feito, false); }
    // marcar o assunto como estudado aparece na agenda
    a.run(`S.ajustes.cronogramaProgresso = { ${JSON.stringify(ag.blocos[0].chave)}: { concluido: true, em: 1 } }`);
    assert.equal(a.json("window.DPE_AGENDA_HOJE()").blocos[0].feito, true);
    // o Hoje passa a mostrar o assunto do dia
    a.run('go("hoje")');
    assert.ok(a.d.querySelector("#cronogramaHoje.cr-hoje-conteudo"));
  } finally { a.close(); }
});

test("prática indicada: questões da matéria do dia, simulado da semana conforme a fase e retomada do simulado aberto", () => {
  const a = abrir();
  try {
    const t = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
    assert.deepEqual(a.json(`missaoPratica(${t(2026, 12, 21)})`), { retomar: false, materia: null, semanal: "meia", motivo: "Diagnóstico: uma meia prova mostra seu nível em cada grupo." });
    a.run('window.DPE_PLANO_RAPIDO("rn-2026", { horasSemana: 19, dias: [1, 2, 3, 4, 5, 6, 7] })');
    const ag = a.json("window.DPE_AGENDA_HOJE()"), pr = a.json(`missaoPratica(${t(2026, 12, 21)})`);
    assert.equal(pr.materia.nome.toUpperCase(), ag.blocos[0].nome.toUpperCase(), "a matéria das questões é a do primeiro assunto pendente");
    assert.equal(a.run(`nomeMateria("PRINCÍPIOS INSTITUCIONAIS DA DEFENSORIA PÚBLICA")`), "Princípios Institucionais da Defensoria Pública"); assert.equal(a.run(`nomeMateria("Direito Civil")`), "Direito Civil");
    assert.equal(pr.materia.n, 10); assert.match(pr.materia.rotulo, /^Grupo (I|II|III|IV)$/);
    // 10 questões da matéria, com gabarito a cada uma, fora da evolução da nota
    a.run(`simpIniciarMateria(${pr.materia.gi}, ${pr.materia.mi})`);
    const atual = a.json("S.ajustes.simProva.atual");
    assert.equal(a.run("S.tab"), "simprova"); assert.equal(atual.tipo, "materia"); assert.equal(atual.fb, true); assert.equal(atual.itens.length, 10); assert.equal(atual.limite, 1800);
    assert.ok(atual.itens.every(([, gi, mi]) => gi === pr.materia.gi && mi === pr.materia.mi));
    assert.equal(a.json(`missaoPratica(${t(2026, 12, 21)})`).retomar, true);
    a.run("simpEntregar(false)");
    assert.match(a.d.querySelector("#main .sub").textContent, /Questões da matéria \(treino\)/);
    assert.equal(a.json(`missaoPratica(${t(2026, 12, 21)})`).semanal, "meia", "treino de matéria não substitui o diagnóstico");
    // com uma meia prova feita, o diagnóstico da fase 1 some; na fase 2 volta a cada semana; na fase 3 é a prova completa
    a.run(`S.ajustes.simProva.hist.push({ em: ${t(2026, 12, 22)}, tipo: "meia", total: 50, certas: 30, grupos: [] })`);
    assert.equal(a.json(`missaoPratica(${t(2026, 12, 23)})`).semanal, null);
    assert.equal(a.json(`missaoPratica(${t(2027, 1, 20)})`).semanal, "meia"); assert.match(a.json(`missaoPratica(${t(2027, 1, 20)})`).motivo, /cobertura dos quatro grupos/);
    a.run(`S.ajustes.simProva.hist.push({ em: ${t(2027, 1, 18)}, tipo: "meia", total: 50, certas: 33, grupos: [] })`);
    assert.equal(a.json(`missaoPratica(${t(2027, 1, 20)})`).semanal, null);
    assert.equal(a.json(`missaoPratica(${t(2027, 3, 1)})`).semanal, "completa");
    a.run(`S.ajustes.simProva.hist.push({ em: ${t(2027, 2, 27)}, tipo: "completa", total: 100, certas: 66, grupos: [] })`);
    assert.equal(a.json(`missaoPratica(${t(2027, 3, 1)})`).semanal, null); assert.equal(a.json(`missaoPratica(${t(2027, 3, 8)})`).semanal, "completa");
    assert.equal(a.json(`missaoPratica(${t(2027, 4, 20)})`).semanal, null, "na fase das discursivas não há simulado objetivo");
  } finally { a.close(); }
});
