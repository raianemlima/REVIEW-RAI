// Replanejar os dias perdidos: os assuntos não estudados voltam para os dias que faltam até a prova, por peso.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const motorFonte = ler("arquivos/cronograma-motor.js");
const lista = x => Array.from(x);

// ---- motor: três matérias fictícias com 10, 6 e 4 assuntos; 5 blocos de 60 min por semana, de segunda a sexta ----
const TAM = { a: 10, b: 6, c: 4 };
const EDITAL = { disciplinas: Object.entries(TAM).map(([id, n]) => ({ id, nome: "Matéria " + id, topicos: Array.from({ length: n }, (_, i) => ({ id: "t" + i, titulo: `Assunto ${id}${i}` })) })) };
const motor = () => { const window = { DPE_CONTEUDOS_EDITAIS: { x: EDITAL } }; vm.runInNewContext(motorFonte, { window }); return window.DPE_CRONOGRAMA_MOTOR; };
const plano = (extra = {}) => ({ v: 2, editalId: "x", conteudoId: "x", subjects: ["a", "b", "c"], pesos: { a: 20, b: 50, c: 30 }, horasSemana: 5, dias: [1, 2, 3, 4, 5], blocoMin: 60, inicio: "2026-12-07", ...extra });
const feitos = (...ks) => k => ks.includes(k);
const nada = () => false;
const refs = (m, p, w) => lista(m.gerarAgenda(p, w).dias.flatMap(d => d.blocos.filter(b => b.disciplinaId).map(b => b.disciplinaId + ":" + b.topicoId)));

test("atrasados: o que passou sem ser marcado como estudado; hoje ainda não é atraso", () => {
  const m = motor(), p = plano(), [seg, ter, qua] = refs(m, p, 0);
  assert.deepEqual(lista(m.atrasados(p, "2026-12-09", nada)), [seg, ter]);
  assert.deepEqual(lista(m.atrasados(p, "2026-12-10", feitos(ter))), [seg, qua]);
  assert.deepEqual(lista(m.atrasados(p, "2026-12-07", nada)), []);
});

test("atrasados: os dias da semana anteriores à ativação do plano não contam", () => {
  const m = motor(), p = plano({ desdeDia: "2026-12-09" });
  assert.deepEqual(lista(m.atrasados(p, "2026-12-10", nada)), [refs(m, p, 0)[2]]);
});

test("replanejar: quando tudo cabe, cada assunto pendente aparece uma vez até a véspera e o estudado não volta", () => {
  const m = motor(), p = plano(), ok = feitos("a:t0", "b:t0");
  const r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: ok });
  assert.equal(r.pendentes, 18); assert.equal(r.vagas, 25); assert.equal(r.fora.length, 0);
  const novo = r.plano, vistos = [];
  for (let w = 3; w < 8; w++) for (const d of m.gerarAgenda(novo, w).dias) for (const b of d.blocos) if (b.tipo === "estudo") vistos.push(b.disciplinaId + ":" + b.topicoId);
  assert.equal(vistos.length, 18); assert.equal(new Set(vistos).size, 18);
  assert.ok(!vistos.includes("a:t0") && !vistos.includes("b:t0"));
});

test("replanejar: as vagas que sobram viram revisita e o tempo da semana não muda", () => {
  const m = motor(), p = plano(), r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: nada });
  const a = m.gerarAgenda(r.plano, 7), tipos = a.dias.flatMap(d => d.blocos.map(b => b.tipo));
  assert.equal(a.totalMin, 300); assert.deepEqual(lista(tipos), Array(5).fill("revisita"));
});

test("replanejar: sem espaço para tudo, reparte as vagas por peso e devolve o que não cabe", () => {
  const m = motor(), p = plano(), r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-01-11", feito: nada });
  assert.equal(r.vagas, 10); assert.equal(r.fora.length, 10);
  const n = id => r.plano.replano.fila.filter(k => k.startsWith(id + ":")).length;
  assert.deepEqual([n("a"), n("b"), n("c")], [2, 5, 3]);
  assert.equal(new Set([...r.plano.replano.fila, ...r.fora]).size, 20, "nenhum assunto some");
});

