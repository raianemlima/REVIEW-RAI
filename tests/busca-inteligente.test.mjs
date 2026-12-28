// Busca inteligente: siglas ("HC", "MP"), sinônimos ("furto de comida") e erro de digitação ("prisão preventva"), nas telas
// de busca do app, com os dados públicos de verdade e sem rede além dos arquivos do próprio site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = f => readFileSync(new URL(f, raiz), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const m0 = html.indexOf("// Motor de revisão:"), motor = html.slice(m0, html.indexOf("</script>", m0));
const espera = ms => new Promise(r => setTimeout(r, ms));

const cartao = (id, frente, verso, tema = "Prisão") => ({ id, disc: "dc", tema, tipo: "conceito", frente, verso, origem: "Fixture", inc: 1 });
const cartoes = [
  cartao("k1", "Quem julga o habeas corpus contra ato de juiz?", "O tribunal a que o juiz está vinculado."),
  cartao("k2", "Quando cabe prisão preventiva?", "Garantia da ordem pública, entre outros fundamentos."),
  cartao("k3", "A preventiva pode ser decretada de ofício?", "Não: a prisão depende de pedido."),
  cartao("k4", "O que é usucapião?", "Aquisição da propriedade pela posse prolongada.", "Posse"),
];
const glossario = [{ t: "Princípio da insignificância", d: "Afasta a tipicidade material." }, { t: "Remição", d: "Desconto da pena por trabalho ou estudo." }];
const doutrina = { obras: [{ id: "ob1", autor: "Autoria fictícia", titulo: "Manual" }], conceitos: [
  { id: "cn1", obra: "ob1", area: "Penal", titulo: "Pessoa com deficiência", texto: "A lei fala em prisão e preventiva em capítulos diferentes.", base: [] },
  { id: "cn2", obra: "ob1", area: "Penal", titulo: "Prisão preventiva", texto: "Medida cautelar pessoal.", base: [] }] };
const quadros = [{ titulo: "Remédios constitucionais", disc: "dc", cols: ["Remédio", "Protege"], rows: [["Habeas corpus", "Liberdade de locomoção"], ["Habeas data", "Informação pessoal"]] }];

