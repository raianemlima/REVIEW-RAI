// Sela uma revisão de cartões com a chave pública do app, para ela ir ao GitHub sem expor o texto do baralho.
// Uso: node ferramentas/ajustes/selar_revisao.mjs revisao.json nome-em-minusculas
//
// Gera revisoes/<nome>.bin. Não precisa de segredo para selar (leiseca-cifrada/chave-publica.txt); só a publicação,
// com APP_SENHA, abre (ferramentas/ci/aplicar_revisoes.mjs). O JSON de entrada NÃO pode ir para o GitHub.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { selar } from "../ci/leiseca_selada.mjs";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [entrada, nome] = process.argv.slice(2);
if (!entrada || !/^[a-z0-9-]+$/.test(nome || "")) { console.error("Uso: node selar_revisao.mjs revisao.json nome-em-minusculas"); process.exit(1); }
const { $disciplinas = {}, ...cartoes } = JSON.parse(readFileSync(entrada, "utf8"));
const campos = new Set(["frente", "verso", "porque"]);
for (const [id, c] of Object.entries(cartoes)) {
  const ks = Object.keys(c);
  if (!ks.length || ks.some(k => !campos.has(k) || typeof c[k] !== "string" || !c[k].trim())) { console.error(`${id}: só frente, verso e porque, com texto.`); process.exit(1); }
}
const publica = (process.env.CHAVE_PUBLICA || readFileSync(join(raiz, "leiseca-cifrada", "chave-publica.txt"), "utf8")).trim();
const pasta = process.env.REVISOES_PASTA || join(raiz, "revisoes"); mkdirSync(pasta, { recursive: true });
writeFileSync(join(pasta, nome + ".bin"), selar(publica, gzipSync(Buffer.from(JSON.stringify({ ...cartoes, $disciplinas }), "utf8"), { level: 9 })));
console.log(`ok: ${nome}.bin selado (${Object.keys(cartoes).length} cartões, ${Object.keys($disciplinas).length} disciplinas)`);
