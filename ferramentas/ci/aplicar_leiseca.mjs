// Usado na publicação (GitHub Actions): insere no baralho cifrado a lei seca que fica fora do arquivo-fonte.
// Uso: APP_SENHA=... [LEISECA_CHAVE=...] node ferramentas/ci/aplicar_leiseca.mjs _site/index.html
//
// Duas origens, trocadas pelo id em DECK.leiseca (com os cartões de lacuna da lei, se houver):
// - texto oficial público em ferramentas/conteudo/dados/leiseca-publica/*.json (ex.: resoluções do CNJ);
// - lei seca do curso em leiseca-cifrada/*.bin, extraída por ferramentas/conteudo/leiseca_decodificada.py e cifrada por
//   ferramentas/ajustes/cifrar_leiseca.mjs. O .bin "selado" (LSX1) abre só com a senha do app (APP_SENHA), veja
//   ferramentas/ci/leiseca_selada.mjs; o .bin antigo, de chave simétrica, precisa do segredo LEISECA_CHAVE.
// Toda execução com APP_SENHA mostra no log a chave pública que sela a lei seca do curso para esta senha.
// O baralho é decifrado com APP_SENHA e cifrado de novo com o MESMO sal, como o aplicar_revisoes.mjs: quem já entrou
// continua abrindo o app offline. Sem APP_SENHA, não faz nada.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { parDaSenha, ehSelado, abrir } from "./leiseca_selada.mjs";
import { marcarLei } from "./grifos_auto.mjs";

const arq = process.argv[2], senha = process.env.APP_SENHA, chave = process.env.LEISECA_CHAVE;
const pasta = process.env.LEISECA_PASTA || "leiseca-cifrada";
const pastaPublica = process.env.LEISECA_PUBLICA || "ferramentas/conteudo/dados/leiseca-publica";
if (!arq) { console.error("Uso: node aplicar_leiseca.mjs index.html"); process.exit(1); }
const bins = existsSync(pasta) ? readdirSync(pasta).filter(f => f.endsWith(".bin")).sort() : [];
const publicas = existsSync(pastaPublica) ? readdirSync(pastaPublica).filter(f => f.endsWith(".json")).sort() : [];
if (!bins.length && !publicas.length) { console.log(`Nenhuma lei em ${pasta}/ nem em ${pastaPublica}/.`); process.exit(0); }
if (!senha) { console.log("::notice::Segredo APP_SENHA não configurado: lei seca extra não aplicada."); process.exit(0); }
const par = parDaSenha(senha), publicaB64 = par.publica.toString("base64");
console.log(`chave pública da lei seca do curso (pode ir para ${pasta}/chave-publica.txt): ${publicaB64}`);
const arqPublica = join(pasta, "chave-publica.txt");
if (existsSync(arqPublica) && readFileSync(arqPublica, "utf8").trim() !== publicaB64)
  console.log(`::warning::${arqPublica} não corresponde à senha atual do app: sele a lei seca do curso de novo com a chave pública acima.`);

const unb64 = s => Buffer.from(s, "base64"), b64 = u => Buffer.from(u).toString("base64");
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const leis = publicas.map(f => JSON.parse(readFileSync(join(pastaPublica, f), "utf8")));
const binsSelados = [], binsSimetricos = [];
for (const f of bins) (ehSelado(readFileSync(join(pasta, f))) ? binsSelados : binsSimetricos).push(f);
const aplicados = [...publicas];
for (const f of binsSelados) {
  try { leis.push(JSON.parse(gunzipSync(abrir(par, readFileSync(join(pasta, f)))).toString("utf8"))); aplicados.push(f); }
  catch { console.log(`::warning::${f} não abre com a senha atual do app (APP_SENHA): sele de novo com a chave pública acima. A lei ficou de fora.`); }
}
if (binsSimetricos.length && !chave) console.log(`::notice::Segredo LEISECA_CHAVE não configurado: ${binsSimetricos.join(", ")} não aplicado(s).`);
if (binsSimetricos.length && chave) {
  const kLei = await crypto.subtle.importKey("raw", unb64(chave.trim()), "AES-GCM", false, ["decrypt"])
    .catch(() => { console.error("::error::O segredo LEISECA_CHAVE não é uma chave válida (copie o arquivo chave-leiseca.txt inteiro)."); process.exit(1); });
  for (const f of binsSimetricos) {
    const buf = readFileSync(join(pasta, f));
    let pt;
    try { pt = Buffer.from(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.subarray(0, 12) }, kLei, buf.subarray(12))); }
    catch { console.error(`::error::O segredo LEISECA_CHAVE não abre ${f}. Confira o segredo.`); process.exit(1); }
    leis.push(JSON.parse(gunzipSync(pt).toString("utf8")));
    aplicados.push(f);
  }
}
if (!leis.length) process.exit(0);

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

