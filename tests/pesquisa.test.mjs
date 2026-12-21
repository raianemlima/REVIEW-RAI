// Pesquisa única: uma pergunta nas bases públicas do app (Informativos STF/STJ, Jurisprudência em Teses do STJ, todas as
// súmulas do STF e do STJ, temas, lei seca), na doutrina e nos cartões, com relevância, fonte e atalho para a tela de
// origem. Sem texto gerado.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = f => readFileSync(new URL(f, raiz), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));

const cf = { id: "cf-dls", nome: "Constituição Federal", curto: "CF", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "Direitos", itens: [
  { a: "5", n: 9, x: "Art. 5º Todos são iguais perante a lei.\nLXXIV - o Estado prestará assistência jurídica integral e gratuita aos que comprovarem insuficiência de recursos." },
  { a: "134", n: 3, x: "Art. 134. A Defensoria Pública é instituição permanente, essencial à função jurisdicional do Estado." },
] }] };
const cpp = { id: "cpp-dls", nome: "Código de Processo Penal", curto: "CPP", disc: "dc", fonte: "Fixture", completa: true, grupos: [{ nome: "Prisão", itens: [{ a: "312", x: "Art. 312. A prisão preventiva poderá ser decretada como garantia da ordem pública." }] }] };
const doutrina = { obras: [{ id: "ob1", autor: "Autoria fictícia", titulo: "Manual" }], conceitos: [{ id: "cn1", obra: "ob1", area: "Constitucional", titulo: "Assistência jurídica integral", texto: "Conceito fictício sobre a assistência jurídica prestada pela Defensoria.", base: ["art. 5º, LXXIV, da CF"] }] };
const cartoes = [{ id: "k1", disc: "dc", tema: "Defensoria", tipo: "conceito", frente: "O que é custos vulnerabilis?", verso: "Intervenção da Defensoria em nome próprio pelos vulneráveis.", origem: "Fixture", inc: 1 }];

