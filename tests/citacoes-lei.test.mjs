// Índice "jurisprudência que cita o artigo" (arquivos/citacoes/<lei>.json): gerado por ferramentas/conteudo/citacoes/citacoes_lei.mjs
// a partir do texto público dos Informativos (2019 em diante), da Jurisprudência em Teses e das súmulas do STF e do STJ. O
// leitor de Lei seca baixa só a lei aberta. recentes.json (o resumo de "Mudou desde que você leu") tem teste próprio.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pasta = resolve(raiz, "arquivos/citacoes");
const lerJson = f => JSON.parse(readFileSync(resolve(pasta, f), "utf8"));

test("há um arquivo por lei, o índice bate com os arquivos e cada citação aponta para um Informativo, uma edição das Teses ou uma súmula", () => {
  const indice = lerJson("indice.json");
  const arquivos = readdirSync(pasta).filter(f => !["indice.json", "recentes.json"].includes(f));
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
        assert.ok(["inf", "tes", "sum"].includes(c.s), `${lei} ${a}: fonte ${c.s}`);
        assert.ok(c.h && c.x && c.a && c.i !== undefined, `${lei} ${a}: campos h, x, a, i`);
        assert.ok(c.x.length <= 260);
        if (c.s === "inf") assert.match(c.a, /^(stf|stj)-\d{4}\.json$/); else if (c.s === "sum") assert.equal(c.a, "sumulas.json"); else assert.match(c.a, /^ramo-.*\.json$/);
      }
      total += d[a].length;
    }
    assert.equal(total >= indice.leis[lei].citacoes, true);
  }
  // as leis centrais do edital da DPE/RN estão cobertas
  for (const l of ["cf", "cpc", "cp", "cpp", "cc", "cdc", "eca", "lep", "lc80", "lmp", "lia", "l14133", "cadh"]) assert.ok(indice.leis[l], `sem índice para ${l}`);
  // com os Informativos de 2019 a 2023 e a recoleta de 2024 a 2026, o índice passou de 1.784 para 2.752 artigos com jurisprudência
  assert.ok(indice.leis.cpc.artigos > 600 && indice.leis.cf.artigos > 250 && indice.leis.cc.artigos > 500 && indice.leis.cpp.artigos > 250);
  assert.ok(Object.values(indice.leis).reduce((n, l) => n + l.artigos, 0) > 2500);
  // a citação ao art. 1.022 do CPC (embargos de declaração) existe e vem com texto
  const cpc = lerJson("cpc.json");
  assert.ok(cpc["1022"].some(c => /embargos/i.test(c.x)));
});

test("o índice cobre os Informativos de 2019 em diante: cada citação aponta para um arquivo e uma edição que existem", () => {
  const info = new URL("../arquivos/informativos/", import.meta.url);
  const edicoes = {};   // arquivo -> números das edições
  for (const i of JSON.parse(readFileSync(new URL("indice.json", info), "utf8"))) edicoes[i.arquivo] = new Set(JSON.parse(readFileSync(new URL(i.arquivo, info), "utf8")).map(e => e.info));
  assert.deepEqual([...new Set(Object.keys(edicoes).map(a => a.slice(4, 8)))].sort(), ["2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"]);
  const porAno = {};
  for (const lei of Object.keys(lerJson("indice.json").leis)) for (const [art, l] of Object.entries(lerJson(lei + ".json"))) {
    let antes = "9999-99-99";
    for (const c of l) {
      // do que entrou ou mudou por último para o mais antigo: vale a data de entrada (e) ou, sem ela, a de referência (d)
      assert.ok((c.e || c.d || "") <= antes, `${lei} art. ${art}: citações fora da ordem (mais recente primeiro)`); antes = c.e || c.d || "";
      if (c.s !== "inf") continue;
      assert.ok(edicoes[c.a] && edicoes[c.a].has(c.i), `${lei} art. ${art}: ${c.a} não tem a edição ${c.i}`);
      const ano = c.a.slice(4, 8); porAno[ano] = (porAno[ano] || 0) + 1;
      assert.ok(!/Ã[§£©¡³ª]/.test(c.x + c.h + (c.p || "")), `${lei} art. ${art}: texto com acento corrompido`);

    }
  }
  for (const ano of ["2019", "2020", "2021", "2022", "2023"]) assert.ok(porAno[ano] > 400, `poucas citações de ${ano}: ${porAno[ano]}`);
  // a Lei Orgânica da Defensoria ganhou artigos com os anos anteriores (eram 6)
  assert.ok(Object.keys(lerJson("lc80.json")).length >= 10);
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
