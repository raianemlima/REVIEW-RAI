// Índice "jurisprudência que cita este artigo": varre os Informativos (STF/STJ) e a Jurisprudência em Teses (STJ) públicos
// do app e anota, para cada lei da Lei seca e cada artigo, os julgados e teses que o citam ("art. 1.022 do CPC").
// Uso: node ferramentas/conteudo/citacoes/citacoes_lei.mjs <repo>   → arquivos/citacoes/<lei>.json + indice.json
// Só texto público; a lei em si (cifrada ou não) não entra aqui. A atribuição artigo→lei usa a lei nomeada perto da
// citação ou, sem nome, o ramo do julgado quando ele aponta para um só código.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, unlinkSync } from "node:fs";

const comoPrograma = /citacoes_lei\.mjs$/.test(String(process.argv[1] || ""));
const repo = process.argv[2] || ".";
const ler = f => JSON.parse(readFileSync(`${repo}/${f}`, "utf8"));

// id da lei no app → nomes pelos quais os julgados a citam (sem "art.")
const LEIS = {
  cf: /\b(CF\/?88|CRFB|CF|Constituição Federal|Constituição da República|Carta Magna|Lei Maior)\b/,
  cc: /\b(CC\/?2002|CC|Código Civil|Lei n?[º°.]?\s*10\.406)/,
  cp: /\b(CP|Código Penal|Decreto-Lei n?[º°.]?\s*2\.848)\b/,
  cpc: /\b(CPC\/?2015|CPC|Código de Processo Civil|Lei n?[º°.]?\s*13\.105)/,
  cpp: /\b(CPP|Código de Processo Penal|Decreto-Lei n?[º°.]?\s*3\.689)/,
  cdc: /\b(CDC|Código de Defesa do Consumidor|Lei n?[º°.]?\s*8\.078)/,
  eca: /\b(ECA|Estatuto da Criança e do Adolescente|Lei n?[º°.]?\s*8\.069)/,
  lep: /\b(LEP|Lei de Execução Penal|Lei n?[º°.]?\s*7\.210)/,
  lmp: /\b(Lei Maria da Penha|Lei n?[º°.]?\s*11\.340)/,
  drogas: /\b(Lei de Drogas|Lei Antidrogas|Lei n?[º°.]?\s*11\.343)/,
  desarm: /\b(Estatuto do Desarmamento|Lei n?[º°.]?\s*10\.826)/,
  epd: /\b(Estatuto da Pessoa com Deficiência|Lei Brasileira de Inclusão|LBI|Lei n?[º°.]?\s*13\.146)/,
  idoso: /\b(Estatuto d[ao] (Pessoa )?Idos[ao]|Lei n?[º°.]?\s*10\.741)/,
  lia: /\b(Lei de Improbidade Administrativa|LIA|Lei n?[º°.]?\s*8\.429)/,
  l8112: /\bLei n?[º°.]?\s*8\.112\b/, l8987: /\bLei n?[º°.]?\s*8\.987\b/, l9784: /\bLei n?[º°.]?\s*9\.784\b/,
  l14133: /\b(Nova Lei de Licitações|Lei de Licitações e Contratos|Lei n?[º°.]?\s*14\.133)/,
  lgpd: /\b(LGPD|Lei Geral de Proteção de Dados|Lei n?[º°.]?\s*13\.709)/,
  lindb: /\b(LINDB|Lei de Introdução às Normas do Direito Brasileiro|Decreto-Lei n?[º°.]?\s*4\.657)/,
  l10259: /\bLei n?[º°.]?\s*10\.259\b/, l12846: /\b(Lei Anticorrupção|Lei n?[º°.]?\s*12\.846)/, l12850: /\bLei n?[º°.]?\s*12\.850\b/,
  l12965: /\b(Marco Civil da Internet|Lei n?[º°.]?\s*12\.965)/, l13431: /\bLei n?[º°.]?\s*13\.431\b/, l13869: /\b(Lei de Abuso de Autoridade|Lei n?[º°.]?\s*13\.869)/,
  l14344: /\b(Lei Henry Borel|Lei n?[º°.]?\s*14\.344)/, l4717: /\b(Lei da Ação Popular|Lei n?[º°.]?\s*4\.717)/, l7347: /\b(Lei da Ação Civil Pública|LACP|Lei n?[º°.]?\s*7\.347)/,
  l7716: /\bLei n?[º°.]?\s*7\.716\b/, l8009: /\bLei n?[º°.]?\s*8\.009\b/, l8072: /\b(Lei dos Crimes Hediondos|Lei n?[º°.]?\s*8\.072)/, l8245: /\b(Lei do Inquilinato|Lei de Locações|Lei n?[º°.]?\s*8\.245)/,
  l9099: /\b(Lei dos Juizados Especiais|Lei n?[º°.]?\s*9\.099)/, l9296: /\bLei n?[º°.]?\s*9\.296\b/, l9455: /\b(Lei de Tortura|Lei n?[º°.]?\s*9\.455)/, l9605: /\b(Lei de Crimes Ambientais|Lei n?[º°.]?\s*9\.605)/,
  l9613: /\b(Lei de Lavagem|Lei n?[º°.]?\s*9\.613)/, l9807: /\bLei n?[º°.]?\s*9\.807\b/,
  lc80: /\b(LC|Lei Complementar|LONDP) n?[º°.]?\s*80(\/(19)?94)?\b|Lei Orgânica (Nacional )?da Defensoria/,
  cadh: /\b(CADH|Pacto de S[ãa]o Jos[ée]|Conven[çc][ãa]o Americana)/i,
};
// ramo do julgado → lei presumida quando a citação não nomeia a lei (só quando o ramo aponta para um código só)
const PADRAO_RAMO = [[/PROCESSUAL CIVIL/, "cpc"], [/PROCESSUAL PENAL/, "cpp"], [/\bPENAL\b/, "cp"], [/CONSTITUCIONAL/, "cf"], [/CONSUMIDOR/, "cdc"], [/CRIANÇA/, "eca"], [/EXECUÇÃO PENAL/, "lep"], [/\bCIVIL\b/, "cc"]];
const ART = /\bart(?:igo)?s?\.?\s*(\d{1,3}(?:\.\d{3})?|\d{1,4})\s*(?:º|o|°)?(?:-([A-Z]))?/gi;
// último artigo de cada lei: uma citação acima disso foi atribuída à lei errada (ex.: "art. 262" perto de "CF") e cai fora
export const MAX_ART = { cf: 250, cc: 2046, cp: 361, cpc: 1072, cpp: 811, cdc: 119, eca: 267, lep: 204, lmp: 46, drogas: 75, desarm: 37, epd: 127, idoso: 118, lia: 25, l8112: 253, l8987: 47, l9784: 70, l14133: 194, lgpd: 65, lindb: 30, lc80: 149, cadh: 82, l10259: 27, l12846: 31, l12850: 27, l12965: 32, l13431: 29, l13869: 45, l14344: 36, l4717: 22, l7347: 23, l7716: 22, l8009: 8, l8072: 13, l8245: 90, l9099: 97, l9296: 13, l9455: 4, l9605: 82, l9613: 18, l9807: 21 };

