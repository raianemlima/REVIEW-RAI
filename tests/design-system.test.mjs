import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const css = readFileSync(new URL('../arquivos/interface.css', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));

test('tokens: a paleta Premium Jurídico vive só nos blocos :root e nada de hex se espalha pelos componentes', () => {
  const claro = css.match(/:root\[data-rd-design="figma"\] \{[\s\S]*?\n\}/)?.[0];
  assert.ok(claro, 'bloco de tokens do tema claro ausente');
  for (const [token, valor] of [['--rd-brand', '#173b32'], ['--rd-bg', '#f4f1e9'], ['--rd-ink', '#252b29'], ['--rd-gold', '#b99a62']]) {
    assert.match(claro, new RegExp(`${token}: ${valor};`), `${token} deveria valer ${valor}`);
  }
  for (const grupo of ['--s-1', '--r-md', '--t-body', '--dur', '--ease', '--z-nav', '--nav-w', '--rd-shadow', '--c-primary', '--c-accent', '--f-read']) {
    assert.match(claro, new RegExp(`${grupo}:`), `token ${grupo} ausente`);
  }
  const escuro = css.match(/:root\[data-rd-design="figma"\]\[data-theme="dark"\] \{[\s\S]*?\n\}/)?.[0];
  assert.match(escuro, /--rd-brand: #8fc7ae;/);
  assert.match(escuro, /--accent-ink: var\(--rd-on-brand\);/);
  const foraDosTokens = css.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /#[0-9a-f]{3,8}\b/i.test(l) && !/^\s*--/.test(l));
  assert.deepEqual(foraDosTokens, [], 'hex fora das declarações de token');
  assert.equal((css.match(/"Rubik"/g) || []).length, 1, 'a pilha Rubik só deve aparecer no token --f-ui');
  assert.equal((css.match(/"IBM Plex Mono"/g) || []).length, 1);
  assert.equal((css.match(/"Newsreader"/g) || []).length, 1);
});

test('tokens: a cor da barra do sistema e o manifesto seguem a mesma paleta', () => {
  assert.match(index, /<meta name="theme-color" content="#f4f1e9" media="\(prefers-color-scheme: light\)">/);
  assert.match(index, /<meta name="theme-color" content="#151917" media="\(prefers-color-scheme: dark\)">/);
  assert.equal(manifest.background_color, '#f4f1e9');
  assert.equal(manifest.theme_color, '#173b32');
  assert.match(index, /revisao-dpe-menu/, 'o estado do menu recolhido deve ser restaurado antes do primeiro pixel');
});

test('componentes globais e preferências do sistema têm regras na camada do design', () => {
  for (const seletor of ['.rd-skeleton', '.rd-empty', '[data-tip]::after', '.rd-compact-toggle', '.rd-page strong', 'button[data-rd-grupo]::before', '.onb-card', '.toast', '.chk label:has(input:checked)']) {
    assert.ok(css.includes(seletor), `regra para ${seletor} ausente`);
  }
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(prefers-contrast: more\)/);
  assert.match(css, /\[data-rd-nav="compacto"\] \{ --nav-w: var\(--nav-w-compact\); \}/);
});

// Shell real (header + main do index.html) com o app e um baralho fictício, como em interface-design.test.mjs.
const html = index.match(/<header class="top">[\s\S]*?<\/header>/)?.[0] + index.match(/<main class="wrap" id="main"><\/main>/)?.[0];
const app = readFileSync(new URL('../app-src.txt', import.meta.url), 'utf8').replace(/\nboot\(\);\s*$/, '\n');
const motorInicio = index.indexOf('// Motor de revisão:');
const motor = index.slice(motorInicio, index.indexOf('</script>', motorInicio));
const metacognicao = readFileSync(new URL('../arquivos/metacognicao.js', import.meta.url), 'utf8');
const interfaceDesign = readFileSync(new URL('../arquivos/interface.js', import.meta.url), 'utf8');

