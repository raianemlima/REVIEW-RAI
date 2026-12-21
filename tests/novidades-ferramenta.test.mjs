// ferramentas/ajustes/novidades_secoes.py troca a tela renderNov do arquivo-fonte pela cópia que traz consigo. Se a cópia
// ficar para trás, rodar a ferramenta desfaz o que mudou no app (ou ela aborta por não achar os trechos que procura).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ler = f => readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const py = ler("ferramentas/ajustes/novidades_secoes.py"), app = ler("app-src.txt"), html = ler("index.html");
const entre = (t, a, b, de = 0) => { const i = t.indexOf(a, de); assert.ok(i >= 0, `não achei ${a}`); const j = t.indexOf(b, i + a.length); return t.slice(i + a.length, j); };

test("a tela de Novidades da ferramenta é a mesma do app", () => {
  const i = app.indexOf("function renderNov() {"), tela = app.slice(i, app.indexOf("\n}\n", i) + 3);
  assert.equal(entre(py, "JS = r'''", "'''"), tela);
  // o que esta sessão corrigiu continua lá: a conclusão desfeita guarda a hora para a sincronização
  assert.match(tela, /nvFeitasDes/); assert.match(tela, /treinoHtml\(n\.id, n\.treino/);
});

test("o estilo e os trechos que a ferramenta confere já estão no app, então rodá-la não muda nada", () => {
  const css = '<style id="nv-secoes">' + entre(py, 'CSS = CSS_ID + """', '"""');
  const h = html.indexOf('<style id="nv-secoes">');
  assert.equal(html.slice(h, html.indexOf("</style>\n", h) + 9), css);
  // constantes "DEPOIS": texto que a ferramenta considera já aplicado (literais Python entre aspas simples, sem escapes)
  const literais = nome => [...entre(py, nome + " = ", "\nGO_ANTES").matchAll(/'([^'\n]*)'/g)].map(m => m[1]).join("");
  const busca = literais("BUSCA_DEPOIS"), ir = entre(py, "GO_DEPOIS = '", "'\n");
  assert.ok(busca.length > 200 && ir.length > 80, "as constantes foram lidas inteiras");
  assert.ok(app.includes(busca), "BUSCA_DEPOIS não corresponde mais ao app");
  assert.ok(app.includes(ir), "GO_DEPOIS não corresponde mais ao app");
  assert.match(py, /write_text\(html, encoding="utf-8", newline="\\n"\)/, "no Windows, sem newline a ferramenta grava CRLF");
});
