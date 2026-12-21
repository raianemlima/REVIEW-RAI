import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";

const raiz = new URL("../", import.meta.url);
const ler = p => readFileSync(new URL(p, raiz), "utf8");
const aba = ler("ferramentas/ajustes/aba_informativos/aba.js");

// ambiente mínimo do app: helpers globais, estado e fetch lendo arquivos/informativos do disco
function ambiente() {
  const dom = new JSDOM(`<main id="main"></main>`, { runScripts: "outside-only" });
  const w = dom.window;
  const helpers = `
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\\s+/g, " ").trim();
    const plural = (n, a, b) => n + " " + (n === 1 ? a : b);
    var S = { ajustes: {} }; let filas = [];
    const ensureAj = () => S.ajustes; const queue = k => filas.push(k);
  `;
  w.fetch = async url => {
    const nome = String(url).replace("arquivos/informativos/", "");
    try { const txt = readFileSync(new URL("arquivos/informativos/" + nome, raiz), "utf8"); return { ok: true, status: 200, json: async () => JSON.parse(txt) }; }
    catch { return { ok: false, status: 404 }; }
  };
  w.eval(helpers + aba + "\nwindow.renderInformativos = renderInformativos; window.infAreas = infAreas; window.getS = () => S;");
  return w;
}
const espera = ms => new Promise(r => setTimeout(r, ms));

test("dados dos informativos: indice confere com os arquivos e há STF e STJ desde 2019", () => {
  const indice = JSON.parse(ler("arquivos/informativos/indice.json"));
  const arqs = readdirSync(new URL("arquivos/informativos/", raiz)).filter(f => /^st[fj]-\d{4}\.json$/.test(f));
  assert.equal(indice.length, arqs.length);
  assert.ok(indice.some(i => i.tribunal === "STF" && i.ano === "2024") && indice.some(i => i.tribunal === "STJ" && i.ano === "2026"));
  for (const t of ["STF", "STJ"]) assert.deepEqual(indice.filter(i => i.tribunal === t).map(i => i.ano), ["2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"], `${t}: um arquivo por ano, sem buraco`);
  for (const i of indice) {
    const eds = JSON.parse(ler("arquivos/informativos/" + i.arquivo));
    assert.equal(eds.length, i.edicoes);
    assert.equal(eds.reduce((n, e) => n + e.itens.length, 0), i.itens);
    assert.equal(Math.min(...eds.map(e => e.info)), i.de); assert.equal(Math.max(...eds.map(e => e.info)), i.ate);
    for (const e of eds) {
      assert.equal(e.data.slice(0, 4), i.ano, `${i.tribunal} ${e.info} fora do ano do arquivo`);
      assert.ok(e.data >= "2019-01-01", `${i.tribunal} ${e.info} anterior a 2019`);
      for (const it of e.itens) assert.ok(it.titulo || it.tema, `${i.tribunal} ${e.info}: item sem título`);
    }
    // coleta de dezembro de 2026 (todos os anos): sem acento corrompido; no STF, todo julgado tem corpo e a linha do processo,
    // que não vira título de outro julgado (no STJ, afetação de repetitivo vem só com o tema)
    for (const e of eds) for (const it of e.itens) {
      assert.ok(!/Ã[§£©¡³ª]|[\u0080-\u009f]/.test(JSON.stringify(it)), `${i.tribunal} ${e.info}: texto com acento corrompido`);
      if (i.tribunal === "STJ") { assert.ok(it.processo, `STJ ${e.info}: item sem processo`); continue; }
      assert.ok(it.resumo || it.tese, `STF ${e.info}: julgado sem resumo nem tese`);
      assert.ok(it.fecho || e.info === 1185, `STF ${e.info}: julgado sem a linha do processo`);   // na 1185, um julgado saiu sem a linha na própria página
      assert.ok(!/^[A-Z][A-Za-z]{1,7} \d.*(rel\.|relator)/.test(it.titulo), `STF ${e.info}: linha de processo no título`);
      assert.ok(!/^Com base ness|^Supremo Tribunal Federal/.test(it.titulo), `STF ${e.info}: parágrafo do resumo ou rodapé no título`);
    }
  }
});

test("dados dos informativos: sem dado pessoal nem marcador de coleta", () => {
  for (const f of readdirSync(new URL("arquivos/informativos/", raiz))) {
    const t = ler("arquivos/informativos/" + f);
    assert.ok(!/uid:|cpfCnpj|Baixado por|Nenhum caso foi selecionado/.test(t), f);
  }
});

test("aba Informativos: lista, filtra por tribunal e busca, e guarda o lido em S.ajustes.inf", async () => {
  const w = ambiente();
  await w.renderInformativos(); await espera(20);
  const doc = w.document;
  assert.ok(doc.querySelectorAll(".inf-item").length > 0);
  assert.match(doc.querySelector(".inf-cont").textContent, /julgados/);
  doc.querySelector("#infT").value = "STJ"; doc.querySelector("#infT").dispatchEvent(new w.Event("change"));
  await espera(300);
  assert.ok([...doc.querySelectorAll(".inf-trib")].every(e => e.textContent === "STJ"));
  const busca = doc.querySelector("#infQ"); busca.value = "zzzxxxqqq"; busca.dispatchEvent(new w.Event("input"));
  await espera(900);
  assert.equal(doc.querySelectorAll(".inf-item").length, 0);
  assert.match(doc.querySelector(".inf-lista").textContent, /Nada com esses filtros/);
  w.getS().infF.q = ""; await w.renderInformativos(); await espera(20);
  const caixa = doc.querySelector("[data-inf-lido]");
  caixa.checked = true; caixa.dispatchEvent(new w.Event("change"));
  assert.equal(Object.keys(w.getS().ajustes.inf.lidos).length, 1);
  assert.ok(caixa.closest(".inf-item").classList.contains("lido"));
});