function abrir({ rede = true } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {};
  const pedidos = [];
  dom.window.fetch = url => {
    pedidos.push(String(url));
    if (!rede || !/^arquivos\/(informativos|jurisprudencia-em-teses|sumulas)\/[a-z0-9-]+\.json$/.test(String(url))) return Promise.reject(Error("Rede bloqueada"));
    const texto = ler(String(url)); return Promise.resolve({ ok: true, json: async () => JSON.parse(texto) });
  };
  let copiado = "";
  Object.defineProperty(dom.window.navigator, "clipboard", { value: { writeText: t => { copiado = t; return Promise.resolve(); } }, configurable: true });
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes, leiseca: [cf, cpp], doutrina })};`);
  run(motor); run(app);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  const pesquisar = async (q, escopo = "") => {
    run(`S.buscaQ = ${JSON.stringify(q)}; S.buscaEsc = ${JSON.stringify(escopo)}; S.buscaN = 20; go("busca")`);
    for (let i = 0; i < 400 && run("!PQ.docs.jul || !PQ.docs.tes || (!PQ.sumBase && !PQ.falhou.sum)"); i++) await new Promise(r => setTimeout(r, 25));
    await new Promise(r => setTimeout(r, 30));
  };
  return { d: dom.window.document, w: dom.window, run, pedidos, pesquisar, copiado: () => copiado, json: s => JSON.parse(run(`JSON.stringify(${s})`)), close: () => dom.window.close() };
}
const secoes = d => [...d.querySelectorAll("#bres .pq-h")].map(h => h.textContent.replace(/\s*·\s*\d+$/, "").trim());

test("termos da pergunta: sem palavras vazias, com as formas de plural que o texto pode trazer", () => {
  const a = abrir();
  try {
    assert.deepEqual(a.json('pqTermos("A Defensoria pode ajuizar ação civil pública?")'), [["defensoria"], ["ajuizar"], ["acao", "acoes", "acaes"], ["civil"], ["publica"]]);
    assert.deepEqual(a.json('pqTermos("prisões preventivas e crimes penais")'), [["prisao", "prisoes", "prisaes"], ["preventiva"], ["crime"], ["penal", "penais"]]);
    assert.deepEqual(a.json('pqTermos("art. 312 do CPP")'), [["312"], ["cpp"]]);
    assert.equal(a.run('pqTem(" o artigo 3120 trata ", ["312"])'), false, "número só casa como palavra inteira");
    assert.equal(a.run('pqTem(" direitos humanos ", ["direito"])'), true, "palavra casa pelo começo");
    // relevância: quem tem os termos no título/tese vem antes de quem só tem no inteiro teor; quem não cobre a pergunta sai
    const r = a.json(`pqBuscar([{ s: "x", f1: pqN("remição pelo estudo"), f2: "" }, { s: "x", f1: pqN("outro tema"), f2: pqN("remição da pena pelo estudo a distância") }, { s: "x", f1: pqN("remição"), f2: "" }, { s: "x", f1: pqN("progressão de regime"), f2: "" }], pqTermos("remição estudo"), " remicao estudo").map(x => x.d.f1.trim())`);
    assert.deepEqual(r, ["remicao pelo estudo", "outro tema"]);
  } finally { a.close(); }
});

test("pergunta em linguagem natural: julgados, teses do STJ, súmulas e temas, cada um com a fonte, e os atalhos abrem a tela de origem", async () => {
  const a = abrir();
  try {
    await a.pesquisar("falta grave e progressão de regime");
    assert.ok(a.pedidos.some(u => /informativos\/indice\.json$/.test(u)) && a.pedidos.some(u => /jurisprudencia-em-teses\/indice\.json$/.test(u)));
    const s = secoes(a.d);
    for (const nome of ["Julgados · Informativos do STF e do STJ", "Jurisprudência em Teses do STJ", "Súmulas, repercussão geral e repetitivos"]) assert.ok(s.includes(nome), `falta a seção ${nome}: ${s}`);
    const jul = [...a.d.querySelectorAll(".pq-r.pq-jul")], tes = [...a.d.querySelectorAll(".pq-r.pq-tes")], sum = [...a.d.querySelectorAll(".pq-r.pq-sum")];
    assert.ok(jul.length >= 1 && jul.length <= 5 && tes.length >= 1 && tes.length <= 4 && sum.length >= 1 && sum.length <= 4, "na visão geral, poucos resultados por base");
    assert.match(jul[0].querySelector(".badge").textContent, /^ST[FJ] · Info \d+ · \d{2}\/\d{2}\/\d{4}$/);
    assert.match(tes[0].querySelector(".badge").textContent, /^STJ · Jurisprudência em Teses · ed\. \d+$/);
    for (const r of [jul[0], tes[0], sum[0]]) { assert.match(r.textContent.toLowerCase(), /falta/); assert.ok(r.querySelector("mark"), "os termos da pergunta vêm destacados"); }
    // contadores por base e filtro por base
    const n = k => +a.d.querySelector(`[data-pq-n="${k}"]`).textContent;
    assert.ok(n("jul") > 0 && n("tes") > 0 && n("sum") > 0);
    a.d.querySelector('[data-pq-esc="tes"]').click();
    assert.deepEqual(secoes(a.d), ["Jurisprudência em Teses do STJ"]);
    assert.equal(a.d.querySelectorAll(".pq-r.pq-tes").length, Math.min(20, n("tes")));
    assert.equal(a.d.querySelectorAll(".pq-r.pq-jul").length, 0);
    // copiar com a fonte e abrir na tela de origem (rota própria da Jurisprudência em Teses)
    const primeira = a.d.querySelector(".pq-r.pq-tes");
    primeira.querySelector("[data-pq-copiar]").click();
    assert.match(a.copiado(), /^".+" \(STJ, Jurisprudência em Teses, ed\. \d+ \(.+\), tese \d+\)$/s);
    primeira.querySelector("[data-pq-abrir]").click();
    assert.equal(a.run("S.tab"), "tesesstj"); assert.ok(a.run("S.tesF.q").length > 10);
    await new Promise(r => setTimeout(r, 60));
    assert.match(a.d.querySelector("#main h2").textContent, /Teses STJ/, "a tela das 281 edições abre pela rota tesesstj");
    assert.ok(a.d.querySelectorAll("#main .tes-ed, #main article").length >= 1, "a busca levada encontra a edição");
    assert.deepEqual(a.json("S.ajustes.pqHist"), ["falta grave e progressão de regime"]);
    // a tese mais específica vem primeiro: falta grave por crime doloso sem trânsito em julgado é o tema 758 do STF
    await a.pesquisar("falta grave crime doloso trânsito em julgado", "sum");
    assert.match(a.d.querySelector(".pq-r.pq-sum .badge").textContent, /^STF · Repercussão geral 758$/);
    // julgado: abre os Informativos com o tribunal e o processo
    await a.pesquisar("defensoria pública honorários", "jul");
    a.d.querySelector(".pq-r.pq-jul [data-pq-abrir]").click();
    assert.equal(a.run("S.tab"), "informativos"); assert.match(a.run("S.infF.trib"), /^ST[FJ]$/); assert.ok(a.run("S.infF.q").length > 3);
    await new Promise(r => setTimeout(r, 200));   // a tela de Informativos termina de desenhar antes de fechar
    assert.match(a.d.querySelector("#main h2").textContent, /Informativos/); assert.ok(a.d.querySelectorAll("#main .inf-item, #main article").length >= 1, "o julgado é reencontrado pela busca levada");
  } finally { a.close(); }
});

test("pedidos diretos: artigo de lei, súmula e tema abrem no topo, com o texto oficial", async () => {
  const a = abrir();
  try {
    await a.pesquisar("art. 312 do CPP");
    let dir = [...a.d.querySelectorAll(".pq-r.pq-direto")];
    assert.equal(secoes(a.d)[0], "Resposta direta"); assert.equal(dir.length, 1);
    assert.equal(dir[0].querySelector(".badge").textContent, "CPP · art. 312"); assert.match(dir[0].textContent, /prisão preventiva poderá ser decretada/);
    dir[0].querySelector("[data-pq-abrir]").click();
    assert.equal(a.run("S.tab"), "leiseca"); assert.equal(a.run("S.lsDip"), "cpp-dls"); assert.equal(a.run("S.lsQ"), "312");
    assert.ok(a.d.querySelector("#ls-312"), "a Lei seca abre no artigo");
    await a.pesquisar("o que diz o artigo 5º da Constituição Federal?");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "CF · art. 5");
    await a.pesquisar("súmula vinculante 56");
    dir = [...a.d.querySelectorAll(".pq-r.pq-direto")];
    assert.equal(dir.length, 1); assert.equal(dir[0].querySelector(".badge").textContent, "STF · Súmula Vinculante 56");
    await a.pesquisar("sumula 676 stj");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STJ · Súmula 676");
    await a.pesquisar("tema 758 repercussão geral");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STF · Repercussão geral 758");
    a.d.querySelector(".pq-r.pq-direto [data-pq-abrir]").click();
    assert.equal(a.run("S.tab"), "teses"); assert.ok(a.run("S.tsQ").length > 5);
  } finally { a.close(); }
});

test("base completa de súmulas: STF, vinculantes e STJ entram sem duplicar as do pacote público, com a situação marcada", async () => {
  const base = JSON.parse(ler("arquivos/sumulas/sumulas.json"));
  const conta = (trib, tipo) => base.itens.filter(i => i.tribunal === trib && i.tipo === tipo).length;
  assert.equal(conta("STF", "Súmula"), 736); assert.equal(conta("STJ", "Súmula"), 676);
  assert.equal(conta("STF", "Súmula Vinculante"), 62, "a súmula vinculante 30 nunca foi publicada");
  assert.match(base.gerado, /^\d{4}-\d{2}-\d{2}$/);
  for (const i of base.itens) {
    assert.ok(Number.isInteger(i.num) && i.texto.length >= 15 && /^\d{4}-\d{2}-\d{2}$/.test(i.data) && i.ref, `${i.tribunal} ${i.tipo} ${i.num}`);
    assert.ok(!i.situacao || ["cancelada", "revogada", "superada", "alterada"].includes(i.situacao), `${i.tribunal} ${i.num}: situação ${i.situacao}`);
    assert.ok(!/VEJA MAIS|scon\.stj|@@/.test(i.texto + (i.obs || "")), `${i.tribunal} ${i.num}: resto de página`);
  }
  for (const f of Object.values(base.fontes)) assert.match(f, /^https:\/\/(portal\.stf|www\.stj)\.jus\.br\//, "só fonte oficial");
  const a = abrir();
  try {
    await a.pesquisar("súmula 231 do STJ");
    assert.ok(a.pedidos.some(u => /sumulas\/sumulas\.json$/.test(u)), "a base é baixada sob demanda");
    let dir = [...a.d.querySelectorAll(".pq-r.pq-direto")];
    assert.equal(dir.length, 1); assert.equal(dir[0].querySelector(".badge").textContent, "STJ · Súmula 231");
    assert.match(dir[0].querySelector(".pq-tx").textContent, /circunstância atenuante não pode conduzir à redução da pena abaixo do mínimo legal/);
    assert.match(dir[0].querySelector("header small").textContent, /Terceira Seção, julgado em 22\/09\/1999/);
    assert.ok(!dir[0].classList.contains("pq-fora") && !dir[0].querySelector(".tes-sit"));
    const fonte = dir[0].querySelector(".pq-ac a");
    assert.equal(fonte.textContent, "Ver no site do STJ"); assert.match(fonte.href, /^https:\/\/www\.stj\.jus\.br\/.+VerbetesSTJ_asc\.pdf$/); assert.equal(fonte.rel, "noopener");
    assert.equal(dir[0].querySelector("[data-pq-abrir]"), null, "o que só existe na base oficial não tem tela de origem no app");
    dir[0].querySelector("[data-pq-copiar]").click();
    assert.match(a.copiado(), /^".+" \(Súmula 231 do STJ\)$/);
    // sem dizer o tribunal, vêm a do STF e a do STJ
    await a.pesquisar("súmula 7");
    assert.deepEqual([...a.d.querySelectorAll(".pq-r.pq-direto .badge")].map(b => b.textContent).sort(), ["STF · Súmula 7", "STJ · Súmula 7"]);
    assert.match(a.d.querySelector(".pq-r.pq-direto .pq-ac a").href, /portal\.stf\.jus\.br\/jurisprudencia\/sumariosumulas\.asp\?base=30&sumula=\d+$/);
    // cancelada: selo, aviso, cor e citação copiada dizem a situação
    await a.pesquisar("súmula 321 do STJ");
    dir = [...a.d.querySelectorAll(".pq-r.pq-direto")];
    assert.equal(dir.length, 1); assert.equal(dir[0].querySelector(".badge").textContent, "STJ · Súmula 321 (cancelada)");
    assert.ok(dir[0].classList.contains("pq-fora"));
    assert.match(dir[0].querySelector(".tes-sit").textContent, /^Não está mais em vigor: súmula cancelada\. .*CANCELAMENTO da Súmula 321/);
    dir[0].querySelector("[data-pq-copiar]").click();
    assert.match(a.copiado(), /\(Súmula 321 do STJ, cancelada\)$/);
    await a.pesquisar("súmula vinculante 9");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STF · Súmula Vinculante 9 (cancelada)");
    await a.pesquisar("súmula 3 do STF");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STF · Súmula 3 (superada)");
    assert.match(a.d.querySelector(".pq-r.pq-direto .tes-sit").textContent, /súmula superada\. A Súmula 3 foi declarada superada/);
    // alterada continua em vigor: avisa, mas não vai para o fim nem perde a cor
    await a.pesquisar("súmula 309 do STJ");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STJ · Súmula 309 (alterada)");
    assert.ok(!a.d.querySelector(".pq-r.pq-direto").classList.contains("pq-fora"));
    assert.match(a.d.querySelector(".pq-r.pq-direto .tes-sit").textContent, /^Súmula alterada: vale a redação acima\. .*REDAÇÃO ANTERIOR/);
    // as do pacote público não se repetem e mantêm o atalho para Teses dos tribunais
    const sum = a.json("pqDocsSum().filter(x => /^sumula/.test(x.tipo)).map(x => [x.trib, x.tipo, x.num, !!x.ir])");
    assert.equal(new Set(sum.map(x => x.slice(0, 3).join(" "))).size, sum.length, "súmula repetida");
    assert.equal(sum.filter(x => x[0] === "STJ").length, 676); assert.equal(sum.filter(x => x[0] === "STF" && x[1] === "sumula").length, 736);
    assert.equal(sum.filter(x => x[1] === "sumula vinculante").length, 62);
    assert.deepEqual(sum.filter(x => x[0] === "STJ" && x[2] === "676"), [["STJ", "sumula", "676", true]]);
    assert.ok(sum.filter(x => x[3]).length >= 24, "as 6 vinculantes e as 18 do STJ do pacote público continuam com o atalho");
    assert.ok(sum.filter(x => !x[3]).length > 1400, "o resto vem da base oficial");
    // em linguagem natural: a súmula em vigor vem antes da cancelada sobre o mesmo assunto (608 x 469 do STJ)
    await a.pesquisar("código de defesa do consumidor contratos de plano de saúde", "sum");
    const selos = [...a.d.querySelectorAll(".pq-r.pq-sum .badge")].map(b => b.textContent);
    assert.ok(selos.includes("STJ · Súmula 608") && selos.includes("STJ · Súmula 469 (cancelada)"), String(selos));
    assert.ok(selos.indexOf("STJ · Súmula 608") < selos.indexOf("STJ · Súmula 469 (cancelada)"), String(selos));
  } finally { a.close(); }
});

test("lei seca, doutrina e cartões entram na mesma pesquisa; sem rede, as bases locais respondem e as outras avisam", async () => {
  const a = abrir({ rede: false });
  try {
    await a.pesquisar("assistência jurídica integral");
    const s = secoes(a.d);
    assert.ok(s.includes("Lei seca") && s.includes("Doutrina"), String(s));
    assert.equal(a.d.querySelector(".pq-r.pq-lei .badge").textContent, "CF · art. 5");
    assert.match(a.d.querySelector(".pq-r.pq-dou").textContent, /Assistência jurídica integral/); assert.match(a.d.querySelector(".pq-r.pq-dou .badge").textContent, /Doutrina · Autoria fictícia/);
    assert.equal(a.d.querySelectorAll(".pq-r.pq-jul, .pq-r.pq-tes").length, 0);
    a.d.querySelector('[data-pq-esc="jul"]').click();
    assert.match(a.d.querySelector("#bres").textContent, /ainda não foi baixada neste aparelho/);
    // súmulas sem rede: as do pacote público respondem; a base completa avisa que falta baixar e é tentada de novo
    await a.pesquisar("súmula vinculante 56");
    assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STF · Súmula Vinculante 56");
    await a.pesquisar("súmula 231 do STJ");
    assert.equal(a.d.querySelectorAll(".pq-r.pq-direto").length, 0, "a 231 do STJ só existe na base que não foi baixada");
    assert.equal(a.run("PQ.sumBase"), null); assert.equal(a.run("PQ.falhou.sum"), true);
    assert.ok(a.pedidos.filter(u => /sumulas\/sumulas\.json$/.test(u)).length >= 2, "sem a base, cada pesquisa tenta baixar de novo");
    await a.pesquisar("custos vulnerabilis");
    assert.ok(secoes(a.d).includes("Cartões e materiais")); assert.match(a.d.querySelector("#bres .lib").textContent, /custos vulnerabilis/);
    a.d.querySelector(".pq-r.pq-dou [data-pq-abrir]")?.click();
    // tela inicial: exemplos e pesquisas recentes
    a.run('S.buscaQ = ""; S.buscaEsc = ""; S.ajustes.pqHist = ["falta grave"]; go("busca")');
    assert.deepEqual([...a.d.querySelectorAll(".pq-rot")].map(x => x.textContent), ["Pesquisas recentes", "Experimente"]);
    assert.equal(a.d.querySelectorAll(".pq-escopos [data-pq-esc]").length, 7);
    assert.match(a.d.querySelector("#bres .src").textContent, /281 edições/);
    assert.match(a.d.querySelector("#bres .src").textContent, /Informativos do STF e do STJ desde 2019/);
    assert.match(a.d.querySelector("#bres .src").textContent, /todas as súmulas do STF e do STJ \(1\.474, com a situação/);
    a.d.querySelector('.pq-chips [data-pq-q="falta grave"]').click();
    assert.equal(a.run("S.buscaQ"), "falta grave"); assert.equal(a.d.querySelector("#bq").value, "falta grave");
    // Estudar tem o atalho da pesquisa e o da Jurisprudência em Teses
    a.run('S.session = null; go("sessao")');
    assert.ok(a.d.querySelector('[data-estab="busca"]') && a.d.querySelector('[data-estab="tesesstj"]'));
  } finally { a.close(); }
});
