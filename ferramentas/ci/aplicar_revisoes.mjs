// Usado na publicação (GitHub Actions): aplica no baralho cifrado do index.html as revisões de texto de cartões.
// Uso: APP_SENHA=... REVISOES_CHAVE=... node ferramentas/ci/aplicar_revisoes.mjs _site/index.html
//
// As revisões ficam em revisoes/*.bin e valem em ordem alfabética (a última ganha). Há dois formatos:
//   - selado com a senha do app (LSX1, gere com ferramentas/ajustes/selar_revisao.mjs): só precisa de APP_SENHA;
//   - cifrado com a chave do segredo REVISOES_CHAVE (gere com ferramentas/ajustes/cifrar_revisao.mjs).
// Cada uma é um JSON {"id-do-cartao": {"frente": "...", "verso": "...", "porque": "..."}}. A chave opcional "$disciplinas"
// ({"id": {"status": "..."}}) troca a situação mostrada em Ajustes. O script decifra o baralho com APP_SENHA, troca só esses
// campos e cifra de novo com o MESMO sal, como o injetar_arquivos.mjs. Revisão que não pode ser aberta por falta de segredo fica de fora.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { abrir, ehSelado, parDaSenha } from "./leiseca_selada.mjs";

const arq = process.argv[2], senha = process.env.APP_SENHA, chave = process.env.REVISOES_CHAVE, pasta = "revisoes";
if (!arq) { console.error("Uso: node aplicar_revisoes.mjs index.html"); process.exit(1); }
const bins = existsSync(pasta) ? readdirSync(pasta).filter(f => f.endsWith(".bin")).sort() : [];
if (!bins.length) { console.log("Nenhuma revisão em revisoes/."); process.exit(0); }
if (!senha) { console.log("::notice::Segredo APP_SENHA não configurado: revisões de cartões não aplicadas."); process.exit(0); }

const unb64 = s => Buffer.from(s, "base64"), b64 = u => Buffer.from(u).toString("base64");
const lidos = bins.map(f => ({ f, buf: readFileSync(join(pasta, f)) }));
const comChave = lidos.filter(x => !ehSelado(x.buf)), par = lidos.length > comChave.length ? parDaSenha(senha) : null;
if (comChave.length && !chave) console.log(`::notice::Segredo REVISOES_CHAVE não configurado: ${comChave.map(x => x.f).join(", ")} não aplicado(s).`);
const kRev = comChave.length && chave ? await crypto.subtle.importKey("raw", unb64(chave.trim()), "AES-GCM", false, ["decrypt"])
  .catch(() => { console.error("::error::O segredo REVISOES_CHAVE não é uma chave válida (copie o arquivo chave-revisoes.txt inteiro)."); process.exit(1); }) : null;
const rev = {}, situacoes = {}, usados = [];
for (const { f, buf } of lidos) {
  const selado = ehSelado(buf);
  if (!selado && !kRev) continue;
  let pt;
  try { pt = selado ? abrir(par, buf) : Buffer.from(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.subarray(0, 12) }, kRev, buf.subarray(12))); }
  catch {
    // Selado com outra senha (a senha do app mudou): avisa e segue, como nos e-books. Com a chave própria, é erro de configuração.
    if (selado) { console.log(`::warning::${f} não abre com a senha atual do app: sele de novo com ferramentas/ajustes/selar_revisao.mjs.`); continue; }
    console.error(`::error::O segredo REVISOES_CHAVE não abre ${f}. Confira o segredo.`); process.exit(1);
  }
  const { $disciplinas = {}, ...porCartao } = JSON.parse(gunzipSync(pt).toString("utf8"));
  // Campo a campo: uma revisão que só mexe no "porque" não desfaz o "verso" trocado por outra.
  for (const [id, novo] of Object.entries(porCartao)) rev[id] = { ...rev[id], ...novo };
  Object.assign(situacoes, $disciplinas);
  usados.push(f);
}
if (!usados.length) { console.log("Nenhuma revisão pôde ser aberta: baralho mantido."); process.exit(0); }

const caminhoDeck = join(dirname(arq), "deck.enc");
let enc;
try { enc = JSON.parse(readFileSync(caminhoDeck, "utf8")); }
catch (cause) { console.error(`::error::deck.enc ausente, ilegível ou inválido: ${cause.message}`); process.exit(1); }
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(enc.s), iterations: enc.it, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
let pt;
try { pt = Buffer.from(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(enc.iv) }, key, unb64(enc.ct))); }
catch { console.error("::error::A senha do segredo APP_SENHA não abre o baralho deste index.html."); process.exit(1); }
const deck = JSON.parse((enc.z === "gzip" ? gunzipSync(pt) : pt).toString("utf8"));

const porId = Object.fromEntries((deck.cartoes || []).map(c => [c.id, c]));
let campos = 0, cartoes = 0; const faltam = [];
for (const [id, novo] of Object.entries(rev)) {
  const c = porId[id]; if (!c) { faltam.push(id); continue; }
  let mudou = false;
  for (const k of ["frente", "verso", "porque"]) if (k in novo && c[k] !== novo[k]) { c[k] = novo[k]; campos++; mudou = true; }
  if (mudou) cartoes++;
}
let disciplinas = 0;
for (const d of deck.disciplinas || []) {
  const status = situacoes[d.id]?.status;
  if (typeof status === "string" && d.status !== status) { d.status = status; disciplinas++; }
}
if (faltam.length) console.log(`::warning::${faltam.length} cartão(ões) da revisão não existem no baralho: ${faltam.slice(0, 15).join(", ")}`);
if (!campos && !disciplinas) { console.log("Baralho já está com as revisões: nada a fazer."); process.exit(0); }
const iv = randomBytes(12);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gzipSync(Buffer.from(JSON.stringify(deck), "utf8"), { level: 9 })));
writeFileSync(caminhoDeck, JSON.stringify({ ...enc, z: "gzip", iv: b64(iv), ct: b64(ct) }));
console.log(`ok: ${campos} campo(s) revisado(s) em ${cartoes} cartão(ões)${disciplinas ? ` e a situação de ${disciplinas} disciplina(s)` : ""} (${usados.join(", ")})`);
