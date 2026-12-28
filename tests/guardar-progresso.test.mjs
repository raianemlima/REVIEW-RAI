// O progresso fica no IndexedDB (espaço maior) com espelho no localStorage. O código de persistência do app roda aqui com um
// IndexedDB em memória e um localStorage de mentira com limite, para conferir migração, espaço cheio, falhas e escolha de cópia.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { IDBFactory } from "fake-indexeddb";

const app = readFileSync(new URL("../app-src.txt", import.meta.url), "utf8");
const trecho = (inicio, fim) => { const a = app.indexOf(inicio), b = app.indexOf(fim, a); assert.ok(a >= 0 && b > a, inicio); return app.slice(a, b); };
const linha = p => trecho(p, "\n");
const LS = "revisao-dpe-v1";
const tick = (ms = 40) => new Promise(r => setTimeout(r, ms));
const cartao = (last, reps = 1) => ({ s: 2, d: 5, last, reps, due: last + 3 });
const progresso = (cards, extra = {}) => ({ ajustes: { minutos: 15 }, cards, logs: {}, flags: {}, ...extra });

function aparelho() { const m = new Map(); return { idb: new IDBFactory(), ls: m, limite: Infinity }; }
// abre o app no aparelho: cada chamada é uma abertura nova, com a memória zerada e o que estiver guardado
function abrir(ap, { indexedDB = ap.idb, semIdb = false, navigator = {} } = {}) {
  const rotulos = [], desenhos = [];
  const ctx = vm.createContext({
    ...(semIdb ? {} : { indexedDB }), navigator, setTimeout, clearTimeout, console, structuredClone,
    localStorage: {
      getItem: k => ap.ls.has(k) ? ap.ls.get(k) : null, removeItem: k => ap.ls.delete(k),
      setItem: (k, v) => { if (String(v).length > ap.limite) throw Object.assign(new Error("cheio"), { name: "QuotaExceededError" }); ap.ls.set(k, String(v)); },
    },
    location: { reload: () => { ctx.recarregou = true; } },
    rotulos, desenhos,
  });
  vm.runInContext([
    'const DEFAULTS = { minutos: 10 }, SO_LOCAL = ["som"]; const S = { ajustes: { ...DEFAULTS }, cards: {}, logs: {}, flags: {}, mode: "local" };',
    'const $ = () => ({ set textContent(t) { rotulos.push(t); } }); const lblLocal = () => "salvo"; const plug = () => null; const isNative = () => false;',
    'const NATIVE_FILE = "x"; let _nsTimer = null; const lembreteSync = () => {}, ensureAj = () => {}, applyMeus = () => {}, checkConq = () => {}, infJunta = () => ({}); const estudoEmAndamento = () => false; const render = () => desenhos.push(1);',
    trecho("function nativeSave(", "function b64ToBlob"), trecho("async function apagarTudo(", "// ====="),
    linha("function cadMesclar("), trecho("function mesclar(", "class SyncErro"),
    trecho('const LS = "revisao-dpe-v1"', "function queue("),
    "Object.assign(globalThis, { S, localSave, localLoad, apagarTudo, pedirPersistencia, GDB_ESPERA, ESPELHO_MAX, gdbUsar });",
  ].join("\n"), ctx);
  return ctx;
}
const guardado = async (ctx, chave = "atual") => { const t = await ctx.gdbUsar("readonly", s => s.get(chave)); return t == null ? null : JSON.parse(t); };

