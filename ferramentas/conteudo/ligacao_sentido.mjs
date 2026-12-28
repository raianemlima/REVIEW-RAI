// Liga assuntos de edital a julgados pelo sentido, sem serviço externo nem dependência: roda na publicação, em Node puro.
//
// 1. Aprende o vocabulário jurídico com os próprios textos (Informativos, Jurisprudência em Teses e editais) por análise
//    semântica latente (LSA: TF-IDF + decomposição em valores singulares). Palavras usadas nos mesmos contextos ficam
//    próximas, então "cárcere" aproxima de "prisão" mesmo sem palavra em comum.
// 2. Divide o assunto em pontos (título e subitens do edital) e compara cada ponto com o título e a tese do julgado, somando
//    três sinais: sentido (LSA), peso das palavras do ponto que aparecem no julgado e expressões inteiras em comum.
// 3. Só devolve o que passa do limite de confiança; matéria diferente da do assunto precisa de muito mais evidência.
const VAZIAS = new Set(("a ao aos as com da das de do dos e em entre um uma uns umas na nas no nos o os ou para pela pelas pelo pelos por que se seu sua seus suas sobre ate apos nao sao ser foi como mais " +
  "este esta esse essa isso aquele qual quais quando onde cada todo toda todos todas mesmo mesma outro outra outros outras demais inclusive bem assim art arts artigo artigos inciso caput lei leis federal n nº no " +
  "direito direitos juridico juridica juridicos juridicas conceito conceitos nocoes nocao geral gerais disposicao disposicoes especie especies principio principios classificacao caracteristica caracteristicas natureza evolucao " +
  "historico historica aspectos fundamento fundamentos teoria tema temas brasil brasileiro brasileira aplicacao aplicabilidade caso relacao relativo relativa relativos decreto resolucao codigo legislacao norma normas parte ponto alinea item processo processos " +
  "tipo tipos forma formas efeito efeitos objeto finalidade definicao introducao questoes questao atual atuais possibilidade impossibilidade cabimento configuracao ocorrencia necessidade incidencia tribunal superior supremo ministro ministra rel relator turma secao julgado julgamento jurisprudencia stf stj complementar estadual municipal").split(" "));