test("replanejar: a matéria que se esgota cede as vagas às outras, e toda matéria com peso entra", () => {
  const m = motor(), p = plano({ pesos: { a: 1, b: 9, c: 90 } });
  const r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-01-11", feito: nada });
  const n = id => r.plano.replano.fila.filter(k => k.startsWith(id + ":")).length;
  assert.equal(n("a") + n("b") + n("c"), 10); assert.equal(n("c"), 4); assert.ok(n("a") >= 1); assert.ok(n("b") > n("a"));
});

test("replanejar: respeita matérias, percentual zero e assuntos desmarcados", () => {
  const m = motor(), p = plano({ subjects: ["a", "b"], pesos: { a: 100, b: 0 }, topicosSelecionados: { a: ["t1", "t2"] } });
  const r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: nada });
  assert.deepEqual(lista(r.plano.replano.fila), ["a:t1", "a:t2"]);
});

test("replanejar: os dias que já passaram ficam como estavam e o atraso zera", () => {
  const m = motor(), p = plano(), r = m.replanejar(p, { hoje: "2026-12-30", prova: "2027-02-01", feito: nada }), novo = r.plano;
  for (const w of [0, 1, 2]) assert.deepEqual(refs(m, novo, w), refs(m, p, w));
  assert.deepEqual(refs(m, novo, 3).slice(0, 2), refs(m, p, 3).slice(0, 2));
  assert.equal(m.atrasados(p, "2026-12-30", nada).length > 0, true);
  assert.equal(m.atrasados(novo, "2026-12-30", nada).length, 0);
  assert.deepEqual(lista(m.atrasados(novo, "2026-12-31", nada)), [r.plano.replano.fila[0]], "novo dia perdido volta a contar");
});

test("replanejar: com assunto de hoje já estudado, hoje não muda e a fila começa amanhã sem repetir o que é de hoje", () => {
  const m = motor(), p = plano({ horasSemana: 10 }), hoje = refs(m, p, 3).slice(0, 2);
  const r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: feitos(hoje[0]) }), novo = r.plano;
  assert.equal(r.plano.replano.desde, "2026-12-29");
  assert.deepEqual(refs(m, novo, 3).slice(0, 2), hoje);
  assert.ok(!r.plano.replano.fila.includes(hoje[1]) && !r.fora.includes(hoje[1]));
  assert.deepEqual(lista(m.atrasados(novo, "2026-12-29", feitos(hoje[0]))), [hoje[1]], "se hoje não for cumprido, amanhã vira atraso");
});

test("replanejar: trocar o assunto de um bloco troca os dois de lugar, sem perder nenhum", () => {
  const m = motor(), p = plano(), r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: nada }), base = r.plano;
  const fila = r.plano.replano.fila, i = fila.findIndex(k => k.startsWith("a:")), alvo = fila.filter(k => k.startsWith("a:"))[2], j = fila.indexOf(alvo);
  const b = m.gerarAgenda(base, 3).dias.flatMap(d => d.blocos)[i], novo = { ...base, escolhas: { [b.id]: alvo.split(":")[1] } };
  const seq = [3, 4, 5, 6, 7].flatMap(w => refs(m, novo, w));
  assert.equal(seq[i], alvo); assert.equal(seq[j], fila[i]);
});

test("replanejar: prova passada, hoje ou sem data não gera plano", () => {
  const m = motor();
  for (const prova of ["2026-12-20", "2026-12-28", "", undefined]) assert.equal(m.replanejar(plano(), { hoje: "2026-12-28", prova, feito: nada }), null);
});

test("replanejar: a troca antiga de um bloco futuro não desloca a fila nova", () => {
  const m = motor(), p = plano({ escolhas: { "w0-d1-b0": "t1", "w4-d1-b0": "t3" } });
  const r = m.replanejar(p, { hoje: "2026-12-28", prova: "2027-02-01", feito: nada });
  assert.deepEqual({ ...r.plano.escolhas }, { "w0-d1-b0": "t1" });
});