test("migração: o progresso que já existia é lido, passa para o espaço maior e fica uma cópia intocada", async () => {
  const ap = aparelho(), antigo = JSON.stringify(progresso({ a: cartao(10) })); ap.ls.set(LS, antigo);
  const x = abrir(ap); await x.localLoad(); await tick();
  assert.deepEqual(Object.keys(x.S.cards), ["a"]); assert.equal(x.S.ajustes.minutos, 15);
  assert.equal(ap.ls.get(LS), antigo, "abrir o app não mexe no localStorage");
  assert.deepEqual((await guardado(x)).cards, JSON.parse(antigo).cards);
  x.S.cards.b = cartao(11); x.localSave(); await tick();
  assert.deepEqual(Object.keys((await guardado(x)).cards), ["a", "b"]);
  assert.deepEqual(await guardado(x, "antes-da-migracao"), JSON.parse(antigo), "a cópia de antes não muda com o uso");
  assert.deepEqual(Object.keys(JSON.parse(ap.ls.get(LS)).cards), ["a", "b"], "o espelho acompanha, e uma versão antiga do app ainda lê");
});

test("localStorage apagado ou corrompido: o progresso volta do IndexedDB", async () => {
  for (const estrago of [ap => ap.ls.clear(), ap => ap.ls.set(LS, '{"cards":')]) {
    const ap = aparelho(), x = abrir(ap); await x.localLoad(); x.S.cards.a = cartao(10); x.localSave(); await tick();
    estrago(ap);
    const y = abrir(ap); await y.localLoad();
    assert.deepEqual(Object.keys(y.S.cards), ["a"]);
  }
});

test("localStorage cheio: salva mesmo assim, sem aviso de erro, e reabre com o progresso mais novo", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad(); x.S.cards.a = cartao(10); x.localSave(); await tick();
  ap.limite = 10; x.S.cards.b = cartao(11); x.localSave(); await tick();
  assert.equal(x.rotulos.at(-1), "salvo");
  assert.deepEqual(Object.keys(JSON.parse(ap.ls.get(LS)).cards), ["a"], "o espelho parou no tempo");
  const y = abrir(ap); await y.localLoad();
  assert.deepEqual(Object.keys(y.S.cards), ["a", "b"]);
});

test("histórico muito grande deixa de ir para o localStorage, para sobrar espaço para a conta", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad();
  x.S.flags.g = { nota: "x".repeat(x.ESPELHO_MAX + 1), ts: 1 }; x.localSave(); await tick();
  assert.equal(ap.ls.has(LS), false); assert.equal(x.rotulos.at(-1), "salvo");
  const y = abrir(ap); await y.localLoad(); assert.ok(y.S.flags.g);
});

test("sem IndexedDB o app continua como antes; sem nenhum dos dois, avisa", async () => {
  const ap = aparelho(), x = abrir(ap, { semIdb: true }); await x.localLoad();
  x.S.cards.a = cartao(10); x.localSave(); assert.equal(x.rotulos.at(-1), "salvo");
  const y = abrir(ap, { semIdb: true }); await y.localLoad(); assert.deepEqual(Object.keys(y.S.cards), ["a"]);
  ap.limite = 0; y.localSave(); assert.match(y.rotulos.at(-1), /sem onde salvar/);
});

test("versão antiga do app usada no meio do caminho: vale a cópia com o estudo mais recente", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad(); x.S.cards.a = cartao(10); x.localSave(); await tick();
  const depois = Date.now() + 1000;   // a versão antiga grava só no localStorage e sem o carimbo de hora
  ap.ls.set(LS, JSON.stringify(progresso({ a: cartao(10), b: cartao(11) }, { logs: { "2026-12": { k: [depois, "b", 3, -1, 1] } } })));
  const y = abrir(ap); await y.localLoad(); await tick();
  assert.deepEqual(Object.keys(y.S.cards), ["a", "b"]);
  assert.deepEqual(Object.keys((await guardado(y)).cards), ["a", "b"]);
});

test("IndexedDB indisponível numa abertura: o que foi estudado nela se soma ao que estava guardado", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad(); x.S.cards.a = cartao(10); x.localSave(); await tick();
  ap.ls.clear();   // só o IndexedDB tem o cartão a
  const y = abrir(ap, { semIdb: true }); await y.localLoad(); y.S.cards.b = cartao(11); y.localSave();
  const z = abrir(ap); await z.localLoad(); await tick();
  assert.deepEqual(Object.keys(z.S.cards).sort(), ["a", "b"]);
  assert.deepEqual(Object.keys((await guardado(z)).cards).sort(), ["a", "b"]);
});

