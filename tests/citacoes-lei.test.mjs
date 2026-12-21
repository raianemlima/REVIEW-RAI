// Índice "jurisprudência que cita o artigo" (arquivos/citacoes/<lei>.json): gerado por ferramentas/conteudo/citacoes/citacoes_lei.mjs
// a partir do texto público dos Informativos e da Jurisprudência em Teses. O leitor de Lei seca baixa só a lei aberta.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pasta = resolve(raiz, "arquivos/citacoes");
const lerJson = f => JSON.parse(readFileSync(resolve(pasta, f), "utf8"));

test("há um arquivo por lei, o índice bate com os arquivos e cada citação aponta para um Informativo ou uma edição das Teses", () => {
  const indice = lerJson("indice.json");
  const arquivos = readdirSync(pasta).filter(f => f !== "indice.json");
  assert.deepEqual(arquivos.sort(), Object.keys(indice.leis).map(l => l + ".json").sort());
  assert.match(indice.gerado, /^\d{4}-\d{2}-\d{2}$/);
  let total = 0;
  for (const f of arquivos) {
    const lei = f.replace(/\.json$/, ""), d = lerJson(f), arts = Object.keys(d);
    assert.equal(arts.length, indice.leis[lei].artigos, `${lei}: contagem de artigos`);
    for (const a of arts) {
      assert.match(a, /^\d{1,4}(-[A-Z])?$/, `${lei}: chave de artigo ${a}`);
      assert.ok(d[a].length >= 1 && d[a].length <= 14, `${lei} art. ${a}: ${d[a].length} citações`);
      for (const c of d[a]) {
        assert.ok(["inf", "tes"].includes(c.s), `${lei} ${a}: fonte ${c.s}`);
        assert.ok(c.h && c.x && c.a && c.i !== undefined, `${lei} ${a}: campos h, x, a, i`);
        assert.ok(c.x.length <= 260);
        if (c.s === "inf") assert.match(c.a, /^(stf|stj)-\d{4}\.json$/); else assert.match(c.a, /^ramo-.*\.json$/);
      }
      total += d[a].length;
    }
    assert.equal(total >= indice.leis[lei].citacoes, true);
  }
  // as leis centrais do edital da DPE/RN estão cobertas
  for (const l of ["cf", "cpc", "cp", "cpp", "cc", "cdc", "eca", "lep", "lc80", "lmp", "lia", "l14133", "cadh"]) assert.ok(indice.leis[l], `sem índice para ${l}`);
  assert.ok(indice.leis.cpc.artigos > 300 && indice.leis.cf.artigos > 150);
  // a citação ao art. 1.022 do CPC (embargos de declaração) existe e vem com texto
  const cpc = lerJson("cpc.json");
  assert.ok(cpc["1022"].some(c => /embargos/i.test(c.x)));
});

test("a atribuição artigo → lei não vaza: nenhuma chave passa do último artigo da lei", async () => {
  const cf = lerJson("cf.json"), indiceLeis = lerJson("indice.json").leis;
  // art. 5º da CF: o artigo mais citado da Constituição precisa estar no índice, com STF e STJ
  assert.ok(cf["5"] && cf["5"].length >= 5);
  const { MAX_ART } = await import("../ferramentas/conteudo/citacoes/citacoes_lei.mjs");
  assert.ok(MAX_ART.cf === 250 && MAX_ART.cpc === 1072);
  for (const [lei, maxArt] of Object.entries(MAX_ART)) {
    if (!indiceLeis[lei]) continue;
    for (const a of Object.keys(lerJson(lei + ".json"))) assert.ok(Number(a.split("-")[0]) <= maxArt, `${lei}: art. ${a} não existe nessa lei`);
  }
});
