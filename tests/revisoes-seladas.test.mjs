import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { parDaSenha, selar, ehSelado } from "../ferramentas/ci/leiseca_selada.mjs";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const script = join(raiz, "ferramentas/ci/aplicar_revisoes.mjs"), selador = join(raiz, "ferramentas/ajustes/selar_revisao.mjs");
const SENHA = "senha-de-teste", b64 = u => Buffer.from(u).toString("base64");
const publicaDe = s => b64(parDaSenha(s).publica);

async function chaveDeck(sal) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(SENHA), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: 1000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function site(deck) {
  const pasta = await mkdtemp(join(tmpdir(), "revisoes-")), sal = randomBytes(16), iv = randomBytes(12);
  await mkdir(join(pasta, "revisoes"));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveDeck(sal), gzipSync(Buffer.from(JSON.stringify(deck))));
  await writeFile(join(pasta, "deck.enc"), JSON.stringify({ v: 2, z: "gzip", it: 1000, s: b64(sal), iv: b64(iv), ct: b64(ct) }));
  return pasta;
}
async function ler(pasta) {
  const p = JSON.parse(await readFile(join(pasta, "deck.enc"), "utf8"));
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(p.iv, "base64") }, await chaveDeck(Buffer.from(p.s, "base64")), Buffer.from(p.ct, "base64"));
  return { sal: p.s, ct: p.ct, deck: JSON.parse(gunzipSync(Buffer.from(pt)).toString("utf8")) };
}
function rodar(pasta, env = {}) {
  const limpo = { ...process.env }; delete limpo.APP_SENHA; delete limpo.REVISOES_CHAVE;
  return spawnSync(process.execPath, [script, join(pasta, "index.html")], { cwd: pasta, env: { ...limpo, ...env }, encoding: "utf8" });
}
const selado = (rev, senha = SENHA) => selar(publicaDe(senha), gzipSync(Buffer.from(JSON.stringify(rev))));
async function comChave(chave, rev) {
  const iv = randomBytes(12), k = await crypto.subtle.importKey("raw", chave, "AES-GCM", false, ["encrypt"]);
  return Buffer.concat([iv, Buffer.from(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, gzipSync(Buffer.from(JSON.stringify(rev)))))]);
}
const baralho = () => ({
  disciplinas: [{ id: "cv", nome: "Civil", status: "a conferir" }, { id: "dc", nome: "Constitucional", status: "aprovado" }],
  cartoes: [{ id: "c-1", frente: "f1", verso: "v1", porque: "p1", tema: "t" }, { id: "c-2", frente: "f2", verso: "v2", porque: "p2" }],
});

test("revisão selada: basta APP_SENHA; troca só os campos previstos e a situação da disciplina, com o mesmo sal", async () => {
  const pasta = await site(baralho()), antes = await ler(pasta);
  await writeFile(join(pasta, "revisoes", "b.bin"), selado({ "c-1": { verso: "v1 novo", tema: "não pode" }, $disciplinas: { cv: { status: "revisto", nome: "não pode" } } }));
  const r = rodar(pasta, { APP_SENHA: SENHA });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ok: 1 campo\(s\) revisado\(s\) em 1 cartão\(ões\) e a situação de 1 disciplina\(s\)/);
  const depois = await ler(pasta), esperado = baralho();
  esperado.cartoes[0].verso = "v1 novo"; esperado.disciplinas[0].status = "revisto";
  assert.deepEqual(depois.deck, esperado);
  assert.equal(depois.sal, antes.sal);
  assert.match(rodar(pasta, { APP_SENHA: SENHA }).stdout, /já está com as revisões/, "rodar de novo não muda nada");
});

test("os dois formatos convivem, em ordem alfabética e campo a campo; sem REVISOES_CHAVE só o selado entra", async () => {
  const chave = randomBytes(32), antiga = await comChave(chave, { "c-1": { frente: "f1 antiga", verso: "v1 antiga" }, "c-2": { porque: "p2 antiga" } });
  const nova = selado({ "c-1": { verso: "v1 selada" } });
  for (const [env, c1, c2] of [
    [{ REVISOES_CHAVE: b64(chave) }, { frente: "f1 antiga", verso: "v1 selada" }, "p2 antiga"],
    [{}, { frente: "f1", verso: "v1 selada" }, "p2"],
  ]) {
    const pasta = await site(baralho());
    await writeFile(join(pasta, "revisoes", "a.bin"), antiga); await writeFile(join(pasta, "revisoes", "b.bin"), nova);
    const r = rodar(pasta, { APP_SENHA: SENHA, ...env });
    assert.equal(r.status, 0, r.stderr);
    const { deck } = await ler(pasta);
    assert.equal(deck.cartoes[0].frente, c1.frente); assert.equal(deck.cartoes[0].verso, c1.verso); assert.equal(deck.cartoes[1].porque, c2);
  }
});

test("sem senha, ou selado com outra senha, o baralho fica intacto e a publicação segue", async () => {
  const pasta = await site(baralho()), antes = await ler(pasta);
  await writeFile(join(pasta, "revisoes", "b.bin"), selado({ "c-1": { verso: "x" } }, "outra-senha"));
  for (const [env, aviso] of [[{}, /APP_SENHA não configurado/], [{ APP_SENHA: SENHA }, /não abre com a senha atual/]]) {
    const r = rodar(pasta, env);
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, aviso);
    assert.equal((await ler(pasta)).ct, antes.ct);
  }
});

test("selar_revisao gera arquivo sem texto legível e recusa campo vazio ou desconhecido", async () => {
  const pasta = await mkdtemp(join(tmpdir(), "selar-")), entrada = join(pasta, "r.json");
  const env = { ...process.env, CHAVE_PUBLICA: publicaDe(SENHA), REVISOES_PASTA: pasta };
  const sela = () => spawnSync(process.execPath, [selador, entrada, "nova"], { env, encoding: "utf8" });
  await writeFile(entrada, JSON.stringify({ "c-1": { verso: "texto do cartão" }, $disciplinas: { cv: { status: "s" } } }));
  assert.match(sela().stdout, /1 cartões, 1 disciplinas/);
  const buf = readFileSync(join(pasta, "nova.bin"));
  assert.ok(ehSelado(buf)); assert.ok(!buf.toString("latin1").includes("texto do"));
  for (const ruim of [{ verso: " " }, { tema: "x" }, {}]) { await writeFile(entrada, JSON.stringify({ "c-1": ruim })); assert.equal(sela().status, 1); }
});

test("as revisões do repositório estão cifradas: nada abre como texto, gzip ou JSON", () => {
  const pasta = join(raiz, "revisoes"), arqs = readdirSync(pasta);
  assert.ok(arqs.includes("conferencia-2027-01.bin"));
  for (const f of arqs) {
    assert.match(f, /^[a-z0-9-]+\.bin$/, "só .bin em revisoes/");
    const buf = readFileSync(join(pasta, f)), txt = buf.toString("latin1");
    for (const w of ["frente", "verso", "porque", "Lei ", "STJ", "Súmula", "art. "]) assert.ok(!txt.includes(w), `${f} não pode ter "${w}" legível`);
    assert.throws(() => gunzipSync(buf));
  }
  assert.ok(ehSelado(readFileSync(join(pasta, "conferencia-2027-01.bin"))));
});
