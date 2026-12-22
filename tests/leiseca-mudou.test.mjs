// "Mudou desde que você leu": o artigo da Lei seca marcado como lido volta com aviso quando entra no app um julgado, uma
// tese ou uma súmula que o cita, ou quando uma súmula que o cita é cancelada. O índice (arquivos/citacoes) guarda a data de
// cada citação; recentes.json resume a mais recente por artigo; "Reli" renova a hora da leitura e o aviso some.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { chaveItem, indiceAnterior, dataEntrada, LIMITE, JANELA_RECENTES } from "../ferramentas/conteudo/citacoes/citacoes_lei.mjs";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const tick = (ms = 15) => new Promise(r => setTimeout(r, ms));
const hora = iso => new Date(iso + "T12:00:00").getTime();   // meio-dia local do dia dado

// ---------- gerador ----------
const inf = (i, d, x = "Tese fictícia " + i) => ({ s: "inf", h: `STJ · Info ${i} · ${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`, x, p: "REsp " + i, d, a: `stj-${d.slice(0, 4)}.json`, i });
const sum = (n, d, sit) => ({ s: "sum", h: `STJ · Súmula ${n} · 01/01/2000`, x: "Enunciado fictício " + n, d, a: "sumulas.json", i: n, ...(sit ? { sit } : {}) });

test("gerador: a data de entrada só existe para o que chegou depois, e nunca na primeira carga", () => {
  const hoje = "2027-01-10";
  // primeira carga da lei (sem índice anterior) e fonte que ainda não existia: vale a data de referência
  assert.equal(dataEntrada(inf(900, "2027-01-05"), "85", null, hoje), "");
  const soInf = indiceAnterior({ "85": [inf(890, "2026-11-01")] });
  assert.equal(dataEntrada(sum(700, "2026-12-01"), "85", soInf, hoje), "", "súmulas entrando pela primeira vez no índice não são novidade");
  // julgado recente que não estava no índice: entrou hoje
  assert.equal(dataEntrada(inf(900, "2027-01-05"), "85", soInf, hoje), hoje);
  // o que já estava continua como estava; a data de entrada gravada antes é mantida
  assert.equal(dataEntrada(inf(890, "2026-11-01"), "85", soInf, hoje), "");
  const comE = indiceAnterior({ "85": [{ ...inf(895, "2026-12-01"), e: "2026-12-20" }] });
  assert.equal(dataEntrada(inf(895, "2026-12-01"), "85", comE, hoje), "2026-12-20");
  // coleta de anos antigos não vira novidade
  assert.equal(dataEntrada(inf(500, "2015-03-01"), "85", soInf, hoje), "");
  // o índice antigo, sem o campo "d", reconhece as mesmas citações pela chave
  const { d, ...semData } = inf(890, "2026-11-01");
  assert.equal(chaveItem(semData), chaveItem(inf(890, "2026-11-01")));
});

test("gerador: lista cheia não confunde o que estava além do corte com novidade, e súmula cancelada entra como mudança", () => {
  const hoje = "2027-01-10";
  const cheia = Array.from({ length: LIMITE }, (_, i) => inf(880 + i, `2026-12-${String(10 + i).padStart(2, "0")}`));   // de 10/12 a 23/12
  const velho = indiceAnterior({ "5": cheia.map(({ d, ...r }) => r) });   // índice antigo: só o cabeçalho traz a data
  assert.equal(velho.corte.get("5"), "2026-12-10");
  assert.equal(dataEntrada(inf(870, "2026-12-05"), "5", velho, hoje), "", "mais antigo que o último da lista: já existia, só não cabia");
  assert.equal(dataEntrada(inf(870, "2026-12-10"), "5", velho, hoje), "", "empate com o último da lista também não é novidade");
  assert.equal(dataEntrada(inf(899, "2026-12-28"), "5", velho, hoje), hoje);
  // súmula que já estava no índice e foi cancelada desde a última geração
  const comSum = indiceAnterior({ "127": [sum(9, "2008-06-20")] });
  assert.equal(dataEntrada(sum(9, "2008-06-20", "cancelada"), "127", comSum, hoje), hoje);
  assert.equal(dataEntrada(sum(9, "2008-06-20"), "127", comSum, hoje), "", "sem mudança de situação, nada de novo");
  assert.notEqual(chaveItem(sum(9, "2008-06-20")), chaveItem(sum(9, "2008-06-20", "cancelada")));
  // súmula antiga e já cancelada que aparece agora (mudança no extrator, não no tribunal) não avisa
  assert.equal(dataEntrada(sum(61, "2018-05-07", "cancelada"), "127", comSum, hoje), "");
});