test("IndexedDB lento: o app abre sem esperar para sempre e junta o progresso quando a leitura chega", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad(); x.S.cards.a = cartao(10); x.localSave(); await tick();
  ap.ls.clear(); let soltar;
  const lento = { open: (...a) => { const r = {}; soltar = () => { const real = ap.idb.open(...a); real.onsuccess = () => { r.result = real.result; r.onsuccess(); }; }; return r; } };
  const y = abrir(ap, { indexedDB: lento }); await y.localLoad();
  assert.deepEqual(Object.keys(y.S.cards), [], "abriu com o que tinha");
  y.S.cards.b = cartao(11); y.localSave();
  soltar(); await tick();
  assert.deepEqual(Object.keys(y.S.cards).sort(), ["a", "b"]); assert.equal(y.desenhos.length, 1);
  assert.deepEqual(Object.keys((await guardado(y)).cards).sort(), ["a", "b"]);
});

test("conexão derrubada pelo sistema (iPhone em segundo plano): a gravação seguinte reabre o banco", async () => {
  const ap = aparelho(), x = abrir(ap); await x.localLoad();
  await x.gdbUsar("readonly", s => { s.transaction.db.close(); return s.get("atual"); });
  x.S.cards.a = cartao(10); x.localSave(); await tick();
  assert.deepEqual(Object.keys((await guardado(x)).cards), ["a"]);
});

test("Apagar tudo apaga todas as cópias, e nada volta na próxima abertura", async () => {
  const ap = aparelho(); ap.ls.set(LS, JSON.stringify(progresso({ a: cartao(10) })));
  const x = abrir(ap); await x.localLoad(); x.localSave(); await tick();
  await x.apagarTudo(); assert.equal(x.recarregou, true); assert.equal(ap.ls.has(LS), false);
  const y = abrir(ap); await y.localLoad();
  assert.deepEqual(Object.keys(y.S.cards), []); assert.equal(await guardado(y), null); assert.equal(await guardado(y, "antes-da-migracao"), null);
});

test("Apagar tudo com o IndexedDB fora do ar: o apagado não volta quando ele responde de novo", async () => {
  const ap = aparelho(); ap.ls.set(LS, JSON.stringify(progresso({ a: cartao(10) })));
  const x = abrir(ap); await x.localLoad(); x.localSave(); await tick();
  const y = abrir(ap, { semIdb: true }); await y.localLoad(); await y.apagarTudo();
  const z = abrir(ap, { semIdb: true }); await z.localLoad(); assert.deepEqual(Object.keys(z.S.cards), []);
  z.S.cards.b = cartao(11); z.localSave();
  const w = abrir(ap); await w.localLoad(); await tick();
  assert.deepEqual(Object.keys(w.S.cards), ["b"]);
  assert.deepEqual(Object.keys((await guardado(w)).cards), ["b"]); assert.equal(await guardado(w, "antes-da-migracao"), null);
});

test("pede para o navegador não apagar os dados, uma vez por abertura e só se ainda não foi concedido", async () => {
  const pedir = async (jaTem, userAgent) => { let n = 0; const x = abrir(aparelho(), { navigator: { userAgent, storage: { persisted: async () => jaTem, persist: async () => { n++; return true; } } } }); await x.pedirPersistencia(); return n; };
  assert.equal(await pedir(false, "Chrome/140 Safari/537"), 1);
  assert.equal(await pedir(true, "Chrome/140 Safari/537"), 0);
  assert.equal(await pedir(false, "Gecko/20100101 Firefox/140.0"), 0, "o Firefox abriria uma pergunta na tela");
  await abrir(aparelho(), { navigator: {} }).pedirPersistencia();
  assert.match(app, /await localLoad\(\); setSave\(lblLocal\(\)\); pedirPersistencia\(\);/);
});