export const norm = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
// radical leve: plural e, em palavra longa, o começo (responsabilidade/responsável, contratual/contratos)
export const radical = w => {
  if (/^\d+$/.test(w)) return w;
  w = w.replace(/oes$|aes$/, "ao").replace(/ais$/, "al").replace(/eis$/, "el").replace(/([rz])es$/, "$1").replace(/([aeiou])s$/, "$1").replace(/ns$/, "m");
  return w.length > 7 ? w.slice(0, 7) : w.replace(/[aeo]$/, "");
};
// siglas, nomes de leis e sinônimos que o edital escreve de um jeito e o tribunal de outro
const EQUIVALE = [
  [/\bhc\b/g, "habeas corpus"], [/\bjecrim\b/g, "juizados especiais criminais"], [/\blep\b|\blei de execuc(?:ao|oes) pena(?:l|is)\b|\b7210( 1984)?\b/g, "execucao penal"],
  [/\bcdc\b|\b8078( 1990)?\b/g, "consumidor"], [/\beca\b|\b8069( 1990)?\b/g, "crianca adolescente"], [/\b11340( 2006)?\b/g, "maria da penha violencia domestica"],
  [/\b11343( 2006)?\b/g, "drogas trafico"], [/\b9099( 1995)?\b/g, "juizados especiais"], [/\b8429( 1992)?\b|\b14230( 2021)?\b/g, "improbidade administrativa"],
  [/\b14133( 2021)?\b|\b8666( 1993)?\b/g, "licitacao contratos administrativos"], [/\b6015( 1973)?\b/g, "registros publicos registro civil"], [/\b7347( 1985)?\b/g, "acao civil publica"],
  [/\b8245( 1991)?\b/g, "locacao imovel urbano"], [/\b10741( 2003)?\b/g, "idoso"], [/\b13146( 2015)?\b/g, "pessoa com deficiencia"], [/\b9605( 1998)?\b/g, "crimes ambientais"],
  [/\b10826( 2003)?\b/g, "arma de fogo desarmamento"], [/\b8072( 1990)?\b/g, "crimes hediondos"], [/\b12850( 2013)?\b/g, "organizacao criminosa colaboracao premiada"], [/\b9296( 1996)?\b/g, "interceptacao telefonica"],
  [/\b12016( 2009)?\b/g, "mandado de seguranca"], [/\b11101( 2005)?\b/g, "recuperacao judicial falencia"], [/\b12594( 2012)?\b/g, "medida socioeducativa"], [/\b5478( 1968)?\b/g, "alimentos"],
  [/\b9503( 1997)?\b/g, "crimes de transito"], [/\b7716( 1989)?\b/g, "racismo injuria racial"], [/\banpp\b/g, "acordo de nao persecucao penal"], [/\birdr\b/g, "incidente de resolucao de demandas repetitivas"],
  [/\bpad\b/g, "processo administrativo disciplinar"], [/\b13105( 2015)?\b/g, "cpc"], [/\bidos[oa]s?\b/g, "pessoa idosa"], [/\bdesaforamento\b/g, "desaforamento tribunal do juri"],
];
const amplia = t => { let n = norm(t); for (const [de, para] of EQUIVALE) n = n.replace(de, para); return n; };
const termos = t => amplia(t).split(" ").filter(w => w.length >= 3 && !VAZIAS.has(w) && !/^(19|20)\d\d$/.test(w)).map(radical);
const pares = l => { const s = []; for (let i = 1; i < l.length; i++) if (l[i] !== l[i - 1]) s.push(l[i - 1] + "_" + l[i]); return s; };

// ---- decomposição em valores singulares de matriz esparsa por iteração de subespaço (determinística: semente fixa) ----
function ortonormaliza(Q, n, k) {
  for (let j = 0; j < k; j++) {
    const a = Q[j];
    for (let v = 0; v < 2; v++) for (let i = 0; i < j; i++) { const b = Q[i]; let d = 0; for (let x = 0; x < n; x++) d += a[x] * b[x]; for (let x = 0; x < n; x++) a[x] -= d * b[x]; }
    let m = 0; for (let x = 0; x < n; x++) m += a[x] * a[x]; m = Math.sqrt(m) || 1; for (let x = 0; x < n; x++) a[x] /= m;
  }
}
function baseSemantica(linhas, nTermos, k, voltas = 6) {   // linhas: [[ids], [pesos]] por documento; devolve k vetores no espaço dos termos
  let s = 7; const ale = () => (s = (s * 48271) % 2147483647) / 2147483647 - 0.5;
  const Q = Array.from({ length: k }, () => Float64Array.from({ length: nTermos }, ale)); ortonormaliza(Q, nTermos, k);
  for (let v = 0; v < voltas; v++) {
    for (let j = 0; j < k; j++) {
      const q = Q[j], saida = new Float64Array(nTermos);
      for (const [ids, ps] of linhas) { let d = 0; for (let i = 0; i < ids.length; i++) d += ps[i] * q[ids[i]]; if (d) for (let i = 0; i < ids.length; i++) saida[ids[i]] += ps[i] * d; }
      Q[j] = saida;
    }
    ortonormaliza(Q, nTermos, k);
  }
  return Q;
}

