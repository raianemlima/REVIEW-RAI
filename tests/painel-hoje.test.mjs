// Hoje como painel: barra de foco, roteiro do dia em linha do tempo, plano em um toque, próximo passo com as questões da
// matéria e três blocos (Biblioteca e Lei seca, Treinar e fixar, Análise do edital). O menu ganha legenda e trilha; o
// cabeçalho, busca, novidades e nível. Os três passos e os botões de sempre continuam no lugar.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), fsrs = html.slice(m0, html.indexOf("</script>", m0));
const modulos = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js", "organizacao.js"].map(f => ler("arquivos/" + f));
const navHtml = (html.match(/<nav class="tabs" role="tablist" id="tabs">[\s\S]*?<\/nav>/) || [])[0];
const topo = (html.match(/<header class="top">[\s\S]*?<\/header>/) || [])[0];
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
const lei = { id: "cf-dls", nome: "Constituição Federal", curto: "CF", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "G", itens: [{ a: "5", x: "Art. 5º Texto." }] }] };
const cartoes = [{ id: "k1", disc: "dc", tema: "T", tipo: "conceito", frente: "F", verso: "V", origem: "Fixture", inc: 1 }];

function ambiente({ comInterface = false } = {}) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${comInterface ? topo : '<header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span></header>'}${comInterface ? "" : navHtml}<main id="main"${comInterface ? ' class="wrap"' : ""}></main></body></html>`, { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.fetch = () => Promise.reject(Error("Rede bloqueada"));
  dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK=${JSON.stringify({ versao: "fixture", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes, leiseca: [lei], glossario: [{ t: "Termo", d: "Definição" }] })};`);
  run(fsrs); run(app);
  run('S.mode="local";S.ajustes.metaOn=false;S.ajustes.onboard=true;S.ajustes.minutos=60;S.ajustes.metaDiaria=20;ensureAj();globalThis.__toasts=[];toast=m=>__toasts.push(m);');
  modulos.forEach(run);
  if (comInterface) run(ler("arquivos/interface.js"));
  return { dom, run, d: dom.window.document, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => { try { run("clearInterval((window.__rdPomo||{}).t); simpPausar()"); } catch (e) {} dom.window.close(); } };
}

test("sem plano: o roteiro oferece montar o plano da DPE/RN em um toque, e o toque cria o cronograma e a data da prova", async () => {
  const a = ambiente();
  try {
    a.run('go("hoje")'); await tick();
    const guia = a.d.querySelector("#main > .hoje-guia.hd");
    assert.ok(guia, "o roteiro vira painel");
    assert.deepEqual([...guia.children].map(e => e.className.split(" ")[0]), ["hd-barra", "hd-roteiro", "hg-proximo", "hd-dia", "hd-paineis"]);
    assert.equal(guia.querySelector(".hd-roteiro h2").textContent, "Seu roteiro de hoje");
    assert.match(guia.querySelector(".hd-fase").textContent, /^Fase \d de 5 · /);
    const montar = guia.querySelector(".hd-montar");
    assert.match(montar.textContent, /Monte o plano da DPE RN 2026 em um toque/); assert.match(montar.textContent, /Prova em 04\/04(\/2027)? /);
    assert.equal(guia.querySelector(".hd-trilho"), null, "sem plano não há linha do tempo");
    // os três passos de sempre continuam lá, recolhidos, com o botão original da revisão
    assert.deepEqual([...guia.querySelectorAll(".hd-dia .hg-passo")].map(p => p.dataset.passo), ["1", "2", "3"]);
    assert.ok(guia.querySelector('.hd-dia [data-passo="2"] #start'));
    // 2 horas, só segunda, quarta e sexta
    guia.querySelector("#hdHoras").value = "2";
    for (const d of [2, 4, 6]) guia.querySelector(`[data-hd-dia="${d}"]`).click();
    assert.deepEqual([...guia.querySelectorAll('[data-hd-dia][aria-pressed="true"]')].map(b => b.dataset.hdDia), ["1", "3", "5"]);
    guia.querySelector("#hdMontar").click(); await tick();
    const p = a.json("S.ajustes.cronograma");
    assert.equal(p.ativo, true); assert.equal(p.conteudoId, "rn-2026"); assert.equal(p.horasSemana, 6); assert.deepEqual(p.dias, [1, 3, 5]);
    assert.equal(a.run("S.ajustes.prova"), "2027-04-04");
    assert.match(a.run("__toasts.join('|')"), /Plano montado: 2 h por dia, 3 dias por semana/);
    assert.equal(a.d.querySelector(".hd-montar"), null, "com o plano, o cartão de montar some");
    // sem nenhum dia marcado, avisa em vez de montar
    a.run('delete S.ajustes.cronograma; go("hoje")'); await tick();
    for (const b of a.d.querySelectorAll('[data-hd-dia][aria-pressed="true"]')) b.click();
    a.d.querySelector("#hdMontar").click();
    assert.match(a.d.querySelector("#hdMsg").textContent, /ao menos um dia/); assert.equal(a.run("S.ajustes.cronograma"), undefined);
  } finally { a.close(); }
});