function leiPerto(texto, i, ramo) {
  const janela = texto.slice(i, i + 110);
  let melhor = null, pos = Infinity;
  for (const [id, rx] of Object.entries(LEIS)) { const m = janela.match(rx); if (m && m.index < pos) { pos = m.index; melhor = id; } }
  if (melhor) return melhor;
  const antes = texto.slice(Math.max(0, i - 40), i);
  for (const [id, rx] of Object.entries(LEIS)) if (rx.test(antes)) return id;
  for (const [rx, id] of PADRAO_RAMO) if (rx.test(ramo)) return id;
  return null;
}
function citacoes(texto, ramo) {
  const out = new Set(); let m;
  ART.lastIndex = 0;
  while ((m = ART.exec(texto))) {
    const lei = leiPerto(texto, m.index + m[0].length, ramo); if (!lei) continue;
    const n = m[1].replace(/\./g, "") + (m[2] ? "-" + m[2] : "");
    if (+n.replace(/-.*/, "") > (MAX_ART[lei] || 2100)) continue;
    out.add(lei + ":" + n);
  }
  return [...out];
}
const indice = {}; let nInf = 0, nTes = 0;
if (comoPrograma) gerar();
function gerar() {
const add = (chave, item) => { const [lei, art] = chave.split(":"); ((indice[lei] ||= {})[art] ||= []).push(item); };
for (const f of readdirSync(`${repo}/arquivos/informativos`).filter(f => /^(stf|stj)-\d{4}\.json$/.test(f))) {
  for (const ed of ler(`arquivos/informativos/${f}`)) for (const it of ed.itens || []) {
    const texto = [it.tema, it.tese, it.resumo, it.adicionais].filter(Boolean).join(" \n ");
    const cs = citacoes(texto, it.ramo || "");
    if (!cs.length) continue; nInf++;
    const x = String(it.tese || it.tema || it.resumo || "").trim().slice(0, 260); if (!x) continue;
    const base = { s: "inf", h: `${ed.tribunal} · Info ${ed.info} · ${ed.data.slice(8, 10)}/${ed.data.slice(5, 7)}/${ed.data.slice(0, 4)}`, x, p: String(it.processo || "").split(",")[0].slice(0, 60), d: ed.data, a: f, i: ed.info };
    for (const c of cs) add(c, base);
  }
}
for (const f of readdirSync(`${repo}/arquivos/jurisprudencia-em-teses`).filter(f => /^ramo-.*\.json$/.test(f))) {
  for (const ed of ler(`arquivos/jurisprudencia-em-teses/${f}`)) for (const t of ed.teses || []) {
    const cs = citacoes(String(t.texto || ""), ed.ramo || "");
    if (!cs.length || !String(t.texto || "").trim()) continue; nTes++;
    const base = { s: "tes", h: `STJ · Jurisprudência em Teses · ed. ${ed.edicao} (${ed.titulo})`, x: String(t.texto || "").slice(0, 260), d: ed.data || "", a: f, i: ed.edicao, n: t.n };
    for (const c of cs) add(c, base);
  }
}
// ordena por data (mais recente primeiro) e limita por artigo
let total = 0;
for (const lei of Object.keys(indice)) for (const art of Object.keys(indice[lei])) {
  const l = indice[lei][art].sort((a, b) => (b.d || "").localeCompare(a.d || ""));
  indice[lei][art] = l.slice(0, 14).map(({ d, ...r }) => r); total += indice[lei][art].length;
}
// um arquivo por lei (o leitor só baixa a lei aberta) e um índice com as contagens
mkdirSync(`${repo}/arquivos/citacoes`, { recursive: true });
for (const f of readdirSync(`${repo}/arquivos/citacoes`)) if (/^[a-z0-9]+\.json$/.test(f) && f !== "indice.json") unlinkSync(`${repo}/arquivos/citacoes/${f}`);
const resumo = {};
for (const lei of Object.keys(indice).sort()) {
  writeFileSync(`${repo}/arquivos/citacoes/${lei}.json`, JSON.stringify(indice[lei]));
  resumo[lei] = { artigos: Object.keys(indice[lei]).length, citacoes: Object.values(indice[lei]).reduce((n, l) => n + l.length, 0) };
}
writeFileSync(`${repo}/arquivos/citacoes/indice.json`, JSON.stringify({ gerado: new Date().toISOString().slice(0, 10), fontes: "Informativos STF/STJ (arquivos/informativos) e Jurisprudência em Teses STJ (arquivos/jurisprudencia-em-teses)", leis: resumo }));
console.log(`ok: ${Object.keys(indice).length} leis, ${Object.values(indice).reduce((n, l) => n + Object.keys(l).length, 0)} artigos, ${total} citações (${nInf} julgados de Informativos e ${nTes} teses com citação)`);
}