test("replanejar de novo: o que já passou fica registrado como foi, mesmo se as horas mudarem", () => {
  const m = motor(), um = m.replanejar(plano(), { hoje: "2026-12-28", prova: "2027-02-01", feito: nada }).plano, semana3 = refs(m, um, 3);
  const mais = { ...um, horasSemana: 10 };
  const dois = m.replanejar(mais, { hoje: "2027-01-01", prova: "2027-02-01", feito: feitos(semana3[0], semana3[4]), anterior: um }).plano;
  assert.equal(dois.replano.desde, "2027-01-02");
  const porDia = m.gerarAgenda(dois, 3).dias.map(d => d.blocos[0] && d.blocos[0].disciplinaId + ":" + d.blocos[0].topicoId).slice(0, 5);
  assert.deepEqual(lista(porDia), semana3);
  assert.ok(!dois.replano.fila.includes(semana3[0]) && dois.replano.fila.includes(semana3[1]));
});

test("replanejar: prova além das 52 semanas do plano recomeça a contagem nesta semana", () => {
  const m = motor(), r = m.replanejar(plano({ inicio: "2026-01-05" }), { hoje: "2026-12-30", prova: "2027-02-01", feito: nada });
  assert.equal(r.plano.inicio, "2026-12-28"); assert.equal(r.fora.length, 0);
  assert.equal(refs(m, r.plano, 0)[2], r.plano.replano.fila[0]);
});

test("horas para caber: menor carga semanal que comporta todos os pendentes", () => {
  const m = motor(), p = plano(), h = m.horasParaCaber(p, { hoje: "2026-12-28", prova: "2027-01-11", feito: nada });
  const vagas = horasSemana => m.replanejar({ ...p, horasSemana }, { hoje: "2026-12-28", prova: "2027-01-11", feito: nada }).fora.length;
  assert.equal(vagas(h), 0); assert.ok(vagas(h - 0.5) > 0);
  assert.equal(m.horasParaCaber(p, { hoje: "2026-12-28", prova: "2026-12-29", feito: nada }), null, "um dia não comporta 20 assuntos");
});

