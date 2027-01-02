// VII Concurso da DPU (Edital nº 1, de 30/12/2026): programa no catálogo, prioridade A/B/C, plano ao lado do da DPE/RN
// e simulado de certo ou errado com desconto.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), fsrs = html.slice(m0, html.indexOf("</script>", m0));
const fontes = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js"].map(f => ler("arquivos/" + f));
const catalogos = () => { const c = { window: {} }; vm.createContext(c); fontes.slice(0, 4).forEach(f => vm.runInContext(f, c)); return c.window; };

function abrir(ebooks = []) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [], ebooks })};`);
  run(fsrs); run(app); run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();"); fontes.forEach(run);
  return { d: dom.window.document, run, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => { run("simpPausar()"); dom.window.close(); } };
}
const plano = (a, id, h = 18) => assert.equal(a.run(`window.DPE_PLANO_RAPIDO("${id}", { horasSemana: ${h}, dias: [1,2,3,4,5,6] }).ok`), true);

test("programa: 25 matérias e 484 blocos com prioridade, item e página; 4 grupos de 50 itens", () => {
  const w = catalogos(), ed = w.DPE_CONTEUDOS_EDITAIS["dpu-2026"], pesos = w.DPE_PESOS_EDITAIS["dpu-2026"], ts = ed.disciplinas.flatMap(d => d.topicos);
  assert.equal(ed.disciplinas.length, 25); assert.equal(ts.length, 484);
  assert.deepEqual(["A", "B", "C"].map(p => ts.filter(t => t.prioridade === p).length), [192, 214, 78]);
  for (const t of ts) { assert.match(t.pagina, /DPU/); assert.match(t.pagina, /p\. \d+/); assert.ok(t.texto.length > 5, t.id); }
  assert.deepEqual(Array.from(pesos.grupos, g => g.valor), [50, 50, 50, 50]);
  const noGrupo = Array.from(pesos.grupos).flatMap(g => { const p = Object.values(g.partes); assert.equal(p.reduce((a, b) => a + b, 0), 50, g.label); return Object.keys(g.partes); });
  assert.deepEqual([...noGrupo].sort(), Array.from(ed.disciplinas, d => d.id).sort());
  // toda referência a outro edital existe
  const E = w.DPE_CONTEUDOS_EDITAIS;
  for (const r of ts.flatMap(t => Array.from(t.equiv || []))) { const [e, d, t] = r.split(":"); assert.ok(E[e]?.disciplinas.find(x => x.id === d)?.topicos.some(x => x.id === t), r); }
  assert.deepEqual(JSON.parse(JSON.stringify(ed.disciplinas)), JSON.parse(ler("ferramentas/conteudo/dados/dpu/dpu-2026.json")).disciplinas.map(({ parte, topicos, ...d }) => ({ ...d, topicos: topicos.map(({ item, ...t }) => t) })), "o catálogo é o que o extrator gerou");
});

test("replanejar: todos os A entram antes de sobrar vaga para B, e C só depois de B", () => {
  const w = catalogos(), ds = Array.from(w.DPE_CONTEUDOS_EDITAIS["dpu-2026"].disciplinas), pri = {};
  ds.forEach(d => d.topicos.forEach(t => { pri[d.id + ":" + t.id] = t.prioridade; }));
  const p = h => ({ v: 2, editalId: "dpu-2026", conteudoId: "dpu-2026", subjects: ds.map(d => d.id), pesos: Object.fromEntries(ds.map(d => [d.id, 4])), horasSemana: h, dias: [1, 2, 3, 4, 5, 6], blocoMin: 40, revisaoMin: 20, inicio: "2026-12-28" });
  const fora = h => { const r = w.DPE_CRONOGRAMA_MOTOR.replanejar(p(h), { hoje: "2027-01-02", prova: "2027-03-14", feito: () => false }); return new Set(Array.from(r.fora, k => pri[k])); };
  assert.ok(!fora(18).has("A"), "com 18 h, nenhum A fica fora"); assert.ok(!fora(28).has("A") && !fora(28).has("B"), "com 28 h, só C fica fora");
});

test("dois concursos: ativar a DPU guarda o plano da DPE/RN, e a troca devolve cada um com o que foi estudado", () => {
  const a = abrir(); try {
    plano(a, "rn-2026", 12); a.run('S.ajustes.cronogramaProgresso = { "rn-2026:direito_civil:x": { concluido: true, em: 1 } }');
    const rn = a.json("S.ajustes.cronograma");
    assert.equal(a.run("editalPadrao()"), "rn-2026");
    plano(a, "dpu-2026");
    assert.equal(a.run("S.ajustes.cronograma.conteudoId"), "dpu-2026"); assert.equal(a.run("editalPadrao()"), "dpu-2026");
    assert.deepEqual(a.json('S.ajustes.cronogramasGuardados["rn-2026"]'), rn, "guardado inteiro");
    assert.equal(a.run('provaDoEdital("dpu-2026") || PROVAS_PREVISTAS["dpu-2026"]'), "2027-03-14");
    a.run('go("cronograma")'); assert.match(a.d.querySelector("#crPlanos").textContent, /DPE\/RN[\s\S]*12 h\/semana · 1 assunto estudado/);
    a.d.querySelector('[data-cr-retomar="rn-2026"]').click();
    assert.equal(a.run("S.ajustes.cronograma.conteudoId"), "rn-2026"); assert.equal(a.run("S.ajustes.cronograma.horasSemana"), 12);
    assert.equal(a.run('S.ajustes.cronogramasGuardados["dpu-2026"].horasSemana'), 18); assert.equal(a.run('Object.keys(S.ajustes.cronogramaProgresso).length'), 1);
  } finally { a.close(); }
});

test("duas provas: DPE/RN principal com 5 dias, DPU com 2 dias e só os A que a DPE/RN não cobre; o Hoje oferece a troca do dia", () => {
  const a = abrir(); try {
    plano(a, "rn-2026", 12); a.run('S.ajustes.cronogramaProgresso = { "rn-2026:direito_civil:d007_t001": { concluido: true, em: 1 } }');
    const r = a.json('window.DPE_PLANO_DUPLO({ principal: "rn-2026", segundo: "dpu-2026", horasDia: 3, diasSegundo: [2, 6], revisaoMin: 20 })'); assert.equal(r.ok, true);
    const todos = a.json("({ ...S.ajustes.cronogramasGuardados, [S.ajustes.cronograma.conteudoId]: S.ajustes.cronograma })"), rn = todos["rn-2026"], dpu = todos["dpu-2026"];
    assert.deepEqual([rn.horasSemana, rn.dias, dpu.horasSemana, dpu.dias], [15, [1, 3, 4, 5, 7], 6, [2, 6]]);
    assert.ok(rn.replano && dpu.replano, "os dois já distribuídos até a prova"); assert.equal(a.run("Object.keys(S.ajustes.cronogramaProgresso).length"), 1);
    const T = a.json('Object.fromEntries(window.DPE_CONTEUDOS_EDITAIS["dpu-2026"].disciplinas.flatMap(d => d.topicos.map(t => [d.id + ":" + t.id, t])))');
    const sel = Object.entries(dpu.topicosSelecionados).flatMap(([d, ts]) => ts.map(t => T[d + ":" + t]));
    assert.equal(sel.length, 109); assert.ok(sel.every(t => t.prioridade === "A" && !(t.equiv || []).some(x => x.startsWith("rn-2026:"))));
    assert.ok(!dpu.subjects.includes("direito_civil"), "Civil da DPU é coberto pela DPE/RN");
    // em dia da outra prova, o Hoje oferece a troca
    const dia = a.run("(dayToDate(today()).getDay() || 7)"), doDia = [2, 6].includes(dia) ? "dpu-2026" : "rn-2026";
    assert.equal(a.run("S.ajustes.cronograma.conteudoId"), doDia); assert.equal(a.json("window.DPE_PLANO_DO_DIA()"), null);
    a.run(`window.DPE_RETOMAR_PLANO("${doDia === "rn-2026" ? "dpu-2026" : "rn-2026"}")`); assert.equal(a.json("window.DPE_PLANO_DO_DIA()").id, doDia);
    // pela tela
    a.run('go("cronograma")'); a.d.querySelectorAll("[data-cr-duas-dia]").forEach(x => { x.checked = false; }); a.d.querySelector("#crDuasMontar").click();
    assert.match(a.d.querySelector("#crDuasMsg").textContent, /ao menos um dia para cada/);
    a.d.querySelector('[data-cr-duas-dia="3"]').checked = true; a.d.querySelector("#crDuasMontar").click();
    assert.deepEqual(a.json('({ ...S.ajustes.cronogramasGuardados, [S.ajustes.cronograma.conteudoId]: S.ajustes.cronograma })["dpu-2026"].dias'), [3]);
  } finally { a.close(); }
});

test("sincronizar aparelhos com planos diferentes mantém os dois", () => {
  const a = abrir(); try {
    plano(a, "rn-2026"); a.run("const copia = JSON.parse(JSON.stringify(S.ajustes))"); plano(a, "dpu-2026"); a.run("S.ajustes.cronograma.atualizadoEm += 1000");
    a.run("instalarTeste = typeof mesclar; if (!window.__cronogramaInstalado) go('hoje')");
    const out = a.json("mesclar({ srs: {}, ajustes: S.ajustes, log: [], editados: {} }, { srs: {}, ajustes: copia, log: [], editados: {} }).ajustes");
    assert.deepEqual([out.cronograma.conteudoId, ...Object.keys(out.cronogramasGuardados || {})].sort(), ["dpu-2026", "rn-2026"]);
  } finally { a.close(); }
});

test("bloco do dia mostra a prioridade, aproveita o resumo do tema equivalente e avisa o que já foi estudado pelo RN", () => {
  const a = abrir(); try {
    a.run('go("cronograma")'); const sel = a.d.querySelector("#crEdital"); sel.value = "dpu-2026"; sel.dispatchEvent(new a.d.defaultView.Event("change", { bubbles: true }));
    assert.ok(a.d.querySelector(".cr-pri"), "prioridade no bloco");
    const marcados = () => a.d.querySelectorAll("[data-cr-topico]:checked").length, todos = marcados();
    a.d.querySelector('[data-cr-pri="A"]').click(); assert.equal(todos, 484); assert.equal(marcados(), 192);
    a.d.querySelector('[data-cr-pri="ABC"]').click(); assert.equal(marcados(), 484);
    // marca pelo RN o equivalente do primeiro bloco da DPU que tem equivalente
    const refs = a.json('window.DPE_CONTEUDOS_EDITAIS["dpu-2026"].disciplinas.flatMap(d => d.topicos.flatMap(t => t.equiv || [])).filter(r => r.startsWith("rn-2026"))');
    plano(a, "dpu-2026", 30); a.run(`S.ajustes.cronogramaProgresso = Object.fromEntries(${JSON.stringify(refs)}.map(r => [r, { concluido: true, em: 1 }])); delete S.cronogramaDraft; go("cronograma")`);
    assert.match(a.d.querySelector("[data-cr-ja]").textContent, /equivalente no plano da DPE\/RN/);
  } finally { a.close(); }
});

test("simulado da DPU: certo ou errado, 1,5 min por item, erro anula acerto, branco vale zero", () => {
  const a = abrir(); try {
    assert.equal(a.run("simpCE(simpEstrutura())"), false, "sem o plano da DPU, segue a múltipla escolha");
    plano(a, "dpu-2026"); const e = a.json("simpEstrutura()");
    assert.equal(e.id, "dpu-2026"); assert.equal(e.total, 200);
    a.run('go("simprova")'); assert.match(a.d.querySelector("#simpSemBanco").textContent, /Direito do Trabalho/);
    a.run('simpIniciar("completa")');
    const at = a.json("S.ajustes.simProva.atual"); assert.equal(at.limite, at.itens.length * 90); assert.equal(new Set(at.itens.map(i => i[0])).size, at.itens.length);
    assert.ok(at.itens.length >= 180, `só ${at.itens.length} itens`);
    const certos = a.json("S.ajustes.simProva.atual.itens.map(i => simpGab(i, simpQuestao(i[0]).q))");
    assert.ok(Math.abs(certos.filter(x => x === "C").length - certos.length / 2) <= 1);
    // 100 certas, 20 erradas, resto em branco
    a.run("S.ajustes.simProva.atual.itens.forEach((i, n) => { const g = simpGab(i, simpQuestao(i[0]).q); if (n < 100) S.ajustes.simProva.atual.r[n] = g; else if (n < 120) S.ajustes.simProva.atual.r[n] = g === 'C' ? 'E' : 'C'; }); simpEntregar()");
    const h = a.json("S.ajustes.simProva.hist.at(-1)"); assert.deepEqual([h.certas, h.total - h.certas - h.brancos, h.ce], [100, 20, 1]);
    assert.equal(a.run("simpNotaH(S.ajustes.simProva.hist.at(-1))"), (100 * 80 / h.total).toFixed(2).replace(".", ","));
    assert.match(a.d.querySelector(".simp-nota").textContent, /pontos líquidos/);
    plano(a, "rn-2026"); a.run('S.simpVer = false; go("simprova")'); assert.equal(a.d.querySelector(".simp-ultimo"), null, "a nota da DPU não entra na evolução da DPE/RN");
  } finally { a.close(); }
});

test("e-books do Grupo IV: o script liga cada assunto do edital a um capítulo e recusa assunto faltando", async () => {
  const { mkdtempSync, writeFileSync, readFileSync: ler } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join, dirname } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const { spawnSync } = await import("node:child_process");
  const { PYTHON } = await import("./python.mjs");
  const raiz = join(dirname(fileURLToPath(import.meta.url)), ".."), pasta = mkdtempSync(join(tmpdir(), "grupo-iv-"));
  const edital = JSON.parse(ler(join(raiz, "ferramentas/conteudo/dados/dpu/dpu-2026.json"), "utf8"));
  const livros = { "1-internacional": "direito_internacional", "2-filosofia": "filosofia_do_direito", "3-sociologia": "sociologia_juridica", "4-politica": "ciencia_politica", "5-etnico": "relacoes_etnico_raciais", "6-vulneraveis": "populacoes_vulneraveis" };
  const topicos = id => edital.disciplinas.find(d => d.id === id).topicos;
  const escreve = (arq, ts) => writeFileSync(join(pasta, arq + ".md"), ts.map(t => `@@ ${t.id} | ${t.titulo}\n## Ideia central\n\nTexto fictício.\n`).join("\n"));
  for (const [arq, id] of Object.entries(livros)) escreve(arq, topicos(id));
  const roda = () => spawnSync(PYTHON, [join(raiz, "ferramentas/conteudo/dpu/montar_ebooks_grupo_iv.py"), pasta, join(pasta, "saida")], { encoding: "utf8" });
  const ok = roda();
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /65 assuntos/);
  const e = JSON.parse(ler(join(pasta, "saida/dpu-direito-internacional.json"), "utf8"));
  topicos("direito_internacional").forEach((t, i) => assert.deepEqual(e.editais["dpu-2026"][t.id], [i, 0, 1]));
  escreve("2-filosofia", topicos("filosofia_do_direito").slice(1));
  const falta = roda();
  assert.notEqual(falta.status, 0);
  assert.match(falta.stderr, /faltam/);
});
