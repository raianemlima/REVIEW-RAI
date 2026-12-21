// Usado na publicação (GitHub Actions): grava a versão de cada arquivo de dados da Pesquisa.
// Uso: node ferramentas/ci/versao_dados.mjs _site   →   _site/arquivos/dados-versao.json
//
// Informativos, Jurisprudência em Teses, súmulas e citações por artigo somam dezenas de MB e quase nunca mudam. O service
// worker (sw.js) guarda esses arquivos num cache que não troca de nome a cada publicação e usa este manifesto para saber
// se um arquivo mudou: a versão é o começo do SHA-256 do conteúdo publicado. Mesmo conteúdo, mesma versão (o aparelho
// não baixa de novo); arquivo alterado, versão nova (só ele é baixado outra vez).
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PASTAS_DE_DADOS = ["informativos", "jurisprudencia-em-teses", "sumulas", "citacoes"];

export function versoesDosDados(site) {
  const arquivos = {};
  for (const pasta of PASTAS_DE_DADOS) {
    const dir = join(site, "arquivos", pasta);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(f => f.endsWith(".json")).sort())
      arquivos[`arquivos/${pasta}/${f}`] = createHash("sha256").update(readFileSync(join(dir, f))).digest("hex").slice(0, 12);
  }
  return { v: 1, arquivos };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const site = process.argv[2];
  if (!site) { console.error("Uso: node versao_dados.mjs _site"); process.exit(1); }
  const m = versoesDosDados(site), n = Object.keys(m.arquivos).length;
  if (!n) { console.error("::error::nenhum arquivo de dados encontrado em " + join(site, "arquivos")); process.exit(1); }
  writeFileSync(join(site, "arquivos", "dados-versao.json"), JSON.stringify(m));
  console.log(`ok: versão de ${n} arquivos de dados em arquivos/dados-versao.json`);
}