// ---- matéria do assunto x ramo do julgado ----
const FAMILIAS = [
  [/processual penal|processo penal/, /processual penal|processo penal|juizados especiais criminais/], [/execuc(ao|oes) pena/, /execucao penal/], [/processual civil|processo civil/, /processual civil|processo civil|juizados/],
  [/(^|[^l]) ?penal|criminal|criminologia/, /direito penal|legislacao penal|execucao penal/], [/civil(?! publica)|empresarial|familia/, /direito civil|familia|sucess|contrat|responsabilidade civil|registr|empresarial|falimentar|recuperacao|bancario|imobiliario|autoral|marcario/],
  [/constitucional/, /constitucional/], [/administrativ/, /administrativ|urbanistico|servidor/], [/tributari|financeir/, /tributari|financeiro/], [/consumidor/, /consumidor/],
  [/crianca|infancia|juventude/, /crianca|infancia/], [/human/, /humanos|internacional|constitucional/], [/difus|coletiv|ambiental|urbanistic|agrari/, /ambiental|consumidor|coletiv|difus|urbanistico|agrario|saude|idos|deficiencia/],
  [/defensoria|institucion/, /defensoria/], [/previdenci/, /previdenci/], [/idos|deficiencia/, /idos|deficiencia|saude/],
];
const materias = t => { const n = norm(t).replace(/direito processual penal|direito processo penal/g, "processual penal"); return FAMILIAS.filter(([d]) => d.test(n)).map(f => f[1]); };

export const LIMITE = { mesma: 1.28, outra: 1.7 };
export function preparar(julgados, textosExtras = [], { k = 200 } = {}) {
  const docs = julgados.map(j => ({ j, cab: termos(j.cabeca), tese: termos(j.tese), corpo: termos(String(j.resumo || "").slice(0, 900)), ramo: norm(j.ramo), defensoria: /defensor/i.test(`${j.cabeca} ${j.tese}`), ramoTema: termos(String(j.ramo || "").split(/\s[–—-]\s/).slice(1).join(" ")) }));
  const treino = [...docs.map(d => [...d.cab, ...d.cab, ...d.ramoTema, ...d.tese, ...d.corpo]), ...textosExtras.map(termos)];
  const df = new Map(); for (const l of treino) for (const t of new Set(l)) df.set(t, (df.get(t) || 0) + 1);
  const N = treino.length, vocab = new Map(); for (const [t, n] of df) if (n >= 3 && n < N * 0.25) vocab.set(t, vocab.size);
  const idf = t => Math.log(1 + N / (df.get(t) || 0.5));
  const vetor = l => { const c = new Map(); for (const t of l) if (vocab.has(t)) c.set(t, (c.get(t) || 0) + 1); const ids = [], ps = []; let m = 0; for (const [t, n] of c) { const p = (1 + Math.log(n)) * idf(t); ids.push(vocab.get(t)); ps.push(p); m += p * p; } m = Math.sqrt(m) || 1; return [ids, ps.map(p => p / m)]; };
  const base = baseSemantica(treino.map(vetor), vocab.size, k);
  const projeta = l => { const [ids, ps] = vetor(l), v = new Float32Array(k); let m = 0; for (let j = 0; j < k; j++) { let d = 0; const q = base[j]; for (let i = 0; i < ids.length; i++) d += ps[i] * q[ids[i]]; v[j] = d; m += d * d; } m = Math.sqrt(m) || 1; for (let j = 0; j < k; j++) v[j] /= m; return v; };
  for (const d of docs) {
    d.v = projeta([...d.cab, ...d.cab, ...d.ramoTema, ...d.tese]);
    d.cabS = new Set([...d.cab, ...d.ramoTema]); d.teseS = new Set(d.tese); d.corpoS = new Set(d.corpo);
    d.par = new Set([...pares(d.cab), ...pares(d.ramoTema)]); d.parT = new Set(pares(d.tese));
  }
  return { docs, idf, projeta };
}

