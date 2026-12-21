import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app-src.txt", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const itens = JSON.parse(app.match(/^const NOV_PUBLICO = (\[.*\]);\n/m)[1]);
const por = Object.fromEntries(itens.map(n => [n.id, n]));

const LOTE = {
  "nv-2026-11-lei15556": ["Lei 15.556/2026", "2026-11-27"],
  "nv-2026-11-lei15555": ["Lei 15.555/2026", "2026-11-26"],
  "nv-2026-11-lei15559": ["Lei 15.559/2026", "2026-11-30"],
  "nv-2026-11-lei15557": ["Lei 15.557/2026", "2026-11-27"],
  "nv-2026-12-ec142": ["Emenda Constitucional 142/2026", "2026-12-03"],
  "nv-2026-12-lc240": ["Lei Complementar 240/2026", "2026-12-04"],
};

test("Novidades: normas relevantes da varredura de dezembro entram completas e sem duplicatas", () => {
  assert.equal(new Set(itens.map(i => i.id)).size, itens.length, "ids repetidos");
  for (const [id, [lei, pub]] of Object.entries(LOTE)) {
    const n = por[id];
    assert.ok(n, id);
    assert.equal(n.tipo, "lei", id);
    assert.equal(n.lei, lei, id);
    assert.equal(n.pub, pub, id);
    for (const c of ["titulo", "resumo", "temas", "mudou", "dpe", "prova", "lacunas", "fonte"]) {
      assert.ok(n[c] && n[c].length, `${id}: campo ${c}`);
    }
    for (const p of n.papeis) assert.ok(["defesa", "assistido", "coletivo"].includes(p), `${id}: ${p}`);
    assert.ok(n.treino.length >= 3 && n.treino.every(t => t.q && typeof t.a === "boolean" && t.e), `${id}: treino`);
    for (const l of n.lacunas) assert.equal(l.f.split("____").length, 2, `${id}: ${l.f}`);
  }
});

test("Varredura: normas orçamentárias e sem resumo verificado ficam registradas como deixadas de lado", () => {
  const estado = JSON.parse(readFileSync(new URL("../ferramentas/conteudo/dados/varredura-estado.json", import.meta.url), "utf8"));
  assert.equal(estado.lei.desde, 15559);
  for (const n of [15527, 15528, 15529, 15530, 15531, 15532, 15533, 15534, 15535, 15536, 15537, 15538, 15539, 15540, 15541, 15542, 15543, 15544, 15545, 15546, 15547, 15548, 15549, 15550, 15551, 15552, 15553, 15554, 15558]) {
    assert.ok(estado.lei.deixadas.includes(n), `Lei ${n}`);
  }
  assert.deepEqual(estado.lcp.deixadas, [239]);
  assert.equal(estado.lcp.desde, 240);
  assert.equal(estado.emc.desde, 142);
});