function abrir({ rede = true } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {};
  dom.window.fetch = url => {
    if (!rede || !/^arquivos\/(informativos|jurisprudencia-em-teses|sumulas)\/[a-z0-9-]+\.json$/.test(String(url))) return Promise.reject(Error("Rede bloqueada"));
    const texto = ler(String(url)); return Promise.resolve({ ok: true, json: async () => JSON.parse(texto) });
  };
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 }], cartoes, glossario, doutrina, quadros, leiseca: [] })};`);
  run(motor); run(app);
  run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj();");
  const d = dom.window.document, json = s => JSON.parse(run(`JSON.stringify(${s})`));
  const num = sel => +(/\d+/.exec(d.querySelector(sel)?.textContent.replace(/\./g, "") || "") || [0])[0];
  return { d, run, json, num, w: dom.window,
    aviso: () => d.querySelector("#main .bs-aviso")?.textContent.replace(/\s+/g, " ").trim() || "",
    informativos: async q => { run(`S.infF = { trib: "", ano: "", area: "", q: ${JSON.stringify(q)}, tese: false, nao: false, n: 25 }`); await run("renderInformativos()"); return num(".inf-cont"); },
    teses: async q => { run(`S.tesF = { abertos: {}, ramo: "", q: ${JSON.stringify(q)}, nao: false, n: 15 }`); await run("renderTesesSTJ()"); return num(".tes-cont"); },
    pesquisar: async q => {
      run(`S.buscaQ = ${JSON.stringify(q)}; S.buscaEsc = ""; S.buscaN = 20; go("busca")`);
      for (let i = 0; i < 400 && run("!PQ.docs.jul || !PQ.docs.tes || (!PQ.sumBase && !PQ.falhou.sum)"); i++) await espera(25);
      await espera(30);
    },
    close: () => dom.window.close() };
}
const com = async (opts, f) => { const a = abrir(opts); try { await f(a); } finally { a.close(); } };
const termos = (a, q) => a.json(`bsTermos(${JSON.stringify(q)}).termos`);

test("sigla vira palavra inteira e o nome por extenso, no singular e no plural", () => com({}, a => {
  const hc = termos(a, "HC");
  assert.equal(hc.length, 1);
  for (const f of ["hc ", "habeas corpus"]) assert.ok(hc[0].includes(f), `${f}: ${hc[0]}`);
  assert.ok(termos(a, "mpu")[0].includes("medidas protetivas de urgencia"));
  assert.deepEqual(termos(a, "HCs"), hc, "plural da sigla");
  assert.equal(a.run('pqTem(" eca ", bsTermos("ECA").termos[0])'), true);
  assert.equal(a.run('pqTem(" ecad arrecada ", bsTermos("ECA").termos[0])'), false, "sigla não casa com pedaço de outra palavra");
}));

test("nome por extenso acha a sigla, menos as que o texto usa como classe de processo", () => com({}, a => {
  assert.ok(termos(a, "acordos de não persecução penal").every(f => f.includes("anpp ")));
  assert.ok(termos(a, "habeas corpus").every(f => !f.includes("hc ")), "todo HC tem a sigla no número do processo: não diz nada sobre o assunto");
}));

test("sigla que também é palavra comum só vale em maiúsculas", () => com({}, a => {
  assert.ok(termos(a, "RE com repercussão geral")[0].includes("recurso extraordinario"));
  assert.ok(!termos(a, "ré revel").flat().includes("recurso extraordinario"));
  assert.ok(!termos(a, "a re revel").flat().includes("recurso extraordinario"));
}));

test("sinônimo de uma ou mais palavras entra como alternativa, sem trocar o que foi digitado", () => com({}, a => {
  const t = termos(a, "furto de comida");
  assert.equal(t.length, 2); assert.equal(t[0][0], "furto"); assert.equal(t[1][0], "comida"); assert.ok(t[1].includes("alimento"));
  assert.ok(termos(a, "moradores de rua").every(f => f.includes("situacao de rua")));
  assert.ok(!termos(a, "rua").flat().includes("situacao de rua"), "a expressão precisa vir inteira");
}));

test("número de lei com ou sem ponto", () => com({}, async a => {
  assert.equal(await a.informativos("lei 11343"), await a.informativos("lei 11.343"));
  assert.ok(a.num(".inf-cont") > 50);
}));

test("todo destino do dicionário existe nas bases públicas", () => com({}, async a => {
  await a.pesquisar("defensoria");
  const fora = a.json(`(() => { const t = pqTextos(); return bsDic().flatMap(e => e.rotulos).filter(r => !t.some(x => bsFormas(r).some(f => pqTem(x, [f])))); })()`);
  // o RDD está na Lei de Execução Penal, que vem no baralho cifrado, e não nas bases públicas
  assert.deepEqual([...new Set(fora)].filter(r => !/^RDD$|regime disciplinar diferenciado/.test(r)), []);
}));

test("Informativos: HC, MP, sinônimo e erro de digitação acham julgados, e o aviso diz o que foi feito", () => com({}, async a => {
  const extenso = await a.informativos("habeas corpus"), hc = await a.informativos("HC");
  assert.ok(hc > extenso && hc > 500, `HC: ${hc}; habeas corpus: ${extenso}`);
  assert.match(a.aviso(), /também inclui.*habeas corpus/);
  const mp = await a.informativos("MP"); assert.ok(mp > 480 && mp < 1500, `MP: ${mp} (antes casava com "importa", "tempo"…)`);
  assert.ok(await a.informativos("furto de comida") > 0);
  const certo = await a.informativos("prisão preventiva");
  assert.equal(a.aviso(), "");
  assert.equal(await a.informativos("prisão preventva"), certo);
  assert.match(a.aviso(), /Não achei “preventva”.*“preventiva”/);
  assert.equal(a.d.querySelector("#infQ").value, "prisão preventva", "o texto digitado não é trocado");
  assert.equal(await a.informativos("zzzxxxqqq"), 0); assert.equal(a.aviso(), "");
}));

test("palavra corrigida aparece com o acento do texto oficial, e o digitado não vira HTML", () => com({}, async a => {
  assert.ok(await a.informativos("insignificansia") > 0);
  assert.match(a.aviso(), /“insignificância”/);
  assert.equal(a.run('bsAviso({ trocas: [{ de: "<img>", para: "x" }], tambem: [] }).includes("<img>")'), false);
}));

test("palavra certa que só os filtros escondem não é tratada como erro", () => com({}, async a => {
  a.run('S.infF = { trib: "STF", ano: "2019", area: "Direito da Criança e do Adolescente", q: "usucapião", tese: true, nao: false, n: 25 }');
  await a.run("renderInformativos()");
  assert.ok(!/Não achei/.test(a.aviso()), a.aviso());
}));

test("Informativos: o processo aberto por um atalho vem antes dos julgados que só o citam", () => com({}, async a => {
  assert.ok(await a.informativos("RE 855091/RS") > 1);
  assert.match(a.d.querySelector(".inf-item .inf-proc").textContent, /855091/);
}));

test("atalhos do Cronograma: a busca preenchida continua achando o julgado ou a edição de origem", () => com({}, async a => {
  await a.pesquisar("defensoria");
  const r = a.json(`(() => {
    const { itens } = ${ler("arquivos/cronograma-juris.json")}, ini = t => norm(String(t).replace(/…$/, ""));
    const inf = _infIndice.flatMap(i => infAchata(infCache[i.arquivo])), tes = [...new Set(_tesIndice.map(i => i.arquivo))].flatMap(f => tesCache[f]);
    const tInf = inf.map(x => pqN([x.titulo, x.tese, x.resumo, x.processo, x.ramo, x.extra].join(" ")));
    const tTes = tes.map(e => pqN([e.titulo, e.ramo, ...e.teses.flatMap(t => [t.texto, ...Object.values(t.julgados).flat()])].join(" ")));
    let achados = 0; const perdidos = [], semOrigem = [];
    for (const [tipo, trib, rotulo, titulo, , q, ed] of itens) {
      const num = ed || +/(\\d+)\\D*$/.exec(rotulo)?.[1], t = ini(titulo), f = bsFiltro(q);
      const origem = tipo === "inf" ? inf.map((x, i) => i).filter(i => inf[i].trib === trib && inf[i].info === num && ini(inf[i].titulo).startsWith(t)).map(i => tInf[i])
        : tes.map((x, i) => i).filter(i => tes[i].edicao === num).map(i => tTes[i]);
      if (!origem.length) semOrigem.push(rotulo + " | " + titulo); else if (origem.some(x => f.tem(x))) achados++; else perdidos.push(q);
    }
    return { achados, perdidos, semOrigem: semOrigem.slice(0, 5), nSem: semOrigem.length, total: itens.length };
  })()`);
  assert.equal(r.perdidos.length, 0, String(r.perdidos.slice(0, 5)));
  assert.ok(r.achados === r.total, JSON.stringify(r));
}));

test("Teses STJ: mesma busca", () => com({}, async a => {
  assert.ok(await a.teses("ANPP") > 0);
  assert.equal(await a.teses("prisão preventva"), await a.teses("prisão preventiva"));
  assert.ok(a.num(".tes-cont") > 0);
}));

test("Pesquisar: sigla conta como termo, erro é corrigido e o destaque pega o nome por extenso", () => com({}, async a => {
  await a.pesquisar("HC de ofício");
  const n = () => a.num('[data-pq-n="jul"]');
  assert.ok(n() > 0); assert.match(a.aviso(), /habeas corpus/);
  await a.pesquisar("pr"); assert.match(a.d.querySelector("#bres").textContent, /Experimente/, "duas letras que não são sigla ainda não pesquisam");
  await a.pesquisar("prisão preventiva"); const certo = n();
  await a.pesquisar("prisão preventva");
  assert.equal(n(), certo); assert.match(a.aviso(), /“preventiva”/);
  assert.ok([...a.d.querySelectorAll("#bres mark")].some(m => /preventiva/i.test(m.textContent)));
  await a.pesquisar("sumla 231 do STJ");
  assert.equal(a.d.querySelector(".pq-r.pq-direto .badge").textContent, "STJ · Súmula 231");
  assert.equal(a.run('pqMarca("Concedido o habeas corpus ao corpus delicti", bsTermos("HC").termos)'), "Concedido o <mark>habeas</mark> <mark>corpus</mark> ao corpus delicti");
}));

test("sem rede, a Pesquisa ainda corrige e expande com o que está no aparelho", () => com({ rede: false }, async a => {
  await a.pesquisar("HC");
  assert.match(a.d.querySelector("#bres").textContent, /Quem julga o habeas corpus/);
  await a.pesquisar("usucapiao posse prolongda");
  assert.match(a.d.querySelector("#bres").textContent, /O que é usucapião/); assert.match(a.aviso(), /“prolongada”/);
}));

test("Teses dos tribunais, Doutrina, Biblioteca, Glossário e Quadros usam a mesma busca", () => com({}, async a => {
  a.run('S.tsQ = "repercusão"; go("teses")'); assert.ok(a.num("#ts-cont") > 0); assert.match(a.aviso(), /“repercussão”/i);
  a.run('S.dtQ = "PCD"; go("doutrina")'); assert.match(a.d.querySelector("#main").textContent, /Pessoa com deficiência/);
  a.run('S.dtQ = "Prisão preventiva"; go("doutrina")');
  const pos = t => a.d.querySelector("#main").textContent.indexOf(t);
  assert.ok(pos("Medida cautelar pessoal") >= 0 && pos("Medida cautelar pessoal") < pos("em capítulos diferentes"), "a frase exata vem primeiro");
  a.run('S.libQuery = "HC"; go("biblioteca")'); assert.match(a.d.querySelector("#main").textContent, /habeas corpus contra ato/);
  a.run('S.libQuery = "prisao preventva"; go("biblioteca")');
  assert.match(a.d.querySelector("#main").textContent, /Quando cabe prisão preventiva/); assert.match(a.d.querySelector("#main").textContent, /preventiva pode ser decretada/); assert.match(a.aviso(), /“preventiva”/);
  a.run('S.libQuery = ""; S.glQuery = "bagatela"; renderGloss()'); assert.match(a.d.querySelector("#main").textContent, /insignificância/);
  a.run('S.quaQ = "HC"; renderQuadros()'); assert.match(a.d.querySelector("#main").textContent, /Remédios constitucionais/);
}));