function ambiente(antesDaInterface = () => {}) {
  const dom = new JSDOM(`<!doctype html><html><head><meta name="theme-color" content="#000"></head><body>${html}</body></html>`, { url: 'https://fixture.invalid/', runScripts: 'outside-only', pretendToBeVisual: true });
  Object.defineProperty(dom.window, 'innerWidth', { configurable: true, writable: true, value: 1280 });
  dom.window.scrollTo = () => {};
  dom.window.fetch = () => { throw new Error('Rede não permitida nos testes.'); };
  const ctx = dom.getInternalVMContext();
  const run = code => vm.runInContext(code, ctx);
  const cartoes = Array.from({ length: 12 }, (_, i) => ({ id: 'c' + i, disc: 'dc', tema: 'Tema', abr: 'nucleo_comum', tipo: 'conceito', frente: 'F' + i, verso: 'V' + i, porque: 'P', inc: 3, peso: 3, ord: i, origem: 'Fixture' }));
  run(`const DECK = ${JSON.stringify({ versao: 'fixture', disciplinas: [{ id: 'dc', nome: 'Direito Constitucional', curto: 'Constitucional', peso: 1 }], cartoes })};`);
  run(motor); run(app);
  run(`S.mode = 'local'; S.ajustes.metaOn = false; S.ajustes.onboard = true; S.ajustes.som = false; S.ajustes.vibra = false; ensureAj();`);
  run(metacognicao); antesDaInterface(run); run(interfaceDesign);
  return { dom, run, doc: dom.window.document, close: () => dom.window.close() };
}
const pronto = a => new Promise((ok, erro) => { const t0 = Date.now(); (function ver() { if (a.doc.documentElement.dataset.rdInterfaceReady === 'true') return ok(); if (Date.now() - t0 > 1500) return erro(new Error('interface.js não ficou pronto')); a.dom.window.setTimeout(ver, 25); })(); });

test('cabeçalho mostra o título da página real e o menu agrupa as abas sem criar ou duplicar botões', async () => {
  const a = ambiente(); await pronto(a);
  try {
    const { doc } = a;
    assert.equal(doc.querySelectorAll('.rd-page').length, 1);
    assert.equal(doc.querySelector('#rdTitulo').textContent, 'Hoje');
    a.run(`go('biblioteca')`);
    assert.equal(doc.querySelector('#rdTitulo').textContent, 'Biblioteca');
    a.run(`go('busca')`);
    assert.equal(doc.querySelector('#rdTitulo').textContent, 'Busca');
    a.run(`go('estatisticas')`);
    assert.equal(doc.querySelector('#rdTitulo').textContent, 'Progresso');
    assert.equal(doc.querySelector('#tab-hoje').dataset.rdGrupo, 'Rotina');
    assert.equal(doc.querySelector('#tab-biblioteca').dataset.rdGrupo, 'Conteúdo');
    assert.equal(doc.querySelector('#tab-estatisticas').dataset.rdGrupo, 'Acompanhamento');
    assert.equal(doc.querySelectorAll('[data-rd-grupo]').length, 3);
    assert.equal(doc.querySelectorAll('#tabs button').length, 11, 'nenhum item de navegação foi criado ou removido');
    a.run(interfaceDesign);
    assert.equal(doc.querySelectorAll('.rd-page').length, 1);
    assert.equal(doc.querySelectorAll('#rdCompactar').length, 1);
  } finally { a.close(); }
});

test('menu recolhido: o botão alterna o estado, persiste na chave própria e não mexe nas abas', async () => {
  const a = ambiente(); await pronto(a);
  try {
    const { doc } = a, raiz = doc.documentElement, botao = doc.querySelector('#rdCompactar');
    assert.equal(raiz.dataset.rdNav, undefined);
    botao.click();
    assert.equal(raiz.dataset.rdNav, 'compacto');
    assert.equal(botao.getAttribute('aria-pressed'), 'true');
    assert.equal(a.run(`localStorage.getItem('revisao-dpe-menu')`), 'compacto');
    assert.equal(a.run(`localStorage.getItem('revisao-dpe-tema')`), null, 'o tema não é tocado');
    doc.querySelector('#tab-sessao').click();
    assert.equal(a.run('S.tab'), 'sessao');
    assert.equal(raiz.dataset.rdNav, 'compacto');
    botao.click();
    assert.equal(raiz.dataset.rdNav, undefined);
    assert.equal(a.run(`localStorage.getItem('revisao-dpe-menu')`), null);
  } finally { a.close(); }
});

test('estado recolhido salvo é reaplicado ao montar o shell', async () => {
  const a = ambiente(run => run(`localStorage.setItem('revisao-dpe-menu', 'compacto')`));
  await pronto(a);
  try {
    assert.equal(a.doc.documentElement.dataset.rdNav, 'compacto');
    assert.equal(a.doc.querySelector('#rdCompactar').getAttribute('aria-pressed'), 'true');
  } finally { a.close(); }
});