test("aba Informativos: a marca de lido acompanha o julgado que mudou de posição na recoleta, uma vez só", async () => {
  const mapa = JSON.parse(aba.match(/^const INF_REPOS = (\{.*\});$/m)[1]);
  assert.ok(Object.keys(mapa).length > 90);
  const edicoes = {};
  for (const i of JSON.parse(ler("arquivos/informativos/indice.json"))) if (i.ano >= "2024") for (const e of JSON.parse(ler("arquivos/informativos/" + i.arquivo))) edicoes[i.tribunal + e.info] = e.itens.length;
  for (const [de, para] of Object.entries(mapa)) {
    assert.match(de, /^ST[FJ]\d+-\d+$/); if (para === 0) continue;
    const [ed, pos] = para.split("-");
    assert.equal(ed, de.split("-")[0], "a marca não muda de edição"); assert.ok(+pos < edicoes[ed], `${de} -> ${para}: posição que não existe`);
  }
  const destinos = Object.values(mapa).filter(Boolean);
  assert.equal(new Set(destinos).size, destinos.length, "dois itens antigos não caem no mesmo julgado");
  assert.equal(mapa["STF1162-3"], 0); assert.equal(mapa["STF1162-4"], "STF1162-3"); assert.equal(mapa["STJ880-15"], "STJ880-0");
  // no app: STF1162-3 era um item falso (sai), STF1162-4 era o julgado que hoje está na posição 3, STF1125-0 não mudou
  const w = ambiente();
  w.getS().ajustes.inf = { lidos: { "STF1162-3": 1, "STF1162-4": 1, "STJ880-15": 1, "STF1125-0": 1, "STF950-2": 1 } };
  await w.renderInformativos(); await espera(20);
  assert.deepEqual(Object.keys(w.getS().ajustes.inf.lidos).sort(), ["STF1125-0", "STF1162-3", "STF950-2", "STJ880-0"]);
  assert.equal(w.getS().ajustes.inf.pos, 2);
  // já convertido: uma marca nova em posição que consta do mapa não é mexida de novo
  w.getS().ajustes.inf.lidos["STF1162-4"] = 1;
  await w.renderInformativos(); await espera(20);
  assert.ok(w.getS().ajustes.inf.lidos["STF1162-4"] && w.getS().ajustes.inf.lidos["STF1162-3"]);
});

test("aba Informativos: áreas do ramo viram nomes legíveis", () => {
  const w = ambiente();
  assert.deepEqual(Array.from(w.infAreas("DIREITO PENAL, DIREITO PROCESSUAL PENAL")), ["Direito Penal", "Direito Processual Penal"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO ADMINISTRATIVO – MILITAR; CONCURSO PÚBLICO")), ["Direito Administrativo"]);
  assert.deepEqual(Array.from(w.infAreas("")), []);
  // o STF também separa o ramo do tema com — ou -: sem isso o filtro "Matéria" ganhava opções de 250 caracteres e alargava a tela no celular
  assert.deepEqual(Array.from(w.infAreas("DIREITO CONSTITUCIONAL — RECURSOS DESTINADOS À SAÚDE; ORÇAMENTO PÚBLICO; PROCESSO LEGISLATIVO")), ["Direito Constitucional"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO TRIBUTÁRIO - CONTRIBUIÇÕES SOCIAIS; PIS; COFINS")), ["Direito Tributário"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO EMPRESARIAL, RECUPERAÇÃO JUDICIAL")), ["Direito Empresarial", "Recuperação Judicial"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO DA PESSOA COM DEFICIÊNCIA")), ["Direito da Pessoa com Deficiência"]);
  assert.deepEqual(Array.from(w.infAreas("DIREITO TRIBUTÃRIO")), ["Direito Tributário"]);
});

test("aba Informativos: nenhuma matéria do filtro passa de 60 caracteres nos dados publicados", () => {
  const w = ambiente(), dir = new URL("../arquivos/informativos/", import.meta.url);
  const areas = new Set();
  for (const f of readdirSync(dir).filter(f => /^st[fj]-\d{4}\.json$/.test(f)))
    for (const ed of JSON.parse(readFileSync(new URL(f, dir), "utf8"))) for (const it of ed.itens) for (const a of w.infAreas(it.ramo)) areas.add(a);
  const longas = [...areas].filter(a => a.length > 60);
  assert.deepEqual(longas, []);
  assert.ok(areas.size > 10 && areas.size < 80, `${areas.size} matérias`);
});

test("aba Informativos no celular: filtros em grade, sem caixa mais larga que a tela", () => {
  const css = ler("index.html");
  assert.match(css, /\.inf-filtros select \{ min-width: 0; max-width: 100%;/);
  assert.match(css, /@media \(max-width: 560px\) \{\n  \.inf-hero[\s\S]*?\.inf-filtros \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test("aba Informativos publicada: menu, estilo, rota e atalho em Hoje, uma vez cada", () => {
  const html = ler("index.html"), app = ler("app-src.txt");
  assert.equal(html.split('id="tab-informativos"').length - 1, 1);
  assert.equal(html.split("/* ---- aba Informativos (STF e STJ) ---- */").length - 1, 1);
  assert.equal(app.split("// ===================== aba Informativos: STF e STJ").length - 1, 1);
  assert.equal(app.split("informativos: typeof renderInformativos").length - 1, 1);
  assert.equal(app.split('tab: "informativos"').length - 1, 1);
});
