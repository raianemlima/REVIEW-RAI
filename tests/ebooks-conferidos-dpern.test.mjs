// E-books conferidos da DPE/RN: conversor DOCX -> e-book do Aprofundamento, catálogo e arquivo selado.
// O repositório é público: aqui só há texto fictício. Os e-books de verdade nunca entram no Git, só o .bin selado.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { PYTHON } from "./python.mjs";
import { parDaSenha, ehSelado } from "../ferramentas/ci/leiseca_selada.mjs";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const conversor = join(raiz, "ferramentas/conteudo/dpern/docx_para_ebook.py");
const catalogo = JSON.parse(readFileSync(join(raiz, "ferramentas/conteudo/dpern/ebooks-conferidos.json"), "utf8"));
const b64 = u => Buffer.from(u).toString("base64");

// ---------- DOCX fictício, com as mesmas estruturas dos e-books de verdade ----------
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram"';
const x = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const r = (t, pr = "") => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
const p = (miolo, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${miolo}</w:p>`;
const estilo = id => `<w:pStyle w:val="${id}"/>`;
const lista = (num, nivel = 0) => `<w:numPr><w:ilvl w:val="${nivel}"/><w:numId w:val="${num}"/></w:numPr>`;
const celula = (miolo, pr = "") => `<w:tc>${pr ? `<w:tcPr>${pr}</w:tcPr>` : ""}${miolo}</w:tc>`;
const tabela = linhas => `<w:tbl>${linhas.map(l => `<w:tr>${l.join("")}</w:tr>`).join("")}</w:tbl>`;
const rotulo = (nome, titulo) => p(r(` ${nome} `, '<w:b/><w:color w:val="FFFFFF"/><w:shd w:val="clear" w:fill="B3261E"/>') + r(`   ${titulo}`, "<w:b/>"));
const caixaConferencia = (nome, titulo, ...pars) => tabela([[celula(rotulo(nome, titulo) + pars.join(""), '<w:shd w:val="clear" w:fill="FDECEA"/>')]]);
const recuado = t => p(r(t), '<w:ind w:left="200"/>');
const caixaTexto = (...ts) => `<w:txbxContent>${ts.map(t => p(r(t))).join("")}</w:txbxContent>`;

function corpo({ imagem = true, capitulos = true, extra = "" } = {}) {
  const cap = t => p(r(t), capitulos ? estilo("TTULO1DUO") : "");
  return [
    p(r("E-book fictício", "<w:b/>")),
    `<w:sdt><w:sdtContent>${p(r("Sumário"))}${p(r("1. PRIMEIRO CAPÍTULO FICTÍCIO....3"))}</w:sdtContent></w:sdt>`,
    caixaConferencia("CONFERÊNCIA", "O que esta versão acrescenta", p(r("O texto fictício foi mantido.")), p(r("Correções: leia primeiro", "<w:b/>")), recuado("Primeira correção fictícia")),
    cap("1. primeiro capítulo fictício"),
    p(r("Texto com ") + r("negrito", "<w:b/>") + r(", ") + r("itálico", "<w:i/>") + r(" e asterisco * solto") + '<w:r><w:footnoteReference w:id="2"/></w:r>' + r(". Veja a ") + `<w:hyperlink r:id="rId5">${r("Lei fictícia nº 1")}</w:hyperlink>` + r(".")),
    p(r("1.1 Seção fictícia"), estilo("SUBTITULODUO")),
    p(r("item com marcador um"), lista(1)), p(r("item com marcador dois"), lista(1)),
    p(r("item numerado um"), lista(2)), p(r("item numerado dois"), lista(2)),
    p(r("alínea primeira"), lista(3)), p(r("alínea segunda"), lista(4)), p(r("alínea terceira"), lista(3)),
    p(r("alínea de outra lista"), lista(5)),
    caixaConferencia("CORREÇÃO", "Correção fictícia", p(r("O parágrafo está errado: ") + r("o certo é outro", "<w:b/>") + r(".")), p(r("Fontes: ", "<w:b/>") + `<w:hyperlink r:id="rId5">${r("Lei fictícia nº 1")}</w:hyperlink>`)),
    tabela([[celula(p(r("COMO O TEMA FOI COBRADO:", "<w:b/>")) + p(r("Enunciado fictício de prova.")))]]),
    tabela([
      [celula(p(r("QUADRO FICTÍCIO", "<w:b/>")), '<w:gridSpan w:val="3"/>')],
      [celula(p(r("Coluna A"))), celula(p(r("Coluna B"))), celula(p(r("Coluna C")))],
      [celula(p(r("a|b"))), celula(p(r("linha um")) + p(r("linha dois"))), celula(p(r("c")))],
      [celula(p(r("SEÇÃO DO QUADRO")), '<w:gridSpan w:val="3"/>')],
    ]),
    imagem ? p('<w:r><w:drawing><a:graphic><a:graphicData><a:blip r:embed="rId7"/></a:graphicData></a:graphic></w:drawing></w:r>') : "",
    p(`<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${caixaTexto("etapa um")}${caixaTexto("etapa dois")}</w:drawing></mc:Choice><mc:Fallback><w:pict>${caixaTexto("etapa um")}${caixaTexto("etapa dois")}</w:pict></mc:Fallback></mc:AlternateContent></w:r>`),
    p('<w:r><w:sym w:font="Wingdings" w:char="F0E0"/></w:r>' + r(" seta e letra ") + '<w:r><w:sym w:font="Arial" w:char="0041"/></w:r>'),
    cap(""),
    cap("COMPLEMENTO DO EDITAL"),
    p(r("Texto do complemento fictício.")),
    p('<w:r><w:drawing><a:graphic><a:graphicData><dgm:relIds r:dm="rId9"/></a:graphicData></a:graphic></w:drawing></w:r>'),
    extra,
    caixaConferencia("CORREÇÃO", "Índice das notas", recuado("Correção fictícia")),
    "<w:sectPr/>",
  ].join("");
}

function docx(opcoes) {
  const nivel = (fmt, txt) => `<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${txt}"/></w:lvl>`;
  const partes = {
    "word/document.xml": `<?xml version="1.0" encoding="UTF-8"?><w:document ${NS}><w:body>${corpo(opcoes)}</w:body></w:document>`,
    "word/styles.xml": `<?xml version="1.0" encoding="UTF-8"?><w:styles ${NS}><w:style w:type="paragraph" w:styleId="TTULO1DUO"><w:rPr><w:b/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="SUBTITULODUO"><w:rPr><w:b/></w:rPr></w:style></w:styles>`,
    "word/numbering.xml": `<?xml version="1.0" encoding="UTF-8"?><w:numbering ${NS}>
      <w:abstractNum w:abstractNumId="0">${nivel("bullet", "")}</w:abstractNum><w:abstractNum w:abstractNumId="1">${nivel("decimal", "%1.")}</w:abstractNum><w:abstractNum w:abstractNumId="2">${nivel("lowerLetter", "%1)")}</w:abstractNum>
      <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
      <w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num><w:num w:numId="4"><w:abstractNumId w:val="2"/></w:num>
      <w:num w:numId="5"><w:abstractNumId w:val="2"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num></w:numbering>`,
    "word/footnotes.xml": `<?xml version="1.0" encoding="UTF-8"?><w:footnotes ${NS}><w:footnote w:type="separator" w:id="0">${p(r("---"))}</w:footnote><w:footnote w:id="2">${p(r(" Nota fictícia de rodapé."))}${p(r("Segundo parágrafo da nota."))}</w:footnote></w:footnotes>`,
    "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId5" Type="hyperlink" Target="https://exemplo.invalid/lei" TargetMode="External"/><Relationship Id="rId9" Type="diagramData" Target="diagrams/data1.xml"/></Relationships>`,
    "word/diagrams/data1.xml": `<?xml version="1.0" encoding="UTF-8"?><dgm:dataModel ${NS}><dgm:ptLst><dgm:pt modelId="raiz" type="doc"/><dgm:pt modelId="n2"><dgm:t><a:p><a:r><a:t>fase dois</a:t></a:r></a:p></dgm:t></dgm:pt><dgm:pt modelId="n1"><dgm:t><a:p><a:r><a:t>fase um</a:t></a:r></a:p></dgm:t></dgm:pt><dgm:pt modelId="t1" type="sibTrans"/></dgm:ptLst><dgm:cxnLst><dgm:cxn srcId="raiz" destId="n2" srcOrd="1"/><dgm:cxn srcId="raiz" destId="n1" srcOrd="0"/></dgm:cxnLst></dgm:dataModel>`,
  };
  const pasta = mkdtempSync(join(tmpdir(), "conf-"));
  writeFileSync(join(pasta, "partes.json"), JSON.stringify(partes));
  const zip = spawnSync(PYTHON, ["-I", "-c", "import sys,json,zipfile\nd=json.load(open(sys.argv[1],encoding='utf-8'))\nz=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)\n[z.writestr(k,v) for k,v in d.items()]\nz.close()", join(pasta, "partes.json"), join(pasta, "ficticio.docx")], { encoding: "utf8" });
  assert.equal(zip.status, 0, zip.stderr);
  return pasta;
}

const FIGURAS = { "conf-fixture": ["*Figura fictícia, transcrita:*\n\n| Antes | Depois |\n| --- | --- |\n| um | dois |"] };
function converter({ figuras = FIGURAS, id = "conf-fixture", ...opcoes } = {}) {
  const pasta = docx(opcoes);
  const args = ["-I", conversor, "--id", id, "--disc", "ad", "--titulo", "E-book fictício · DPE/RN", "--subtitulo", "Fixture", "--grupo", "E-books conferidos", "--atualizado", "2026-12-22"];
  if (figuras) { writeFileSync(join(pasta, "figuras.json"), JSON.stringify(figuras)); args.push("--figuras", join(pasta, "figuras.json")); }
  const res = spawnSync(PYTHON, [...args, join(pasta, "ficticio.docx"), join(pasta, "saida.json")], { encoding: "utf8" });
  return { res, pasta, json: () => JSON.parse(readFileSync(join(pasta, "saida.json"), "utf8")) };
}

function renderizadorDoApp() {
  const app = readFileSync(join(raiz, "app-src.txt"), "utf8");
  const i0 = app.indexOf("function ebInline"), i1 = app.indexOf("function ebLidos");
  assert.ok(i0 > 0 && i1 > i0, "ebInline/ebMd existem no app");
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return new Function("esc", `${app.slice(i0, i1)}; return { ebMd };`)(esc).ebMd;
}

test("docx_para_ebook.py: capítulos pelos títulos, apresentação com a caixa da conferência e índice das notas no fim", () => {
  const { res, json } = converter();
  assert.equal(res.status, 0, res.stderr);
  const e = json();
  assert.deepEqual([e.id, e.disc, e.grupo, e.atualizado, e.titulo], ["conf-fixture", "ad", "E-books conferidos", "2026-12-22", "E-book fictício · DPE/RN"]);
  assert.deepEqual(e.caps.map(c => [c.id, c.t]), [["c1", "Apresentação"], ["c2", "1. PRIMEIRO CAPÍTULO FICTÍCIO"], ["c3", "COMPLEMENTO DO EDITAL"], ["c4", "Índice das notas da conferência"]]);
  const [ap, c1, comp, indice] = e.caps.map(c => c.md);
  assert.match(ap, /^> \*\*CONFERÊNCIA · O que esta versão acrescenta\*\*\n> O texto fictício foi mantido\.\n> \*\*Correções: leia primeiro\*\*\n> • Primeira correção fictícia\n$/);
  assert.ok(!/Sumário|E-book fictício/.test(ap), "o sumário automático e o título do arquivo ficam de fora");
  assert.match(c1, /^Texto com \*\*negrito\*\*, \*itálico\* e asterisco ∗ solto\[1\]\. Veja a Lei fictícia nº 1\.\n\n> \*\*\[1\]\*\* Nota fictícia de rodapé\.\n> Segundo parágrafo da nota\.\n\n## 1\.1 Seção fictícia\n/);
  assert.ok(!c1.includes("exemplo.invalid"), "link sai só com o texto");
  assert.match(c1, /\n- item com marcador um\n- item com marcador dois\n1\. item numerado um\n2\. item numerado dois\n\na\) alínea primeira\n\nb\) alínea segunda\n\nc\) alínea terceira\n\na\) alínea de outra lista\n/, "listas: marcador, numerada e alíneas (a contagem continua entre listas da mesma definição e reinicia com startOverride)");
  assert.match(c1, /\n> \*\*🔴 CORREÇÃO · Correção fictícia\*\*\n> O parágrafo está errado: \*\*o certo é outro\*\*\.\n> \*\*Fontes:\*\* Lei fictícia nº 1\n/);
  assert.match(c1, /\n> \*\*COMO O TEMA FOI COBRADO:\*\*\n> Enunciado fictício de prova\.\n/);
  assert.match(c1, /\n\*\*QUADRO FICTÍCIO\*\*\n\n\| Coluna A \| Coluna B \| Coluna C \|\n\| --- \| --- \| --- \|\n\| a\/b \| linha um<br>linha dois \| c \|\n\| SEÇÃO DO QUADRO \|  \|  \|\n/);
  assert.match(c1, /\n\*Figura fictícia, transcrita:\*\n\n\| Antes \| Depois \|\n/);
  assert.match(c1, /\n> etapa um → etapa dois\n/, "caixas de texto de um fluxo viram uma linha, sem a cópia de compatibilidade");
  assert.match(c1, /\n→ seta e letra A\n$/);
  assert.match(comp, /^Texto do complemento fictício\.\n\n> fase um → fase dois\n$/, "SmartArt sai na ordem das ligações");
  assert.match(indice, /^> \*\*🔴 CORREÇÃO · Índice das notas\*\*\n> • Correção fictícia\n$/);
});

test("docx_para_ebook.py recusa imagem sem texto, número de figuras errado, arquivo sem capítulos e marca d'água pessoal", () => {
  assert.notEqual(converter({ figuras: null }).res.status, 0, "imagem sem arquivo de figuras");
  assert.notEqual(converter({ figuras: { "conf-fixture": ["a", "b"] } }).res.status, 0, "figuras a mais");
  assert.equal(converter({ figuras: null, imagem: false }).res.status, 0, "sem imagem, o arquivo de figuras é dispensável");
  const semCap = converter({ capitulos: false });
  assert.notEqual(semCap.res.status, 0);
  assert.match(semCap.res.stderr, /nenhum título de capítulo/);
  const marca = converter({ extra: p(r("Licenciado para Fulana de Tal")) });
  assert.notEqual(marca.res.status, 0);
  assert.match(marca.res.stderr, /dado pessoal ou marca d'água/);
});

test("número escrito no texto não é trocado pela numeração automática do leitor do app", () => {
  const extra = [p(r("15. Princípio quinze")), p(r("18. Princípio dezoito")), p(r("19. Princípio dezenove")), p(r("marcador"), lista(1)), p(r("2. Requisito dois"))].join("");
  const { res, json } = converter({ extra });
  assert.equal(res.status, 0, res.stderr);
  const md = json().caps[2].md;
  assert.match(md, /\n15\. Princípio quinze\n\n18\.\u2060 Princípio dezoito\n\n19\. Princípio dezenove\n\n- marcador\n\n2\.\u2060 Requisito dois\n$/);
  const html = renderizadorDoApp()(md, "t").html;
  assert.match(html, /<ol start="15">\n<li>Princípio quinze/);
  assert.match(html, /<p>18\.\u2060 Princípio dezoito<\/p>/, "o 18 não vira 16");
  assert.match(html, /<ol start="19">\n<li>Princípio dezenove/);
  assert.match(html, /<p>2\.\u2060 Requisito dois<\/p>/, "o 2 depois de marcadores não vira 1");
});

test("docx_para_ebook.py --catalogo converte todos os arquivos do catálogo para a pasta de saída", () => {
  const pasta = docx();
  const cat = { grupo: "E-books conferidos", atualizado: "2026-12-22", ebooks: [{ arquivo: "ficticio.docx", id: "conf-fixture", disc: "ad", titulo: "Fictício", subtitulo: "Fixture" }] };
  writeFileSync(join(pasta, "catalogo.json"), JSON.stringify(cat));
  writeFileSync(join(pasta, "figuras.json"), JSON.stringify(FIGURAS));
  const res = spawnSync(PYTHON, ["-I", conversor, "--catalogo", join(pasta, "catalogo.json"), "--origem", pasta, "--saida", join(pasta, "saida"), "--figuras", join(pasta, "figuras.json")], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /conf-fixture: 4 capítulos, 1 seções, .*CORREÇÃO 2.*tabelas 1, .*notas de rodapé 1, imagens 1/);
  const e = JSON.parse(readFileSync(join(pasta, "saida", "conf-fixture.json"), "utf8"));
  assert.equal(e.grupo, "E-books conferidos");
  assert.equal(e.caps.length, 4);
});

test("o e-book conferido selado entra no baralho pelo aplicar_ebooks e o leitor do app o renderiza sem sintaxe crua", async () => {
  const { res, pasta, json } = converter();
  assert.equal(res.status, 0, res.stderr);
  const bins = join(pasta, "bins");
  mkdirSync(bins);
  const senha = "senha-de-teste", publica = b64(parDaSenha(senha).publica);
  const sel = spawnSync("node", [join(raiz, "ferramentas/ajustes/selar_conteudo.mjs"), join(bins, "conferidos.bin"), join(pasta, "saida.json")], { encoding: "utf8", env: { ...process.env, CHAVE_PUBLICA: publica } });
  assert.equal(sel.status, 0, sel.stderr);
  assert.ok(ehSelado(readFileSync(join(bins, "conferidos.bin"))));
  const sal = randomBytes(16), iv = randomBytes(12), it = 1000;
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: it, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const antigo = { id: "rm-administrativo", titulo: "Resumo que já existia", caps: [{ id: "c1", t: "x", md: "y" }] };
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gzipSync(Buffer.from(JSON.stringify({ ebooks: [antigo] })))));
  writeFileSync(join(pasta, "deck.enc"), JSON.stringify({ v: 2, z: "gzip", it, s: b64(sal), iv: b64(iv), ct: b64(ct) }));
  const ap = spawnSync("node", [join(raiz, "ferramentas/ci/aplicar_ebooks.mjs"), join(pasta, "index.html")], { encoding: "utf8", env: { ...process.env, APP_SENHA: senha, EBOOKS_PASTA: bins } });
  assert.equal(ap.status, 0, ap.stderr);
  assert.match(ap.stdout, /ok: 1 e-book\(s\) do Aprofundamento no baralho \(1 novo\(s\), 0 atualizado\(s\); 4 capítulos/);
  const enc = JSON.parse(readFileSync(join(pasta, "deck.enc"), "utf8"));
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(enc.iv, "base64") }, key, Buffer.from(enc.ct, "base64"));
  const deck = JSON.parse(gunzipSync(Buffer.from(pt)).toString("utf8"));
  assert.deepEqual(deck.ebooks.map(e => e.id), ["rm-administrativo", "conf-fixture"], "entra ao lado do que já existe, sem substituir nada");
  assert.deepEqual(deck.ebooks[1], json());

  const ebMd = renderizadorDoApp();
  const cap = deck.ebooks[1].caps[1], out = ebMd(cap.md, "eb1");
  assert.equal((out.html.match(/<table/g) || []).length, 2, "o quadro e a figura transcrita");
  assert.equal((out.html.match(/<blockquote>/g) || []).length, 4, "nota de rodapé, correção, caixa do texto e fluxo");
  assert.match(out.html, /<blockquote><b>🔴 CORREÇÃO · Correção fictícia<\/b><br>O parágrafo está errado: <b>o certo é outro<\/b>\.<br><b>Fontes:<\/b> Lei fictícia nº 1<\/blockquote>/);
  assert.match(out.html, /<ul>\n<li>item com marcador um/);
  assert.match(out.html, /<ol>\n<li>item numerado um/);
  assert.match(out.html, /<td>linha um<br>linha dois<\/td>/);
  assert.match(out.html, /<h3 id="eb1-0">1\.1 Seção fictícia<\/h3>/);
  assert.deepEqual(out.toc.map(t => t.t), ["1.1 Seção fictícia"]);
  assert.ok(!/\*\*|^\s*\||^#/m.test(out.html.replace(/<[^>]+>/g, "\n")), "sem negrito, tabela ou título crus");
});

test("o catálogo dos e-books conferidos traz 12 e-books, com id próprio e disciplina que o app conhece", () => {
  const app = readFileSync(join(raiz, "app-src.txt"), "utf8");
  const ui = app.match(/const DISC_UI = \{([^\n]*)\};/);
  assert.ok(ui, "DISC_UI existe no app");
  const discs = new Set([...ui[1].matchAll(/(\w+): \[/g)].map(m => m[1]));
  assert.equal(catalogo.ebooks.length, 12);
  assert.equal(new Set(catalogo.ebooks.map(e => e.id)).size, 12, "ids únicos");
  assert.equal(new Set(catalogo.ebooks.map(e => e.arquivo)).size, 12, "um arquivo por e-book");
  for (const e of catalogo.ebooks) {
    assert.match(e.id, /^dpern-conf-[a-z-]+$/, e.id);
    assert.ok(discs.has(e.disc), `${e.id}: disciplina ${e.disc} existe no app`);
    assert.ok(e.titulo.endsWith(" · DPE/RN") && e.subtitulo.startsWith("Conferido em 22/12/2026"), e.id);
    assert.deepEqual(Object.keys(e).sort(), ["arquivo", "disc", "id", "subtitulo", "titulo"], "o catálogo só tem identificação, nenhum texto de estudo");
  }
  const porId = Object.fromEntries(catalogo.ebooks.map(e => [e.id.replace("dpern-conf-", ""), e.disc]));
  assert.deepEqual(porId, {
    "principios-institucionais": "pi", constitucional: "dc", "direitos-humanos": "dh", administrativo: "ad", civil: "cv", "processo-civil": "pc",
    "consumidor-difusos": "co", eca: "ec", penal: "dp", "processo-penal": "pp", "execucao-penal": "ep", "lei-da-dosimetria": "ep",
  });
  assert.equal(catalogo.grupo, "E-books conferidos");
  assert.match(catalogo.atualizado, /^\d{4}-\d{2}-\d{2}$/);
});

test("o repositório guarda os e-books conferidos só selados, antes dos demais, e a documentação do fluxo existe", () => {
  assert.equal(catalogo.bin, "conteudo-cifrado/conferidos-dpern.bin");
  const buf = readFileSync(join(raiz, catalogo.bin));
  assert.ok(ehSelado(buf), "selado (LSX1)");
  assert.ok(buf.length > 500_000, "os 12 e-books estão no arquivo");
  const txt = buf.toString("latin1"), utf = buf.toString("utf8");
  for (const w of ["CORREÇÃO", "ATUALIZAÇÃO", "Súmula", "Defensoria", "Penal", "Civil", "capítulo", "dpern-conf-", "conferid"]) {
    assert.ok(!txt.includes(w) && !utf.includes(w), `não pode ter "${w}" legível`);
  }
  // os .bin entram no baralho em ordem alfabética: este nome põe os conferidos antes dos demais grupos do Aprofundamento
  assert.ok("conferidos-dpern.bin" < "dpeam-estudo.bin");
  for (const solto of ["ferramentas/conteudo/dpern/figuras.json", "ferramentas/conteudo/dpern/json"]) assert.ok(!existsSync(join(raiz, solto)), `${solto} não pode estar no repositório`);
  assert.match(readFileSync(join(raiz, ".gitignore"), "utf8"), /^ferramentas\/conteudo\/dados\/ebooks\/$/m);
  const doc = readFileSync(join(raiz, "docs/EBOOKS-CONFERIDOS-DPERN.md"), "utf8");
  for (const e of catalogo.ebooks) assert.ok(doc.includes("`" + e.id + "`"), `docs cita ${e.id}`);
  assert.match(doc, /selar_conteudo\.mjs conteudo-cifrado\/conferidos-dpern\.bin/);
  assert.match(readFileSync(join(raiz, "README.md"), "utf8"), /docs\/EBOOKS-CONFERIDOS-DPERN\.md/);
});
