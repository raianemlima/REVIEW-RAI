// Julgados dos Informativos (STF/STJ) e da Jurisprudência em Teses do STJ ligados aos assuntos do Cronograma.
// O índice (arquivos/cronograma-juris.json) é gerado por ferramentas/conteudo/cronograma_juris.mjs, também na publicação.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { pontosDoAssunto, preparar, relacionar } from "../ferramentas/conteudo/ligacao_sentido.mjs";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const fsrs = html.slice(html.indexOf("// Motor de revisão:"), html.indexOf("</script>", html.indexOf("// Motor de revisão:")));
const fontes = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js"].map(f => ler("arquivos/" + f));

// base pequena e fictícia: o vocabulário é aprendido com os próprios textos, então cada tema aparece algumas vezes
const J = (k, ramo, cabeca, tese) => ({ k, ramo, cabeca, tese });
const BASE = [
  J("furto1", "DIREITO PENAL", "Furto. Princípio da insignificância. Reincidência.", "A reincidência não impede a insignificância no furto de pequeno valor."),
  J("furto2", "DIREITO PENAL", "Furto qualificado. Insignificância. Valor da coisa.", "O furto qualificado afasta, em regra, a insignificância."),
  J("roubo", "DIREITO PENAL", "Roubo majorado. Arma branca.", "O furto anterior e a insignificância não se comunicam ao roubo."),
  J("shopping", "DIREITO CIVIL", "Furto em estacionamento. Responsabilidade do shopping.", "O shopping responde pelo furto de veículo em estacionamento."),
  J("locacao", "DIREITO CIVIL", "Locação de imóvel urbano. Despejo. Art. 59 da Lei n. 8.245/1991.", "A liminar de despejo exige caução na locação."),
  J("locacao2", "DIREITO CIVIL", "Locação. Fiança. Prorrogação do contrato.", "O fiador da locação responde na prorrogação."),
  J("verba", "DIREITO PROCESSUAL PENAL", "Destinação de recursos públicos. Fundo penitenciário.", "Os recursos do fundo penitenciário têm destinação vinculada."),
  J("usucapiao", "DIREITO CIVIL", "Usucapião de imóvel rural.", "A posse mansa conduz à usucapião."),
  J("alimentos", "DIREITO CIVIL", "Alimentos entre parentes. Avós.", "A obrigação dos avós é subsidiária."),
  J("licitacao", "DIREITO ADMINISTRATIVO", "Licitação. Pregão eletrônico.", "O pregão admite lote único."),
  J("concurso", "DIREITO ADMINISTRATIVO", "Concurso público. Nomeação.", "O aprovado nas vagas tem direito à nomeação."),
  J("icms", "DIREITO TRIBUTÁRIO", "ICMS. Base de cálculo.", "O tributo incide sobre a circulação."),
  J("adocao", "DIREITO DA CRIANÇA E DO ADOLESCENTE", "Adoção. Cadastro nacional.", "O cadastro admite exceções."),
  J("juri", "DIREITO PROCESSUAL PENAL", "Tribunal do júri. Quesitos.", "A ordem dos quesitos gera nulidade."),
  J("remicao", "EXECUÇÃO PENAL", "Remição por estudo.", "O estudo a distância permite remição."),
  J("saude", "DIREITO DO CONSUMIDOR", "Plano de saúde. Cobertura. Tratamento.", "É abusiva a recusa de cobertura do tratamento pelo plano."),
];
const base = preparar([...BASE, ...BASE.map(x => ({ ...x, k: x.k + "b" })), ...BASE.map(x => ({ ...x, k: x.k + "c" }))], [], { k: 8 });
const liga = (titulo, materia, texto = titulo) => relacionar(base, { titulo, texto }, [materia], 99).itens.map(x => x.k);

test("ligação pelo sentido: vale o assunto do título do julgado, na matéria certa", () => {
  const r = liga("8. Furto e princípio da insignificância.", "Direito Penal");
  assert.match(r[0], /^furto/); assert.ok(!r.some(k => /^(shopping|saude|locacao)/.test(k)), r.join());
});

test("ligação pelo sentido: o número da lei encontra o tema, mesmo escrito de outro jeito", () => {
  assert.match(liga("39. Lei Federal nº 8.245/1991.", "Direito Civil")[0], /^locacao/);
});

test("ligação pelo sentido: sem julgado seguro, o assunto fica sem julgado", () => {
  assert.deepEqual(liga("Direito Penal", "Direito Penal"), [], "o nome da matéria não escolhe julgado");
  assert.deepEqual(liga("Tratados internacionais", "Direitos Humanos"), []);
  assert.deepEqual(liga("", "Direito Penal"), []);
});

test("pontos do assunto: tira a numeração do edital e preserva o número da lei", () => {
  const p = pontosDoAssunto({ titulo: "23 Lei nº 13.869/2019 (abuso de autoridade).", texto: "23.1 Sujeitos do crime. 23.2 Ação penal." }, ["Direito Penal"]);
  assert.ok(p[0].leis.includes("13869")); assert.ok(!p.some(x => x.t.includes("23")));
});

