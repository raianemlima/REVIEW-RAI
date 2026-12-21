// Dados da Pesquisa (Informativos, Teses do STJ, súmulas, citações) ficam num cache que sobrevive à troca de versão do app.
// O service worker é executado aqui com um armazenamento de cache e uma rede de mentira, para conferir o que de fato é
// baixado: uma vez por arquivo, de novo só quando a versão do arquivo muda no manifesto, e nada quando não há internet.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import { PASTAS_DE_DADOS, versoesDosDados } from "../ferramentas/ci/versao_dados.mjs";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const ORIGEM = "https://app.test";

// Resposta, cache e rede mínimos, com a mesma interface que o sw.js usa
class Resposta {
  constructor(corpo, ok = true) { this.corpo = corpo; this.ok = ok; this.status = ok ? 200 : 404; }
  clone() { return new Resposta(this.corpo, this.ok); }
  async json() { return JSON.parse(this.corpo); }
  static error() { const r = new Resposta("", false); r.erro = true; return r; }
}
const abs = u => new URL(typeof u === "string" ? u : u.url, ORIGEM + "/").href;
function ambiente(nomeDoCache, estado) {
  // estado = { caches: Map(nome → Map(url → Resposta)), rede: { caminho: corpo }, online, pedidos: [] }
  const cache = nome => {
    if (!estado.caches.has(nome)) estado.caches.set(nome, new Map());
    const m = estado.caches.get(nome);
    const acha = (u, op) => { const alvo = abs(u); if (m.has(alvo)) return m.get(alvo).clone(); if (op && op.ignoreSearch) for (const [k, v] of m) if (k.split("?")[0] === alvo.split("?")[0]) return v.clone(); };
    return { match: async (u, op) => acha(u, op), put: async (u, r) => { m.set(abs(u), r); }, delete: async u => m.delete(abs(u)), keys: async () => [...m.keys()].map(url => ({ url })), addAll: async () => {} };
  };
  const ctx = {
    URL, Date, JSON, Promise, Math, Response: Resposta, Request: class { constructor(url, op) { this.url = abs(url); Object.assign(this, op); } },
    caches: {
      open: async nome => cache(nome), keys: async () => [...estado.caches.keys()], delete: async nome => estado.caches.delete(nome),
      match: async (u, op) => { for (const nome of estado.caches.keys()) { const r = await cache(nome).match(u, op); if (r) return r; } },
    },
    fetch: async u => { const url = abs(u), caminho = new URL(url).pathname.slice(1); estado.pedidos.push(caminho); if (!estado.online) throw new Error("sem rede"); return caminho in estado.rede ? new Resposta(estado.rede[caminho]) : new Resposta("", false); },
    eventos: {},
  };
  ctx.self = { addEventListener: (tipo, fn) => { ctx.eventos[tipo] = fn; }, location: { origin: ORIGEM, href: ORIGEM + "/sw.js" }, clients: { claim: async () => {} }, skipWaiting() {} };
  vm.createContext(ctx);
  vm.runInContext(ler("sw.js").replace(/const CACHE = "[^"]+"/, `const CACHE = "${nomeDoCache}"`), ctx);
  const pedir = async caminho => { let resp; ctx.eventos.fetch({ request: { method: "GET", url: ORIGEM + "/" + caminho, mode: "cors" }, respondWith: p => { resp = p; } }); return await resp; };
  const ativar = async () => { let p; ctx.eventos.activate({ waitUntil: x => { p = x; } }); await p; };
  return { pedir, ativar, ctx };
}
const manifesto = versoes => JSON.stringify({ v: 1, arquivos: versoes });
const STF = "arquivos/informativos/stf-2019.json", SUM = "arquivos/sumulas/sumulas.json", MANI = "arquivos/dados-versao.json";

test("o arquivo de dados é baixado uma vez, fica no cache de dados e sobrevive à troca de versão do app", async () => {
  const estado = { caches: new Map(), online: true, pedidos: [], rede: { [MANI]: manifesto({ [STF]: "aaa111", [SUM]: "sss111" }), [STF]: '{"julgados":1}', [SUM]: '{"sumulas":1}' } };
  const v1 = ambiente("app-v1", estado);
  assert.equal((await v1.pedir(STF)).corpo, '{"julgados":1}');
  assert.deepEqual(estado.pedidos, [MANI, STF], "manifesto e arquivo, uma vez cada");
  assert.ok(estado.caches.get("revisao-dpe-dados").has(`${ORIGEM}/${STF}?v=aaa111`), "guardado no cache de dados, com a versão na chave");
  assert.ok(!estado.caches.has("app-v1") || !estado.caches.get("app-v1").has(`${ORIGEM}/${STF}`), "e não no cache da versão do app");
  estado.pedidos.length = 0;
  assert.equal((await v1.pedir(STF)).corpo, '{"julgados":1}');
  assert.deepEqual(estado.pedidos, [], "o segundo pedido não usa a rede (manifesto relido só a cada 5 minutos)");
  // app atualizado: service worker novo, cache do app com outro nome, e o cache antigo do app é apagado
  estado.caches.set("app-v1", new Map([[`${ORIGEM}/index.html`, new Resposta("velho")]]));
  const v2 = ambiente("app-v2", estado);
  await v2.ativar();
  assert.deepEqual([...estado.caches.keys()].sort(), ["revisao-dpe-dados"], "a ativação apaga o cache do app anterior e preserva o de dados");
  estado.pedidos.length = 0;
  assert.equal((await v2.pedir(STF)).corpo, '{"julgados":1}');
  assert.deepEqual(estado.pedidos, [MANI], "depois da atualização, só o manifesto é conferido: o arquivo não é baixado de novo");
});

test("só o arquivo que mudou é baixado outra vez, e a versão anterior sai do cache", async () => {
  const estado = { caches: new Map(), online: true, pedidos: [], rede: { [MANI]: manifesto({ [STF]: "aaa111", [SUM]: "sss111" }), [STF]: "v1-stf", [SUM]: "v1-sum" } };
  const a = ambiente("app-v1", estado);
  await a.pedir(STF); await a.pedir(SUM);
  // nova publicação: as súmulas mudaram, o Informativo de 2019 não
  estado.rede[MANI] = manifesto({ [STF]: "aaa111", [SUM]: "sss222" }); estado.rede[SUM] = "v2-sum";
  const b = ambiente("app-v2", estado); await b.ativar();
  estado.pedidos.length = 0;
  assert.equal((await b.pedir(STF)).corpo, "v1-stf"); assert.equal((await b.pedir(SUM)).corpo, "v2-sum");
  assert.deepEqual(estado.pedidos, [MANI, SUM], "o Informativo veio do aparelho; só as súmulas foram baixadas");
  const chaves = [...estado.caches.get("revisao-dpe-dados").keys()].filter(k => k.includes("sumulas"));
  assert.deepEqual(chaves, [`${ORIGEM}/${SUM}?v=sss222`], "a cópia antiga das súmulas foi removida");
});

test("sem internet: o que já foi baixado responde; versão nova sem rede cai na cópia anterior; o que nunca foi baixado falha", async () => {
  const estado = { caches: new Map(), online: true, pedidos: [], rede: { [MANI]: manifesto({ [STF]: "aaa111", [SUM]: "sss111" }), [STF]: "stf", [SUM]: "sum" } };
  const a = ambiente("app-v1", estado);
  await a.pedir(STF);
  estado.online = false;
  const b = ambiente("app-v1", estado);   // app reaberto sem rede: o manifesto vem da cópia guardada
  assert.equal((await b.pedir(STF)).corpo, "stf");
  const falhou = await b.pedir(SUM);
  assert.ok(falhou.erro, "arquivo nunca baixado, sem rede: erro de verdade, não uma página");
  // manifesto novo chegou, mas a rede caiu antes de o arquivo baixar: serve a cópia anterior
  estado.online = true; estado.rede[MANI] = manifesto({ [STF]: "aaa222", [SUM]: "sss111" });
  const c = ambiente("app-v2", estado);
  estado.rede[STF] = undefined; const rede = c.ctx.fetch;
  c.ctx.fetch = async u => { if (abs(u).endsWith("stf-2019.json")) throw new Error("caiu"); return rede(u); };
  assert.equal((await c.pedir(STF)).corpo, "stf");
});

test("sem manifesto, ou para arquivo fora dele, vale o caminho comum; os demais arquivos do app não mudam de comportamento", async () => {
  const estado = { caches: new Map(), online: true, pedidos: [], rede: { [STF]: "stf", "arquivos/interface.css": "css", [MANI.replace("dados-versao", "outro")]: "x" } };
  const a = ambiente("app-v1", estado);
  assert.equal((await a.pedir(STF)).corpo, "stf");
  await new Promise(r => setTimeout(r, 5));
  assert.ok(estado.caches.get("app-v1").has(`${ORIGEM}/${STF}`), "sem manifesto (prévia local, por exemplo), o dado vai para o cache do app, como antes");
  assert.equal((await a.pedir("arquivos/interface.css")).corpo, "css");
  await new Promise(r => setTimeout(r, 5));
  assert.ok(estado.caches.get("app-v1").has(`${ORIGEM}/arquivos/interface.css`), "o resto do app continua no cache versionado");
  assert.ok(!(estado.caches.get("revisao-dpe-dados") || new Map()).has(`${ORIGEM}/arquivos/interface.css`));
});

test("a publicação gera o manifesto com a versão de cada arquivo de dados, antes de carimbar o cache", () => {
  const site = mkdtempSync(join(tmpdir(), "dados-"));
  for (const p of PASTAS_DE_DADOS) mkdirSync(join(site, "arquivos", p), { recursive: true });
  writeFileSync(join(site, "arquivos/informativos/stf-2019.json"), "[1]"); writeFileSync(join(site, "arquivos/informativos/leia.txt"), "fora");
  writeFileSync(join(site, "arquivos/sumulas/sumulas.json"), "[2]");
  const m = versoesDosDados(site);
  assert.deepEqual(Object.keys(m.arquivos), ["arquivos/informativos/stf-2019.json", "arquivos/sumulas/sumulas.json"]);
  assert.match(m.arquivos["arquivos/sumulas/sumulas.json"], /^[0-9a-f]{12}$/);
  writeFileSync(join(site, "arquivos/sumulas/sumulas.json"), "[3]");
  const n = versoesDosDados(site);
  assert.notEqual(n.arquivos["arquivos/sumulas/sumulas.json"], m.arquivos["arquivos/sumulas/sumulas.json"], "conteúdo novo, versão nova");
  assert.equal(n.arquivos["arquivos/informativos/stf-2019.json"], m.arquivos["arquivos/informativos/stf-2019.json"], "conteúdo igual, mesma versão");
  // as pastas reais do app estão todas cobertas pelo padrão do service worker
  const real = Object.keys(versoesDosDados(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")).arquivos);
  assert.ok(real.length >= 60, `arquivos de dados no repositório: ${real.length}`);
  const rx = new RegExp(ler("sw.js").match(/const DADO_RX = \/(.+?)\/, MANIFESTO/)[1]);
  for (const f of real) assert.ok(rx.test("/" + f), `o service worker trata ${f} como dado`);
  const wf = ler(".github/workflows/pages.yml");
  assert.ok(wf.includes("node ferramentas/ci/versao_dados.mjs _site"));
  assert.ok(wf.indexOf("versao_dados.mjs") > wf.indexOf("cp -r icons fonts screenshots arquivos _site/") && wf.indexOf("versao_dados.mjs") < wf.indexOf("carimbar_cache.mjs") && wf.indexOf("versao_dados.mjs") < wf.indexOf("validar_site.mjs"));
});