test("dados publicados: toda citação tem data, as súmulas entram por artigo e recentes.json resume a data mais recente", () => {
  const pasta = new URL("../arquivos/citacoes/", import.meta.url), rec = JSON.parse(ler("arquivos/citacoes/recentes.json")), indice = JSON.parse(ler("arquivos/citacoes/indice.json"));
  assert.match(rec.gerado, /^\d{4}-\d{2}-\d{2}$/); assert.equal(rec.gerado, indice.gerado);
  assert.equal(Math.round((Date.parse(rec.gerado) - Date.parse(rec.desde)) / 864e5), JANELA_RECENTES);
  let nSum = 0, nArt = 0;
  for (const f of readdirSync(pasta).filter(f => !["indice.json", "recentes.json"].includes(f))) {
    const lei = f.replace(/\.json$/, ""), dados = JSON.parse(readFileSync(new URL(f, pasta), "utf8"));
    for (const [art, l] of Object.entries(dados)) {
      let ultima = "";
      for (const c of l) {
        if (c.s !== "tes") assert.match(c.d, /^\d{4}-\d{2}-\d{2}$/, `${lei} art. ${art}: citação sem data`);
        if (c.e) assert.ok(c.e > c.d && c.e <= rec.gerado, `${lei} art. ${art}: data de entrada ${c.e}`);
        if (c.s === "sum") { nSum++; assert.match(c.h, /^ST[FJ] · Súmula( Vinculante)? \d+ · \d{2}\/\d{2}\/\d{4}$/); if (c.sit) assert.match(c.sit, /^(cancelada|superada|revogada|alterada)$/); }
        if ((c.e || c.d || "") > ultima) ultima = c.e || c.d;
      }
      const noResumo = (rec.leis[lei] || {})[art];
      if (ultima >= rec.desde) { assert.equal(noResumo, ultima, `${lei} art. ${art}: resumo`); nArt++; } else assert.equal(noResumo, undefined, `${lei} art. ${art}: fora da janela`);
    }
  }
  assert.equal(Object.values(rec.leis).reduce((n, l) => n + Object.keys(l).length, 0), nArt);
  assert.ok(nArt > 1000 && nSum >= 30, `${nArt} artigos recentes, ${nSum} súmulas por artigo`);
  // a Súmula Vinculante 9 (art. 127 da LEP) está no índice como cancelada
  const lep = JSON.parse(ler("arquivos/citacoes/lep.json"));
  assert.ok(lep["127"].some(c => c.s === "sum" && /Vinculante 9 /.test(c.h) && c.sit === "cancelada"));
  // o arquivo cabe no aparelho: é pedido na tela inicial
  assert.ok(ler("arquivos/citacoes/recentes.json").length < 80_000);
});

// ---------- app ----------
const cf = { id: "cf-dls", nome: "Constituição Federal", curto: "CF", disc: "dc", fonte: "Fixture", completa: true, grupos: [
  { nome: "Corpo", itens: [{ a: "5", x: "Art. 5º Todos são iguais perante a lei." }, { a: "134", x: "Art. 134. A Defensoria Pública é instituição permanente." }, { a: "200", x: "Art. 200. Texto fictício." }] },
  { nome: "ADCT", itens: [{ a: "5", x: "Art. 5º do ADCT. Texto fictício." }] }] };
const lep = { id: "lep", nome: "Lei de Execução Penal", curto: "LEP", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "Geral", itens: [{ a: "127", x: "Art. 127. Texto fictício." }] }] };
const citacoes = {
  cf: { "5": [
    { s: "inf", h: "STF · Info 1200 · 10/03/2026", x: "Tese nova do STF sobre o art. 5º, LXXIV, da CF.", p: "RE 1.234.567-RN", d: "2026-03-10", a: "stf-2026.json", i: 1200 },
    { s: "inf", h: "STJ · Info 880 · 02/12/2025", x: "Tese antiga do STJ sobre o art. 5º da CF.", p: "REsp 9.999", d: "2025-12-02", a: "stj-2025.json", i: 880 }],
    "134": [{ s: "inf", h: "STJ · Info 870 · 01/10/2025", x: "Tese coletada tarde sobre o art. 134 da CF.", p: "RMS 1", d: "2025-10-01", e: "2026-05-20", a: "stj-2025.json", i: 870 }] },
  lep: { "127": [{ s: "sum", h: "STF · Súmula Vinculante 9 · 20/06/2008", x: "O disposto no artigo 127 da Lei 7.210/1984 foi recebido pela ordem constitucional vigente.", d: "2008-06-20", e: "2027-02-01", a: "sumulas.json", i: 9, sit: "cancelada", o: "Cancelada pelo Plenário (fictício)." }] },
};
const recentes = { gerado: "2027-02-01", desde: "2025-02-01", leis: { cf: { "5": "2026-03-10", "134": "2026-05-20" }, lep: { "127": "2027-02-01" } } };

