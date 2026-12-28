// Liga cada assunto dos editais do Cronograma aos julgados que ficam fora do baralho:
// Informativos do STF e do STJ (arquivos/informativos/) e Jurisprudência em Teses do STJ (arquivos/jurisprudencia-em-teses/).
// Esses dados pesam ~25 MB e só baixam quando a aba é aberta; por isso a ligação é calculada aqui, pelo sentido
// (ligacao_sentido.mjs), e gravada num índice pequeno que o Cronograma carrega. Assunto sem julgado seguro fica sem julgado.
//
//   node ferramentas/conteudo/cronograma_juris.mjs            # grava arquivos/cronograma-juris.json
//   node ferramentas/conteudo/cronograma_juris.mjs --checar   # só confere se o índice está em dia (sai com 1 se não estiver)
//
// Rode de novo depois de atualizar os informativos, as teses ou os editais.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { preparar, relacionar } from "./ligacao_sentido.mjs";

const RAIZ = new URL("../../", import.meta.url), caminho = f => fileURLToPath(new URL(f, RAIZ));
const lerJson = f => JSON.parse(readFileSync(caminho(f), "utf8"));
export const SAIDA = "arquivos/cronograma-juris.json", POR_ASSUNTO = 3;

function carregarApp() {
  const ctx = { window: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ["arquivos/cronograma-taxonomia.js", "arquivos/cronograma-conteudo.js", "arquivos/cronograma-motor.js"]) vm.runInContext(readFileSync(caminho(f), "utf8"), ctx, { filename: f });
  const motor = ctx.window.DPE_CRONOGRAMA_MOTOR || ctx.DPE_CRONOGRAMA_MOTOR;
  return { motor, programas: ctx.window.DPE_CONTEUDOS_EDITAIS, canonicas: ctx.window.DPE_DISCIPLINAS_CANONICAS || [] };
}

const curto = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; };
const processoCurto = p => curto(String(p || "").split(/\s*,|\s+Rel\.|\s+relator/i)[0], 60);
// busca que o botão "Ver em Informativos" preenche: o processo ou, sem número (segredo de justiça), o começo do título
const buscaDoInformativo = (processo, titulo) => (/segredo (de justi|judicial)/i.test(processo) ? "" : processoCurto(processo)) || curto(titulo, 60);

export function julgados() {
  const itens = [], lista = [];
  const pasta = "arquivos/informativos/";
  for (const arq of readdirSync(caminho(pasta)).filter(f => /^(stf|stj)-\d{4}\.json$/.test(f)).sort()) {
    for (const ed of lerJson(pasta + arq)) ed.itens.forEach((it, i) => {
      const titulo = it.titulo || it.tema || "", processo = it.processo || it.fecho || "";
      if (!titulo && !it.tese) return;
      if (!it.tese && /acolheu a proposta de afeta/i.test(titulo)) return;   // aviso de afetação de repetitivo: ainda não há tese
      const k = `inf:${ed.tribunal}${ed.info}-${i}`;
      itens.push({ k, f: "inf", trib: ed.tribunal, rot: `${ed.tribunal} · Informativo ${ed.info}`, tit: curto(titulo, 140), txt: curto(it.tese || it.resumo, 220), q: buscaDoInformativo(processo, titulo) });
      lista.push({ k, ramo: it.ramo || "", cabeca: titulo, tese: it.tese || "", resumo: it.resumo || "" });
    });
  }
  const jt = "arquivos/jurisprudencia-em-teses/", ramoDe = new Map(lerJson(jt + "indice.json").map(e => [e.edicao, e.ramo]));
  for (const arq of readdirSync(caminho(jt)).filter(f => f.startsWith("ramo-")).sort()) {
    for (const ed of lerJson(jt + arq)) for (const t of ed.teses || []) {
      if (/CANCELAMENTO|cancelad[ao]/.test(t.texto || "")) continue;
      const k = `jt:${ed.edicao}-${t.n}`;
      // busca: o começo da própria tese (o título da edição repete em várias edições do mesmo tema)
      itens.push({ k, f: "jt", trib: "STJ", rot: `Jurisprudência em Teses · ed. ${ed.edicao}, tese ${t.n}`, tit: curto(ed.titulo, 100), txt: curto(t.texto, 220), q: String(t.texto).split(/\s+/).slice(0, 8).join(" "), ed: ed.edicao });
      lista.push({ k, ramo: ed.ramo || ramoDe.get(ed.edicao) || "", cabeca: ed.titulo, tese: t.texto });
    }
  }
  return { itens, lista };
}

export function gerar() {
  const { motor, programas, canonicas } = carregarApp(), { itens, lista } = julgados();
  const nomeCanon = Object.fromEntries(canonicas.map(d => [d.id, d.nome]));
  const usados = new Map(), assuntos = {};
  const base = preparar(lista, [...new Set(Object.values(programas).flatMap(p => p.disciplinas.flatMap(d => d.topicos.map(t => t.texto || t.titulo))))]);
  const pos = k => { if (!usados.has(k)) usados.set(k, usados.size); return usados.get(k); };
  for (const [cid, prog] of Object.entries(programas).sort(([a], [b]) => a.localeCompare(b))) for (const d of prog.disciplinas) {
    const discNomes = [d.nome, ...(d.canonicais || []).map(c => nomeCanon[c])].filter(Boolean);
    for (const t of d.topicos) {
      const r = relacionar(base, t, discNomes, POR_ASSUNTO);
      if (r.total) assuntos[motor.chaveTopico(cid, d.id, t.id)] = [r.total, r.itens.map(x => pos(x.k))];
    }
  }
  const porK = new Map(itens.map(x => [x.k, x])), ordem = [...usados.keys()];
  // itens: [fonte, tribunal, rótulo, título, texto, busca, edição (só Teses STJ)] — só os que algum assunto usa
  // assuntos: { "conteúdo:disciplina:assunto": [total de julgados ligados, [posições em itens dos 3 primeiros]] }
  return { versao: 1, fontes: "Informativos STF/STJ e Jurisprudência em Teses do STJ (texto oficial)", itens: ordem.map(k => { const x = porK.get(k); return x.ed ? [x.f, x.trib, x.rot, x.tit, x.txt, x.q, x.ed] : [x.f, x.trib, x.rot, x.tit, x.txt, x.q]; }), assuntos };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const novo = JSON.stringify(gerar());
  if (process.argv.includes("--checar")) {
    const atual = existsSync(caminho(SAIDA)) ? readFileSync(caminho(SAIDA), "utf8") : "";
    if (atual !== novo) { console.error(`${SAIDA} está desatualizado: rode node ferramentas/conteudo/cronograma_juris.mjs`); process.exit(1); }
    console.log(`${SAIDA} em dia.`);
  } else {
    writeFileSync(caminho(SAIDA), novo);
    const o = JSON.parse(novo); console.log(`${SAIDA}: ${Object.keys(o.assuntos).length} assuntos ligados, ${o.itens.length} julgados, ${(novo.length / 1024).toFixed(0)} KB`);
  }
}