// ---- tela: o app de verdade no jsdom, com o edital da DPE/RN e um plano começado há três semanas ----
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const fsrs = html.slice(html.indexOf("// Motor de revisão:"), html.indexOf("</script>", html.indexOf("// Motor de revisão:")));
const fontes = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js"].map(f => ler("arquivos/" + f));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const agoraApp = () => new Date(Date.now() - 4 * 3600000);   // o dia do app vira às 4h
const emDias = n => { const d = agoraApp(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const segunda = semanas => emDias(-((agoraApp().getDay() + 6) % 7) - 7 * semanas);
function ambiente({ horas = 15, prova = emDias(70), semanas = 3 } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only" });
  dom.window.scrollTo = () => {}; dom.window.fetch = () => { throw Error("Rede bloqueada"); };
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run('const DECK={versao:"fixture",disciplinas:[{id:"dc",nome:"Direito Constitucional",curto:"Constitucional",peso:1}],cartoes:[]};');
  run(fsrs); run(app); run('S.mode="local";S.ajustes.metaOn=false;S.ajustes.onboard=true;ensureAj();'); fontes.forEach(run);
  run(`window.DPE_PLANO_RAPIDO("rn-2026",{horasSemana:${horas},dias:[1,2,3,4,5,6,7]});S.ajustes.prova=${JSON.stringify(prova)};`);
  if (semanas) run(`S.ajustes.cronograma.inicio="${segunda(semanas)}";delete S.ajustes.cronograma.desdeDia;`);
  const d = dom.window.document, abrir = aba => run(`delete S.cronogramaDraft;go("${aba}")`);
  const salvar = () => d.querySelector("#crForm").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  return { dom, d, run, abrir, salvar, texto: s => d.querySelector(s)?.textContent || "", plano: () => JSON.parse(run("JSON.stringify(S.ajustes.cronograma)")), close: () => dom.window.close() };
}

test("tela: o botão redistribui os atrasados e preserva os assuntos estudados e a revisão dos cartões", () => {
  const a = ambiente(); try {
    a.run('S.ajustes.cronogramaProgresso={["rn-2026:direito_civil:"+window.DPE_CONTEUDOS_EDITAIS["rn-2026"].disciplinas.find(d=>d.id==="direito_civil").topicos[0].id]:{concluido:true,em:5}};S.cards.x={reps:3,last:1,due:2};');
    const antes = a.run("JSON.stringify([S.ajustes.cronogramaProgresso,S.cards])");
    a.abrir("cronograma"); assert.match(a.texto("#crReplano"), /\d+ assuntos atrasados/);
    a.d.querySelector("#crReplanejar").click();
    assert.match(a.texto("#crReplano"), /Nenhum assunto atrasado/);
    assert.ok(a.plano().replano.fila.length > 100);
    assert.equal(a.run("JSON.stringify([S.ajustes.cronogramaProgresso,S.cards])"), antes);
  } finally { a.close(); }
});

test("tela: avisa o que não cabe, com a lista dos assuntos e as horas que resolveriam", () => {
  const a = ambiente({ horas: 5 }); try {
    a.abrir("cronograma"); a.d.querySelector("#crReplanejar").click();
    const t = a.texto("#crReplano"), n = Number(t.match(/(\d+) assuntos não cabem/)[1]);
    assert.equal(a.d.querySelectorAll("#crReplano [data-cr-fora]").length, n);
    assert.match(t, /cerca de [\d,]+ h por semana/);
  } finally { a.close(); }
});

test("tela: o Hoje avisa do atraso e leva ao replanejamento; depois o aviso some", () => {
  const a = ambiente(); try {
    a.abrir("hoje"); assert.match(a.texto("#crAtraso"), /atrasados/);
    a.d.querySelector("#crIrReplano").click(); a.d.querySelector("#crReplanejar").click();
    a.abrir("hoje"); assert.equal(a.d.querySelector("#crAtraso"), null);
  } finally { a.close(); }
});

test("tela: plano recém-ativado não nasce atrasado", () => {
  const a = ambiente({ semanas: 0 }); try {
    assert.equal(a.plano().desdeDia, emDias(0)); a.abrir("cronograma"); assert.match(a.texto("#crReplano"), /Nenhum assunto atrasado/);
  } finally { a.close(); }
});

test("tela: salvar sem mudar nada mantém a fila; mudar as horas redistribui de novo", () => {
  const a = ambiente({ horas: 5 }); try {
    a.abrir("cronograma"); a.d.querySelector("#crReplanejar").click(); const um = a.plano().replano;
    a.salvar(); assert.deepEqual(a.plano().replano, um);
    a.abrir("cronograma"); a.d.querySelector("#crHoras").value = "10"; a.salvar();
    assert.ok(a.plano().replano.fila.length > um.fila.length * 1.5);
  } finally { a.close(); }
});

test("tela: voltar ao rodízio comum desfaz o replanejamento; trocar de edital também", () => {
  const a = ambiente(); try {
    a.abrir("cronograma"); a.d.querySelector("#crReplanejar").click(); a.d.querySelector("#crReplanoDesfazer").click();
    assert.equal(a.plano().replano, undefined); assert.match(a.texto("#crReplano"), /assuntos atrasados/);
    a.d.querySelector("#crReplanejar").click(); const e = a.d.querySelector("#crEdital"); e.value = "ce-2022"; e.dispatchEvent(new a.dom.window.Event("change", { bubbles: true }));
    a.salvar(); assert.equal(a.plano().conteudoId, "ce-2022"); assert.equal(a.plano().replano, undefined);
  } finally { a.close(); }
});

test("tela: sem data de prova futura, pede a data em vez de replanejar", () => {
  const a = ambiente({ prova: "" }); try {
    a.run('S.ajustes.cronograma.conteudoId=S.ajustes.cronograma.editalId="ce-2022";'); a.abrir("cronograma");
    assert.equal(a.d.querySelector("#crReplanejar"), null); assert.match(a.texto("#crReplano"), /data da prova/);
  } finally { a.close(); }
});