test("índice: cada chave é um assunto real dos editais e cada posição aponta para um julgado", () => {
  const J = JSON.parse(ler("arquivos/cronograma-juris.json")), ctx = { window: {} };
  vm.runInNewContext(ler("arquivos/cronograma-conteudo.js"), ctx);
  const topicos = new Map();
  for (const [cid, p] of Object.entries(ctx.window.DPE_CONTEUDOS_EDITAIS)) for (const d of p.disciplinas) for (const t of d.topicos) topicos.set(`${cid}:${d.id}:${t.id}`, t);
  const chaves = Object.keys(J.assuntos);
  assert.ok(chaves.length > 3000, `assuntos ligados: ${chaves.length}`);
  for (const k of chaves) {
    assert.ok(topicos.has(k), "assunto inexistente: " + k);
    const [total, pos] = J.assuntos[k];
    assert.ok(total >= pos.length && pos.length >= 1 && pos.length <= 3);
    for (const i of pos) assert.ok(J.itens[i], `posição ${i} sem julgado (${k})`);
  }
  for (const x of J.itens) { assert.ok(["inf", "jt"].includes(x[0])); assert.ok(x[2] && x[5], "rótulo e busca: " + JSON.stringify(x)); if (x[0] === "jt") assert.ok(Number.isInteger(x[6])); }
  assert.ok(!J.itens.some(x => /^Processo em segredo/i.test(x[5])), "processo sem número não serve de busca: abriria centenas de julgados");
  // amostra conferida à mão: a autonomia da Defensoria (STF, Informativo 1202) chega aos assuntos institucionais
  const inst = chaves.filter(k => /defensoria/i.test(topicos.get(k).titulo) && J.assuntos[k][1].some(i => /STF · Informativo 1202/.test(J.itens[i][2])));
  assert.ok(inst.length > 0, "ADI 5.662/AC ligada a algum assunto sobre a Defensoria");
});

function ambiente(indice) {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.scrollTo = () => {};
  dom.window.fetch = (u) => String(u).includes("cronograma-juris.json") && indice ? Promise.resolve({ ok: true, json: async () => indice() }) : Promise.reject(Error("Rede bloqueada"));
  const run = s => vm.runInContext(s, dom.getInternalVMContext());
  run('const DECK={versao:"fixture",disciplinas:[{id:"dc",nome:"Direito Constitucional",curto:"Constitucional",peso:1}],cartoes:[],leiseca:[]};');
  run(fsrs); run(app); run('S.mode="local";S.ajustes.metaOn=false;S.ajustes.onboard=true;S.ajustes.minutos=10;S.ajustes.metaDiaria=10;ensureAj();'); fontes.forEach(run);
  run('go("cronograma")');
  const d = dom.window.document;
  const change = (s, v) => { const e = d.querySelector(s); e.value = v; e.dispatchEvent(new dom.window.Event("change", { bubbles: true })); };
  const submit = () => d.querySelector("#crForm").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  return { d, run, change, submit, close: () => dom.window.close() };
}
const espera = () => new Promise(r => setTimeout(r, 20));

test("Hoje: o assunto do dia mostra informativo e tese do STJ, e os botões abrem a aba certa já filtrada", async () => {
  let chave = "";
  const a = ambiente(() => ({ versao: 1, itens: [
    ["inf", "STF", "STF · Informativo 9999", "Título fictício do julgado", "Tese fictícia do julgado.", "ADI 9.999/XX"],
    ["jt", "STJ", "Jurisprudência em Teses · ed. 77, tese 3", "EDIÇÃO FICTÍCIA", "Tese fictícia da edição.", "Tese fictícia da edição.", 77]], assuntos: { [chave]: [5, [0, 1]] } }));
  try {
    a.change("#crEdital", "ce-2022"); a.submit(); a.run("S.ajustes.cronograma.dias=[1,2,3,4,5,6,7];");
    chave = a.run('(()=>{const p=S.ajustes.cronograma,ag=window.DPE_CRONOGRAMA_MOTOR.gerarAgenda(p,0);const d=ag.dias[(dayToDate(today()).getDay()||7)-1];for(const b of d.blocos)if(b.disciplinaId)return window.DPE_CRONOGRAMA_MOTOR.chaveTopico(p.conteudoId,b.disciplinaId,b.topicoId);})()');
    assert.ok(chave, "há assunto no dia");
    a.run('go("hoje")'); await espera(); a.run("renderHoje()");
    const txt = a.d.querySelector("#cronogramaHoje").textContent;
    assert.match(txt, /STF · Informativo 9999/); assert.match(txt, /Jurisprudência em Teses · ed\. 77/);
    const bt = v => [...a.d.querySelectorAll("#cronogramaHoje [data-cr-ir]")].find(x => JSON.parse(x.dataset.crIr).v === v);
    bt("inf").click();
    assert.equal(a.run("S.tab"), "informativos"); assert.equal(a.run("S.infF.q"), "ADI 9.999/XX"); assert.equal(a.run("S.infF.trib"), "STF");
    a.run('go("hoje")'); bt("jt").click();
    assert.equal(a.run("S.tab"), "tesesstj"); assert.equal(a.run("S.tesF.abertos.ed77"), true); assert.equal(a.run("S.tesF.q"), "Tese fictícia da edição.");
  } finally { await espera(); a.close(); }
});

test("sem o índice (offline na primeira vez), o Cronograma segue funcionando só com o conteúdo do baralho", async () => {
  const a = ambiente(null);
  try { a.change("#crEdital", "ce-2022"); a.submit(); await espera(); a.run('go("hoje")'); assert.doesNotMatch(a.d.querySelector("#main").textContent, /Ver em Informativos|undefined/); }
  finally { await espera(); a.close(); }
});