// pontos do assunto: o título vale 1; os subitens do edital, um pouco menos
// Ponto que só repete o nome da matéria ("Direito Administrativo", "Código de Processo Civil") não escolhe julgado e sai;
// a exceção é a Defensoria, assunto e matéria ao mesmo tempo.
export function pontosDoAssunto({ titulo, texto }, discNomes = []) {
  const daMateria = new Set([...termos(discNomes.join(" ")), ...termos("processual civil penal cpc")].filter(t => !/^(defens|publi)/.test(t)));
  const limpa = s => String(s || "").replace(/^\s*(ponto [ivxl]+|al[ií]nea \w)\b/i, "").replace(/(?<![\w\/.º°])\d+(\.\d+)*\.?(?=\s+[A-ZÀ-Ú(])/g, ". ").replace(/^[\s.\d)–—-]+/, "");
  const parte = s => limpa(s).replace(/\b(n|art|arts|inc)\.\s*(?=\d|º)/gi, "$1 ").split(/[.:;]\s+|[.;:]$|\s[–—]\s/).map(x => x.trim()).filter(x => x.length > 3);
  const vistos = new Set(), saida = [];
  const add = (l, peso) => { for (const s of l) { const t = [...new Set(termos(s))], c = t.join(" "); if (!t.length || vistos.has(c) || t.every(x => daMateria.has(x))) continue; vistos.add(c); saida.push({ s, t, par: pares(termos(s)), leis: t.filter(x => /^\d{4,}$/.test(x)), peso }); } };
  add(parte(titulo), 1); add(parte(texto).slice(0, 14), 0.88);
  return saida;
}

export function relacionar(base, assunto, discNomes, limite = 3) {
  const nomes = discNomes.join(" ; "), daDefensoria = /defensoria|institucion/i.test(nomes);
  const { docs, idf, projeta } = base, pts = pontosDoAssunto(assunto, discNomes).filter(p => p.t.reduce((n, t) => n + idf(t), 0) >= 2),   // "Ação", sozinha, não escolhe nada
     fam = materias(nomes);
    if (!pts.length) return { total: 0, itens: [] };
  const ctx = projeta([...pts.flatMap(p => p.t), ...pts[0].t]);
  for (const p of pts) { p.v = projeta(p.t); p.w = p.t.map(idf); p.soma = p.w.reduce((a, b) => a + b, 0); }
  const out = [];
  for (const d of docs) {
    const mesma = fam.some(f => f.test(d.ramo)) || (daDefensoria && d.defensoria); let melhor = 0, qual = "";
    let c = 0; for (let j = 0; j < ctx.length; j++) c += ctx[j] * d.v[j];
    if (c < 0.12) continue;
    for (const p of pts) {
      let cob = 0, noTitulo = 0;
      p.t.forEach((t, i) => { if (d.cabS.has(t)) { cob += p.w[i]; noTitulo += p.w[i]; } else if (d.teseS.has(t)) cob += p.w[i] * 0.7; else if (d.corpoS.has(t)) cob += p.w[i] * 0.2; });
      cob /= p.soma; noTitulo /= p.soma;
      if (cob < 0.45) continue;
      let sim = 0; for (let j = 0; j < p.v.length; j++) sim += p.v[j] * d.v[j];
      const ex = p.par.length ? p.par.reduce((n, x) => n + (d.par.has(x) ? 1 : d.parT.has(x) ? 0.6 : 0), 0) / p.par.length : (noTitulo > 0.9 ? 0.5 : 0);
      const especifico = Math.min(1, p.soma / 9);   // um termo só e comum ("prova", "recursos") diz pouco
      let s = p.peso * (0.55 * cob + 0.35 * noTitulo + 0.35 * ex) * (0.55 + 0.45 * especifico) + 0.5 * sim + 0.5 * c;
      if (p.leis.some(n => d.cabS.has(n) || d.teseS.has(n))) s += 0.3;   // o julgado cita a própria lei do ponto
      if (s > melhor) { melhor = s; qual = p.s; }
    }
    if (melhor >= (mesma ? LIMITE.mesma : LIMITE.outra)) out.push({ k: d.j.k, s: melhor + (mesma ? 0.15 : 0), ponto: qual });
  }
  out.sort((a, b) => b.s - a.s || a.k.localeCompare(b.k));
  return { total: out.length, itens: out.slice(0, limite) };
}