function abrir({ lidos, em = {}, aba = "leiseca", comHoje = false, rede = true } = {}) {
  const navHtml = (html.match(/<nav class="tabs" role="tablist" id="tabs">[\s\S]*?<\/nav>/) || [])[0];
  const dom = new JSDOM(`<!doctype html><html><head></head><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span></header>${comHoje ? navHtml : '<nav id="tabs"></nav>'}<main id="main"></main></body></html>`, { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {}; dom.window.confirm = () => true; dom.window.Element.prototype.scrollIntoView = function () { dom.window.__rolou = this.id; };
  dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
  const pedidos = [];
  dom.window.fetch = url => {
    pedidos.push(String(url)); if (!rede) return Promise.reject(Error("Rede bloqueada"));
    if (/citacoes\/recentes\.json$/.test(url)) return Promise.resolve({ ok: true, json: async () => recentes });
    const m = /arquivos\/citacoes\/([a-z0-9]+)\.json$/.exec(String(url));
    if (m) return Promise.resolve({ ok: !!citacoes[m[1]], json: async () => citacoes[m[1]] || {} });
    return Promise.reject(Error("Rede bloqueada"));
  };
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes: [{ id: "k1", disc: "dc", tema: "T", tipo: "conceito", frente: "F", verso: "V", origem: "Fixture", inc: 1 }], leiseca: [cf, lep] })};`);
  run(motor); run(app);
  run(`S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; S.ajustes.minutos = 60; S.ajustes.metaDiaria = 20; ensureAj(); globalThis.__toasts = []; toast = m => __toasts.push(m);`);
  run(`S.ajustes.lsLidos = ${JSON.stringify(lidos)}; S.ajustes.lsEm = ${JSON.stringify(em)};`);
  if (comHoje) ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js", "organizacao.js"].forEach(f => run(ler("arquivos/" + f)));
  run(`S.lsDip = "cf-dls"; S.lsGrp = 0; S.lsQ = ""; go(${JSON.stringify(aba)})`);
  return { d: dom.window.document, w: dom.window, run, pedidos, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => { try { run("clearInterval((window.__rdPomo||{}).t)"); } catch (e) {} dom.window.close(); } };
}
const LIDOS = ["cf-dls:0:5", "cf-dls:0:134", "cf-dls:0:200", "cf-dls:1:5", "lep:0:127"];
const EM = { "cf-dls:0:5": hora("2026-01-15"), "cf-dls:0:134": hora("2026-04-01"), "cf-dls:0:200": hora("2026-01-15"), "cf-dls:1:5": hora("2026-01-15"), "lep:0:127": hora("2027-01-05") };

test("o artigo lido antes de entrar um julgado ganha o aviso, com o que entrou; o lido depois, não", async () => {
  const a = abrir({ lidos: LIDOS, em: EM });
  try {
    await tick(); await tick();
    assert.equal(a.pedidos.filter(u => /recentes\.json$/.test(u)).length, 1, "o resumo é pedido uma vez");
    // painel no topo: três artigos (CF 5 e 134, LEP 127); o art. 5º do ADCT e o art. 200 ficam de fora
    const painel = a.d.querySelector(".ls-mud-painel");
    assert.match(painel.querySelector("h3").textContent, /Mudou desde que você leu\s*3/);
    assert.deepEqual([...painel.querySelectorAll("[data-ls-mud]")].map(b => b.dataset.lsMud).sort(), ["cf-dls:0:134", "cf-dls:0:5", "lep:0:127"]);
    assert.deepEqual([...painel.querySelectorAll(".ls-mud-lei > b")].map(b => b.textContent).sort(), ["CF", "LEP"]);
    // art. 5º: lido em 15/01/2026; só o Informativo de 10/03/2026 é novo, o de 02/12/2025 já existia
    const art5 = a.d.querySelector("#ls-5"), caixa = art5.querySelector(".ls-mudou");
    assert.ok(art5.querySelector(".badge.ls-mud-n"));
    assert.match(caixa.querySelector(".ls-mudou-t").textContent, /lido em 15\/01\/2026/);
    assert.equal(caixa.querySelectorAll(".ls-jx").length, 1); assert.match(caixa.textContent, /Info 1200/); assert.doesNotMatch(caixa.textContent, /Info 880/);
    assert.equal(art5.querySelectorAll(".ls-cit .ls-jx").length, 2, "a lista completa de jurisprudência continua inteira");
    // art. 134: o julgado é de 2025, mas entrou no app em 20/05/2026, depois da leitura de 01/04/2026
    assert.match(a.d.querySelector("#ls-134 .ls-mudou").textContent, /Info 870/);
    // art. 200: lido, sem nada novo
    assert.equal(a.d.querySelector("#ls-200 .ls-mudou"), null); assert.equal(a.d.querySelector("#ls-200 .ls-mud-n"), null);
    // filtro: só o que mudou neste trecho da lei
    const filtro = a.d.querySelector("#lsMud"); assert.match(filtro.parentElement.textContent, /mudou desde que li \(2\)/);
    filtro.checked = true; filtro.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    assert.deepEqual([...a.d.querySelectorAll("#lsList .ls-a")].map(x => x.id), ["ls-5", "ls-134"]);
    assert.doesNotMatch(a.d.querySelector("#main").textContent, /undefined|NaN/);
  } finally { a.close(); }
});

test("Reli tira o aviso, mantém o artigo lido e grava a hora nova; o ADCT não recebe aviso da Constituição", async () => {
  const a = abrir({ lidos: LIDOS, em: EM });
  try {
    await tick(); await tick();
    const antes = Date.now();
    a.d.querySelector('#ls-5 [data-ls-reli]').click();
    assert.ok(a.json("S.ajustes.lsEm")["cf-dls:0:5"] >= antes);
    assert.ok(a.json("S.ajustes.lsLidos").includes("cf-dls:0:5"));
    assert.equal(a.d.querySelector("#ls-5 .ls-mudou"), null); assert.ok(a.d.querySelector("#ls-5.lido"), "segue como lido");
    assert.match(a.d.querySelector(".ls-mud-painel h3").textContent, /2/);
    assert.match(a.json("__toasts").pop(), /Aviso tirado/);
    // reler o último do trecho desliga o filtro sozinho
    a.run("S.lsMud = true; renderLeiSeca()");
    assert.deepEqual([...a.d.querySelectorAll("#lsList .ls-a")].map(x => x.id), ["ls-134"]);
    a.d.querySelector('#ls-134 [data-ls-reli]').click();
    assert.equal(a.json("!!S.lsMud"), false); assert.equal(a.d.querySelectorAll("#lsList .ls-a").length, 3);
    // ADCT: mesma numeração, outro texto
    a.run("S.lsGrp = 1; renderLeiSeca()");
    assert.equal(a.d.querySelector("#ls-5 .ls-mudou"), null); assert.equal(a.d.querySelector("#lsMud"), null);
  } finally { a.close(); }
});

test("súmula cancelada depois da leitura: o painel leva ao artigo, que mostra a situação e a observação", async () => {
  const a = abrir({ lidos: LIDOS, em: EM });
  try {
    await tick(); await tick();
    a.d.querySelector('.ls-mud-painel [data-ls-mud="lep:0:127"]').click();
    await tick(); await tick();
    assert.equal(a.json("S.lsDip"), "lep"); assert.equal(a.json("!!S.lsMud"), true); assert.equal(a.w.__rolou, "ls-127");
    const caixa = a.d.querySelector("#ls-127 .ls-mudou");
    assert.equal(caixa.querySelector(".badge.ls-sit").textContent, "cancelada");
    assert.match(caixa.querySelector(".ls-sit-o").textContent, /Cancelada pelo Plenário/);
    assert.match(caixa.textContent, /Súmula Vinculante 9/);
    // a súmula abre na Pesquisa, com tribunal e número
    const ir = caixa.querySelector("[data-ls-ir]"); assert.equal(ir.dataset.lsIr, "sum"); assert.equal(ir.dataset.lsQ, "Súmula Vinculante 9 STF"); assert.equal(ir.textContent, "abrir na Pesquisa");
    ir.click(); assert.equal(a.json("S.tab"), "busca"); assert.equal(a.json("S.buscaQ"), "Súmula Vinculante 9 STF");
  } finally { a.close(); }
});

test("marca antiga, sem hora, conta como lida no dia em que o recurso entrou: só avisa o que chegar depois", async () => {
  const a = abrir({ lidos: ["cf-dls:0:5", "lep:0:127"], em: {} });
  try {
    await tick(); await tick();
    assert.equal(a.run("LS_MUD_PISO"), "2026-12-22");
    // o Informativo de 10/03/2026 é anterior ao piso: sem aviso. A súmula cancelada em 01/02/2027 é posterior: com aviso.
    assert.deepEqual(a.json("lsMudou().map(m => m.k)"), ["lep:0:127"]);
    assert.equal(a.d.querySelector("#ls-5 .ls-mudou"), null);
    // desmarcar e marcar de novo como lido renova a hora e tira o aviso (o relógio do teste vai para depois do cancelamento)
    a.run('Date.now = () => new Date("2027-03-01T12:00:00").getTime(); S.lsDip = "lep"; renderLeiSeca()'); await tick();
    const cx = a.d.querySelector('[data-lido="lep:0:127"]');
    cx.checked = false; cx.dispatchEvent(new a.w.Event("change", { bubbles: true })); cx.checked = true; cx.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    assert.deepEqual(a.json("lsMudou()"), []);
  } finally { a.close(); }
});

test("sem rede: nada quebra, não há aviso nem painel", async () => {
  const a = abrir({ lidos: LIDOS, em: EM, rede: false });
  try {
    await tick(); await tick();
    assert.equal(a.d.querySelector(".ls-mud-painel"), null); assert.equal(a.d.querySelector(".ls-mudou"), null);
    assert.equal(a.d.querySelectorAll("#lsList .ls-a").length, 3);
    assert.deepEqual(a.json("lsMudou()"), []);
  } finally { a.close(); }
});

test("Hoje: o painel Biblioteca e Lei seca ganha o atalho, que abre a lei só com o que mudou", async () => {
  const a = abrir({ lidos: LIDOS, em: EM, aba: "hoje", comHoje: true });
  try {
    await tick(40); await tick(40);
    const bt = a.d.querySelector('.hd-p[aria-label="Biblioteca e Lei seca"] [data-hd-mud]');
    assert.ok(bt, "o atalho entra quando o resumo chega");
    assert.equal(bt.querySelector(".hd-n").textContent, "3");
    assert.match(bt.querySelector("b").textContent, /^LEP, art\. 127 e mais 2$/, "o mais recente primeiro");
    assert.match(bt.textContent, /Entrou julgado, tese ou súmula depois da sua leitura em LEP, CF/);
    assert.equal(a.d.querySelectorAll("[data-hd-mud]").length, 1, "um atalho só");
    bt.click(); await tick(); await tick();
    assert.equal(a.json("S.tab"), "leiseca"); assert.equal(a.json("S.lsDip"), "lep");
    assert.deepEqual([...a.d.querySelectorAll("#lsList .ls-a")].map(x => x.id), ["ls-127"]);
  } finally { a.close(); }
});

test("Hoje sem nada a reler: o atalho não aparece", async () => {
  const a = abrir({ lidos: ["cf-dls:0:200"], em: { "cf-dls:0:200": hora("2026-01-15") }, aba: "hoje", comHoje: true });
  try { await tick(40); await tick(40); assert.ok(a.d.querySelector(".hd-paineis")); assert.equal(a.d.querySelector("[data-hd-mud]"), null); } finally { a.close(); }
});

test("sincronização: reler num aparelho tira o aviso no outro (vale a hora de leitura mais recente)", async () => {
  const a = abrir({ lidos: [], em: {} });
  try {
    await tick(); await tick();   // a tela termina de carregar antes de a janela fechar
    const j = a.json(`mesclar(
      { cards: {}, ajustes: { atualizadoEm: 1, lsLidos: ["cf-dls:0:5"], lsEm: { "cf-dls:0:5": ${hora("2026-01-15")} } } },
      { cards: {}, ajustes: { atualizadoEm: 2, lsLidos: ["cf-dls:0:5"], lsEm: { "cf-dls:0:5": ${hora("2026-06-01")} } } }).ajustes`);
    assert.deepEqual(j.lsLidos, ["cf-dls:0:5"]); assert.equal(j.lsEm["cf-dls:0:5"], hora("2026-06-01"));
  } finally { a.close(); }
});
