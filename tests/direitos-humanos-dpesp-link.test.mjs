import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ler = arquivo => readFileSync(resolve(raiz, arquivo), "utf8");

// Em dezembro de 2026 o atalho saiu da Biblioteca, a pedido: o foco do app passou a ser a DPE/RN. O guia continua publicado no
// endereço dele e guardado para uso offline; só não há mais botão dentro do app.
test("a Biblioteca não traz mais o atalho do guia de Direitos Humanos DPESP, e o guia continua no lugar", () => {
  assert.doesNotMatch(ler("app-src.txt"), /id="dhLink"|direitos-humanos-dpesp\.html/);
  assert.ok(existsSync(resolve(raiz, "direitos-humanos-dpesp.html")), "o arquivo do guia precisa continuar existindo");
});

test("o guia é publicado e guardado para uso offline", () => {
  assert.match(ler("sw.js"), /"direitos-humanos-dpesp\.html"/);
  assert.match(ler(".github/workflows/pages.yml"), /cp [^\n]*direitos-humanos-dpesp\.html/);
});

test("versões de cache do service worker e do gate continuam iguais", () => {
  const sw = ler("sw.js").match(/const CACHE = "([^"]+)"/)[1];
  assert.equal(ler("gate.js").match(/APP_CACHE = "([^"]+)"/)[1], sw);
  assert.equal(ler("index.html").match(/APP_CACHE = "([^"]+)"/)[1], sw);
});
