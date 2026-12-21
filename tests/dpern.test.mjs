import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import vm from "node:vm";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ler = f => readFileSync(join(raiz, f), "utf8");
function catalogos() {
  const ctx = { window: {} }; vm.createContext(ctx);
  for (const f of ["arquivos/cronograma-taxonomia.js", "arquivos/cronograma-conteudo.js", "arquivos/cronograma-pesos.js"]) vm.runInContext(ler(f), ctx);
  return ctx.window;
}
const embutido = (nome) => { const a = ler("app-src.txt"), i = a.indexOf(`const ${nome} = `); return JSON.parse(a.slice(i + nome.length + 9, a.indexOf(";\n", i)).replace(/<\\\//g, "</")); };

test("III Concurso da DPE/RN no Cronograma: as 12 matérias do Edital nº 1/2026 (Cebraspe), 4 grupos de 25 e o plano estratégico", () => {
  const w = catalogos(), rn = w.DPE_CONTEUDOS_EDITAIS["rn-2026"], pesos = w.DPE_PESOS_EDITAIS["rn-2026"];
  assert.ok(rn, "rn-2026 no catálogo"); assert.equal(w.DPE_CONTEUDOS_EDITAIS["rn-2025"], undefined, "o regulamento incompleto saiu do catálogo");
  assert.equal(rn.disciplinas.length, 12);
  assert.equal(rn.relatorio, true, "com o edital completo, entra no relatório de frequência");
  assert.equal(rn.cargo, "defensor"); assert.equal(rn.plano, "plano-dpern-2027.html");
  assert.match(rn.fonte, /Edital nº 1 – DPE\/RN – Defensor, de 1º de dezembro de 2026 \(Cebraspe\)/);
  assert.equal(rn.fonteUrl, "http://www.cebraspe.org.br/concursos/dpe_rn_26_defensor");
  // Contagens lidas do item 17.2 do edital: o último item de cada matéria é o de jurisprudência ou o último numerado.
  const esperado = { direito_constitucional: 42, direito_administrativo: 15, principios_institucionais: 12, direito_penal: 17, direito_processual_penal: 30, execucao_penal: 14, direito_civil: 47, direito_processual_civil: 35, direito_do_consumidor: 8, direitos_humanos: 16, direitos_difusos_coletivos: 35, direito_crianca_adolescente: 18 };
  assert.deepEqual(Object.fromEntries(rn.disciplinas.map(d => [d.id, d.topicos.length])), esperado);
  const topicos = rn.disciplinas.flatMap(d => d.topicos);
  assert.equal(topicos.length, 289);
  for (const t of topicos) {
    assert.match(t.pagina, /^Edital nº 1 – DPE\/RN – Defensor \(1º\/12\/2026\), item 17\.2, p\. (5[5-9]|6[0-9])$/, t.id);
    assert.match(t.texto, /^\d{1,2} \S/, t.id); assert.ok(t.titulo.length > 3 && t.titulo.length <= 142, t.id);
    assert.doesNotMatch(t.texto, /ausente no PDF|BLOCO [IV]+|===== PÁGINA/, t.id);
  }
  // numeração sequencial dentro de cada matéria e nenhuma palavra partida conhecida da extração
  for (const d of rn.disciplinas) d.topicos.forEach((t, i) => assert.equal(+t.texto.match(/^(\d+) /)[1], i + 1, d.id + " " + t.id));
  const tudo = topicos.map(t => t.texto).join(" ");
  for (const partida of ["De fensoria", "Co nstitucionais", "nu lidades", "Órgão s", "18.072", "/200 3"]) assert.ok(!tudo.includes(partida), partida);
  assert.ok(tudo.includes("Lei Federal nº 8.072/1990") && tudo.includes("Lei Complementar Estadual nº 251/03"));
  // leis citadas nos itens (campo leis): alimentam a ordem de leitura da lei seca e os vínculos com o baralho
  const leis = new Set(topicos.flatMap(t => t.leis));
  for (const l of ["Lei Complementar nº 80/1994", "Lei nº 14.133/2021", "Lei nº 11.340/2006", "Código de Defesa do Consumidor", "Estatuto da Criança e do Adolescente", "Lei nº 8.072/1990"]) assert.ok(leis.has(l), l);
  // quadro da objetiva: 4 grupos de 25, só com canônicos do próprio programa; a nota explica a eliminação e os pesos da nota final
  assert.equal(pesos.tipo, "grupos");
  assert.deepEqual(Array.from(pesos.grupos, g => g.valor), [25, 25, 25, 25]);
  const canonicos = new Set(rn.disciplinas.flatMap(d => d.canonicais));
  for (const g of pesos.grupos) { for (const s of g.subjects) assert.ok(canonicos.has(s), s); assert.match(g.evidencia, /subitem 7\.1/); }
  assert.match(pesos.nota, /cinco opções/); assert.match(pesos.nota, /2\/9, as discursivas 4\/9/);
  assert.match(ler("arquivos/cronograma.js"), /\["rn-2026","RN",2026,"DPE\/RN · III Concurso · Edital 1\/2026 \(Cebraspe\)"\]/);
  assert.match(ler("app-src.txt"), /E\["rn-2026"\] \? "rn-2026"/);
  assert.match(ler("arquivos/dashboard-editais.js"), /programa\?\.relatorio !== false/);
  assert.deepEqual(JSON.parse(ler("ferramentas/conteudo/dados/dpern/rn-2026.json")).disciplinas.map(d => d.topicos.length), Object.values(esperado), "o JSON gerado pelo extrator é o que está no catálogo");
});

test("prova da DPE/RN 2015 (Cespe) para resolver no app: 100 questões, gabarito definitivo e anuladas", () => {
  const p = embutido("PROVAS_PUBLICO").find(x => x.id === "dpe-rn-2015");
  assert.ok(p, "dpe-rn-2015 embutida em PROVAS_PUBLICO");
  assert.equal(p.gabarito, "definitivo");
  assert.equal(p.questoes.length, 100);
  assert.deepEqual(p.questoes.map(q => q.n), Array.from({ length: 100 }, (_, i) => i + 1));
  assert.deepEqual(p.questoes.filter(q => q.gabarito === "X").map(q => q.n), [14, 35, 37, 97]);
  for (const q of p.questoes) {
    assert.deepEqual(Object.keys(q.alternativas), ["A", "B", "C", "D", "E"], `questão ${q.n}`);
    assert.match(q.gabarito, /^[A-EX]$/);
    assert.ok(q.enunciado.length > 20 && q.materia, `questão ${q.n}`);
    assert.doesNotMatch(q.enunciado + Object.values(q.alternativas).join(" "), /CEBRASPE – DPERN|\|\|208DPERN|Espaço livre/);
  }
  assert.equal(p.questoes[0].gabarito, "A");
  assert.equal(p.questoes[99].gabarito, "B");
  assert.equal(p.questoes.find(q => q.n === 81).gabarito, "C");
});

test("documentos oficiais da DPE/RN publicados sem metadados pessoais e listados em Provas anteriores", () => {
  const pasta = join(raiz, "documentos/dpe-rn"), arquivos = readdirSync(pasta).sort();
  assert.deepEqual(arquivos, ["dpe-rn-2015-edital-abertura.pdf", "dpe-rn-2015-gabarito-definitivo.pdf", "dpe-rn-2015-prova-objetiva.pdf", "res-344-2025-regulamento-iii-concurso.pdf"]);
  for (const f of arquivos) {
    const bin = readFileSync(join(pasta, f)).toString("latin1");
    assert.doesNotMatch(bin, /jacson|gisele|\/Author|x:xmpmeta/i, f);
  }
  const provas = embutido("DPE_PUBLICO").provas.filter(v => v.orgao === "DPE-RN");
  assert.deepEqual(provas.map(v => v.ano), [2025, 2015]);
  const links = provas.flatMap(v => v.links.map(l => l.url));
  assert.deepEqual(links.map(u => u.replace("documentos/dpe-rn/", "")).sort(), arquivos);
  assert.deepEqual(JSON.parse(ler("ferramentas/conteudo/dados/defensoria.json")).provas.filter(v => v.orgao === "DPE-RN"), provas);
  assert.match(ler(".github/workflows/pages.yml"), /cp -r documentos _site\//);
});
