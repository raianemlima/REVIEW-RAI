// Julgados dos Informativos (STF/STJ) e da Jurisprudência em Teses do STJ ligados aos assuntos do Cronograma.
// O índice (arquivos/cronograma-juris.json) é gerado por ferramentas/conteudo/cronograma_juris.mjs, também na publicação.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = ler("index.html"), app = ler("app-src.txt").replace(/\nboot\(\);\s*$/, "\n");
const fsrs = html.slice(html.indexOf("// Motor de revisão:"), html.indexOf("</script>", html.indexOf("// Motor de revisão:")));
const fontes = ["cronograma-pesos.js", "cronograma-taxonomia.js", "cronograma-conteudo.js", "cronograma-motor.js", "cronograma.js"].map(f => ler("arquivos/" + f));
const motor = () => { const window = {}; vm.runInNewContext(ler("arquivos/cronograma-motor.js"), { window }); return window.DPE_CRONOGRAMA_MOTOR; };

test("motor: julgado entra pelo assunto e pelo ramo; título do julgado pesa mais que o corpo", () => {
  const m = motor();
  const lista = [
    { k: "a", ramo: "DIREITO PENAL", texto: "Furto. Princípio da insignificância. Reincidência. Tese sobre furto de pequeno valor.", cabeca: "Furto. Princípio da insignificância." },
    { k: "b", ramo: "DIREITO PENAL", texto: "Roubo majorado. Arma branca. O furto anterior e a insignificância não se comunicam.", cabeca: "Roubo majorado. Arma branca." },
    { k: "c", ramo: "DIREITO CIVIL", texto: "Furto em estacionamento. Insignificância do dano. Responsabilidade do shopping.", cabeca: "Furto em estacionamento." },
  ];
  const r = m.relacionarJulgados(lista, { titulo: "8. Furto e princípio da insignificância.", texto: "", leis: [], juris: [], discNomes: ["Direito Penal"] });
  assert.deepEqual(Array.from(r.itens, x => x.k), ["a", "b"], "o do ramo civil fica de fora; o com o assunto no título vem primeiro");
  assert.equal(r.total, 2);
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