// "@processo civil" -> id da disciplina do baralho cujo nome contém o termo. Civil e Penal nunca pegam as processuais
// nem a execução penal; os demais termos preferem a disciplina sem "processo" no nome e só caem nela se não houver outra.
function disciplina(ref) {
  if (!String(ref).startsWith("@")) return (deck.disciplinas || []).some(d => d.id === ref) ? ref : "";
  const termo = norm(ref.slice(1)), alternativas = { "processo civil": ["processo civil", "processual civil"], "processo penal": ["processo penal", "processual penal"] }[termo] || [termo];
  const nomes = (deck.disciplinas || []).map(d => [d, norm(`${d.nome || ""} ${d.curto || ""}`)]);
  const acha = evitaProcesso => nomes.find(([, n]) => {
    if ((termo === "civil" || termo === "penal") && /process|execu/.test(n)) return false;
    if (evitaProcesso && /process/.test(n)) return false;
    return alternativas.some(t => n.includes(t));
  });
  const achada = (/process/.test(termo) ? null : acha(true)) || acha(false);
  return achada ? achada[0].id : "";
}

const FONTE_CARTAO = "secundária: elaborado a partir do texto legal e dos grifos do material; confira a redação vigente";
// o leitor mostra a fonte da lei: sem nome de curso ou de produto comercial (o .bin selado pode trazer o rótulo antigo)
const COMERCIAL = /decorando|decodificad|cp ?iuris|curso/i;
const nomeNeutro = n => String(n || "").replace(/\s*·\s*Decodificad[oa]\b/i, " · com grifos");
const fonteNeutra = f => COMERCIAL.test(String(f || "")) ? "Lei seca grifada (material de estudo de uso pessoal da titular do app)" : f;
deck.leiseca ||= []; deck.cartoes ||= [];
let nLeis = 0, nCartoes = 0;
const novas = [], saiu = [];
const GRIFADA = /-dls$/;
for (const lei of leis) {
  const disc = disciplina(lei.disc);
  if (!disc) console.log(`::warning::${lei.id}: disciplina ${lei.disc} não existe no baralho; a lei entra sem disciplina e sem cartões.`);
  const item = { id: lei.id, nome: nomeNeutro(lei.nome), curto: lei.curto, disc, fonte: fonteNeutra(lei.fonte), completa: !!lei.completa, grupos: lei.grupos };
  // a versão completa (ex.: a do curso) entra no lugar da seleção antiga da mesma lei; os cartões da seleção ficam.
  // A antiga é a que a lei lista em "substitui". A lei grifada ("-dls") tira também, sem depender dessa lista, a versão
  // sem grifos de mesmo id (sem o "-dls") ou de mesmo rótulo curto: sem isso, as duas apareciam lado a lado (ECA e ECA).
  // Lei que já estava no baralho fica onde estava; lei nova vai para o fim, em ordem alfabética (abaixo).
  const grifada = GRIFADA.test(lei.id), idBase = String(lei.id).replace(GRIFADA, ""), rotulo = norm(lei.curto);
  const antiga = x => x.id !== lei.id && ((lei.substitui || []).includes(x.id) || (grifada && !GRIFADA.test(x.id) && (x.id === idBase || (!!rotulo && norm(x.curto) === rotulo))));
  const mesma = x => x.id === lei.id || antiga(x);
  for (const x of [...deck.leiseca, ...novas]) if (antiga(x)) saiu.push(`${x.id} (por ${lei.id})`);
  let pos = deck.leiseca.findIndex(mesma);
  deck.leiseca = deck.leiseca.filter((x, i) => i === pos || !mesma(x));
  // as leis públicas da mesma publicação ainda estão em "novas" (entram no fim, abaixo): a lei grifada também as substitui
  for (let i = novas.length - 1; i >= 0; i--) if (mesma(novas[i])) novas.splice(i, 1);
  if (pos >= 0) { pos = deck.leiseca.findIndex(mesma); deck.leiseca[pos] = item; }
  else novas.push(item);
  nLeis++;
  const prefixo = `ls-${lei.id}`;
  deck.cartoes = deck.cartoes.filter(c => !String(c.id).startsWith(prefixo));
  if (!disc) continue;
  let ord = deck.cartoes.reduce((m, c) => Math.max(m, c.ord || 0), 0);
  const cont = {};
  for (const c of lei.cartoes || []) {
    cont[c.g] = (cont[c.g] || 0) + 1;
    deck.cartoes.push({ id: `${prefixo}${c.g + 1}-${String(cont[c.g]).padStart(3, "0")}`, disc, ord: ++ord, tema: `Lei seca ${lei.curto}: ${c.tema}`, tipo: "lei_seca",
      frente: c.frente, verso: c.verso, porque: c.porque, origem: c.origem, abr: "nucleo_comum", peso: 5, inc: 5, fonte: FONTE_CARTAO });
    nCartoes++;
  }
}
deck.leiseca.push(...novas.sort((a, b) => String(a.curto).localeCompare(String(b.curto), "pt", { numeric: true })));
// marcação colorida automática em toda lei seca do baralho que não tem os grifos do curso
let nMarcadas = 0;
for (const lei of deck.leiseca) if (!(lei.grupos || []).some(g => (g.itens || []).some(i => i.g))) nMarcadas += marcarLei(lei) ? 1 : 0;
const iv = randomBytes(12);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gzipSync(Buffer.from(JSON.stringify(deck), "utf8"), { level: 9 })));
writeFileSync(caminhoDeck, JSON.stringify({ ...enc, z: "gzip", iv: b64(iv), ct: b64(ct) }));
console.log(`ok: ${nLeis} lei(s) e ${nCartoes} cartão(ões) de lei seca no baralho (${aplicados.join(", ")}); marcação automática em ${nMarcadas} lei(s)`);
if (saiu.length) console.log(`versões antigas fora do leitor: ${saiu.join(", ")}`);
