import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(raiz, "index.html"), "utf8"), app = readFileSync(join(raiz, "app-src.txt"), "utf8");
const motor = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m => m[1]).find(s => s.includes("function priority("));

test("Ajustes: explica a situação das disciplinas e usa o edital da DPE/RN já publicado", async () => {
  const dom = new JSDOM('<!doctype html><html><body><header><button id="goBusca"></button><button id="goAjustes"></button><span id="save"></span><nav id="tabs"></nav></header><main id="main"></main></body></html>', { url: "https://fixture.invalid/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window, run = s => vm.runInContext(s, dom.getInternalVMContext());
  w.scrollTo = () => {};
  try {
    run(`const DECK = ${JSON.stringify({ versao: "f", disciplinas: [{ id: "cv", nome: "Direito Civil", curto: "Civil", peso: 1, status: "situação (conferir)" }], cartoes: [] })};`);
    run(motor); run(app); run("S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; ensureAj(); go('ajustes');");
    await new Promise(r => setTimeout(r, 50));   // a tela termina tarefas assíncronas antes de a janela fechar
    const texto = w.document.querySelector("#main").textContent.replace(/\s+/g, " ");
    assert.match(texto, /Direito Civil situação \(conferir\)/, "a situação da disciplina continua à vista");
    assert.match(texto, /“Pendências revistas” quer dizer que os cartões marcados para conferir foram relidos/);
    assert.match(texto, /4 grupos de 25 questões/);
    assert.match(texto, /prova objetiva da DPE\/RN está prevista para 04\/04\/2027/);
    assert.doesNotMatch(texto, /ainda não publicado|até o edital dividir/);
  } finally { w.close(); }
});