test("com plano: linha do tempo dos assuntos, próximo passo com as questões da matéria e marcar como estudado avança o roteiro", async () => {
  const a = ambiente();
  try {
    a.run('window.DPE_PLANO_RAPIDO("rn-2026", { horasSemana: 21, dias: [1, 2, 3, 4, 5, 6, 7] }); go("hoje")'); await tick();
    const ag = a.json("window.DPE_AGENDA_HOJE()"), guia = a.d.querySelector(".hoje-guia.hd");
    const trilho = [...guia.querySelectorAll(".hd-trilho li")];
    assert.equal(trilho.length, ag.blocos.length + 2, "assuntos de hoje mais Revisão e Questões");
    assert.deepEqual(trilho.map(li => li.className), ["agora", ...ag.blocos.slice(1).map(() => ""), "", ""]);
    assert.deepEqual(trilho.slice(-2).map(li => li.querySelector(".hd-rot").textContent), ["Revisão", "Questões"]);
    assert.ok(!/^DIREITO|^Direito /.test(trilho[0].querySelector(".hd-rot").textContent), "nome curto da matéria: " + trilho[0].textContent);
    assert.ok([...guia.querySelectorAll(".hg-pills .pill")].some(x => /^⏱ \d+h\d\d planejadas$/.test(x.textContent)));
    const box = guia.querySelector(".hg-proximo");
    assert.equal(box.hidden, false); assert.match(box.querySelector("small").textContent, /^Próximo assunto · .+ · \d+ min$/);
    assert.equal(box.querySelector("b").textContent, ag.blocos[0].topico);
    assert.ok(box.querySelector("[data-hg-proximo]") && box.querySelector("[data-hg-marcar]"));
    assert.equal(guia.querySelector(".hd-dia").open, false, "com próximo passo, o dia inteiro fica recolhido");
    // 10 questões da matéria do assunto: abre o treino com gabarito
    const q = box.querySelector("[data-hd-q]"); assert.match(q.textContent, /^10 questões de /);
    q.click();
    assert.equal(a.run("S.tab"), "simprova"); assert.equal(a.run("S.ajustes.simProva.atual.tipo"), "materia");
    a.run('S.ajustes.simProva.atual = null; go("hoje")'); await tick();
    // marcar como estudado: o primeiro nó vira feito e o seguinte vira o de agora
    a.d.querySelector(".hg-proximo [data-hg-marcar]").click(); await tick();
    const depois = [...a.d.querySelectorAll(".hd-trilho li")].map(li => li.className);
    assert.equal(depois[0], "feito"); assert.equal(depois[1], ag.blocos.length > 1 ? "agora" : depois[1]);
    assert.match(a.d.querySelector(".hg-progresso").textContent, /^Hoje: 1 de /);
    // análise do edital conta o assunto marcado no grupo certo
    const cob = a.json("missaoCobertura()");
    assert.equal(cob.feitos, 1); assert.equal(cob.total, 289); assert.deepEqual(cob.grupos.map(g => g.total), [69, 61, 90, 69]);
    assert.match(a.d.querySelector('.hd-p[aria-label="Análise do edital"] .hd-sub').textContent, /1 de 289 assuntos estudados/);
    assert.equal(a.d.querySelectorAll(".hd-g").length, 4);
  } finally { a.close(); }
});

test("assuntos atrasados: o aviso fica à vista no roteiro, fora do dia recolhido, e leva ao replanejamento", async () => {
  const a = ambiente();
  try {
    a.run('window.DPE_PLANO_RAPIDO("rn-2026", { horasSemana: 21, dias: [1, 2, 3, 4, 5, 6, 7] }); { const c = S.ajustes.cronograma, d = new Date(c.inicio + "T12:00:00"); d.setDate(d.getDate() - 14); c.inicio = isoLocal(d); delete c.desdeDia; } go("hoje")'); await tick();
    const aviso = a.d.querySelectorAll("#crAtraso"); assert.equal(aviso.length, 1);
    assert.ok(aviso[0].closest(".hd-roteiro")); assert.equal(aviso[0].closest("details"), null);
    a.d.querySelector("#crIrReplano").click(); assert.ok(a.d.querySelector("#crReplanejar"));
  } finally { a.close(); }
});

test("os três blocos levam às telas reais; foco esconde o resto só no Hoje; cronômetro de 25 minutos liga e zera", async () => {
  const a = ambiente();
  try {
    a.run('go("hoje")'); await tick();
    const g = () => a.d.querySelector(".hoje-guia.hd");
    assert.deepEqual([...g().querySelectorAll(".hd-p")].map(p => p.getAttribute("aria-label")), ["Biblioteca e Lei seca", "Treinar e fixar", "Análise do edital"]);
    g().querySelector('[data-hd-lei="cf-dls"]').click();
    assert.equal(a.run("S.tab"), "leiseca"); assert.equal(a.run("S.lsDip"), "cf-dls");
    a.run('go("hoje")'); await tick();
    const campo = g().querySelector("#hdBusca input"); campo.value = "súmula vinculante 56";
    g().querySelector("#hdBusca").dispatchEvent(new a.dom.window.Event("submit", { bubbles: true, cancelable: true }));
    assert.equal(a.run("S.tab"), "busca"); assert.equal(a.run("S.buscaQ"), "súmula vinculante 56");
    a.run('go("hoje")'); await tick();
    g().querySelector('[data-hd-lib="gloss"]').click();
    assert.equal(a.run("S.tab"), "biblioteca"); assert.equal(a.run("S.libView"), "gloss");
    a.run('go("hoje")'); await tick();
    const tiles = [...g().querySelectorAll(".hd-tiles .hd-t")];
    assert.match(tiles[0].textContent, /Simulado no formato da prova/); assert.ok(tiles[0].classList.contains("destaque"));
    assert.ok(g().querySelector('[data-hd-modo="errados"]').disabled, "sem erros, o modo fica desligado e diz por quê");
    assert.match(g().querySelector('[data-hd-modo="errados"]').textContent, /Libera quando você errar/);
    tiles[0].click(); assert.equal(a.run("S.tab"), "simprova");
    a.run('go("hoje")'); await tick();
    // foco
    g().querySelector("#hdFoco").click();
    assert.equal(a.d.documentElement.dataset.rdFoco, "1"); assert.equal(g().querySelector("#hdFoco").getAttribute("aria-pressed"), "true");
    a.run('go("biblioteca")'); await tick();
    assert.equal(a.d.documentElement.dataset.rdFoco, undefined, "fora do Hoje o menu volta");
    a.run('go("hoje")'); await tick();
    assert.equal(a.d.documentElement.dataset.rdFoco, "1", "de volta ao Hoje, o foco continua ligado");
    g().querySelector("#hdFoco").click(); assert.equal(a.d.documentElement.dataset.rdFoco, undefined);
    // cronômetro
    const pomo = g().querySelector("#hdPomo");
    assert.equal(pomo.querySelector("b").textContent, "25:00"); assert.equal(pomo.getAttribute("aria-pressed"), "false");
    pomo.click(); assert.equal(pomo.getAttribute("aria-pressed"), "true");
    a.run("window.__rdPomo.fim = Date.now() + 600000"); a.run('go("hoje")'); await tick();
    assert.match(g().querySelector("#hdPomo b").textContent, /^(10:00|09:59)$/, "o cronômetro continua ao redesenhar a tela");
    g().querySelector("#hdPomoZero").click(); assert.equal(g().querySelector("#hdPomo b").textContent, "25:00");
    // CSS do painel só usa tokens
    const css = ler("arquivos/interface.css"), bloco = css.slice(css.indexOf("Hoje como painel (dezembro de 2026)"));
    assert.ok(bloco.length > 5000); assert.doesNotMatch(bloco, /#[0-9a-fA-F]{3,8}\b/, "nenhuma cor fixa no painel");
  } finally { a.close(); }
});

test("menu com legenda e trilha, e cabeçalho com concurso, busca, novidades e nível", async () => {
  const a = ambiente({ comInterface: true });
  try {
    for (let i = 0; i < 40 && a.d.documentElement.dataset.rdInterfaceReady !== "true"; i++) await tick(50);
    assert.equal(a.d.documentElement.dataset.rdInterfaceReady, "true");
    a.run('go("hoje")'); await tick();
    assert.equal(a.d.querySelector("#tab-hoje span").dataset.rdSub, "Roteiro do dia");
    assert.equal(a.d.querySelector("#tab-biblioteca span").dataset.rdSub, "1 cartão");
    assert.equal(a.d.querySelector("#tab-hoje span").textContent, "Hoje", "a legenda não muda o rótulo da aba");
    assert.match(a.d.querySelector("#rdSequencia").textContent, /\d+ dias? com estudo/);
    assert.match(a.d.querySelector("#rdLegenda").textContent, /^0% da meta de hoje · \d+ dias para a prova$/);
    assert.equal(a.d.querySelector("#rdTrilhaRot").textContent, "Sua trilha · DPE RN 2026");
    assert.equal(a.d.querySelector("#rdAnel").getAttribute("stroke-dasharray"), "0 100");
    assert.match(a.d.querySelector(".rd-page .rd-eyebrow").textContent, /^Concurso DPE RN 2026 · faltam \d+ dias$/);
    assert.equal(a.d.querySelector("#rdTitulo").textContent, "Hoje");
    assert.match(a.d.querySelector("#rdNivelN").textContent, /^Nível \d+$/);
    // o painel usa os glifos de linha do design system
    assert.ok(a.d.querySelector(".hd-barra svg.rd-glifo") && a.d.querySelector(".hd-p h3 svg.rd-glifo"));
    // busca do cabeçalho leva a pergunta à tela Pesquisar; o sino abre as Novidades
    const f = a.d.querySelector("#rdBusca"); f.querySelector("input").value = "art. 5 da CF";
    f.dispatchEvent(new a.dom.window.Event("submit", { bubbles: true, cancelable: true }));
    assert.equal(a.run("S.tab"), "busca"); assert.equal(a.run("S.buscaQ"), "art. 5 da CF"); assert.equal(a.d.querySelector("#rdTitulo").textContent, "Pesquisar");
    a.d.querySelector("#rdSino").click(); assert.equal(a.run("S.tab"), "novidades");
    a.d.querySelector("#rdNivel").click(); assert.equal(a.run("S.tab"), "estatisticas");
  } finally { a.close(); }
});

test("atalho Linha da banca: aparece só quando há estudo da banca do edital em uso e abre no Aprofundamento", async () => {
  const a = ambiente(), eb = (id, banca) => ({ id, banca, titulo: id, subtitulo: "", disc: "dc", grupo: "Linha da banca", atualizado: "2027-01-02", links: true, caps: [{ id: "c1", t: "Cap", md: "Texto" }] });
  try {
    a.run(`DECK.ebooks=${JSON.stringify([eb("b-dpu", "dpu-2026")])};go("hoje")`); await tick();
    assert.equal(a.d.querySelector("#hdBanca"), null, "o estudo da DPU não aparece com a DPE/RN em uso");
    a.run(`DECK.ebooks=${JSON.stringify([eb("b-dpu", "dpu-2026"), eb("b-rn", "rn-2026")])};go("hoje")`); await tick();
    a.d.querySelector("#hdBanca").click(); await tick();
    assert.deepEqual([a.run("S.tab"), a.run("S.libView"), a.run("S.ebId")], ["biblioteca", "ebooks", "b-rn"]);
    a.run('window.DPE_PLANO_RAPIDO("dpu-2026", { horasSemana: 21, dias: [1, 2, 3, 4, 5, 6, 7] }); go("hoje")'); await tick();
    a.d.querySelector("#hdBanca").click(); await tick();
    assert.equal(a.run("S.ebId"), "b-dpu", "com o plano da DPU em uso, abre o da DPU");
  } finally { a.close(); }
});
