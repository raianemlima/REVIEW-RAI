"""Converte os e-books conferidos da DPE/RN (DOCX) em e-books do Aprofundamento (Biblioteca > Aprofundamento).

    # os 12 de uma vez, pelo catálogo (ids, disciplinas e títulos; nenhum texto de estudo)
    python3 -I docx_para_ebook.py --catalogo ebooks-conferidos.json --origem PASTA_DOS_DOCX --saida PASTA_SAIDA [--figuras figuras.json]
    # um só
    python3 -I docx_para_ebook.py --id ID --disc DISC --titulo "Título" --subtitulo "Subtítulo" [--figuras figuras.json] ARQUIVO.docx SAIDA.json

Depois: node ferramentas/ajustes/selar_conteudo.mjs conteudo-cifrado/conferidos-dpern.bin PASTA_SAIDA/*.json
O DOCX, o JSON de saída e o arquivo de figuras são material de estudo: NÃO vão para o Git (o repositório é público);
só o .bin selado vai. Guarde-os fora do repositório ou em ferramentas/conteudo/dados/ebooks/, que é ignorada.

O conversor lê o DOCX (o PDF conferido é a exportação dele) só com a biblioteca padrão e escreve a sintaxe curta que
o renderizador do Aprofundamento aceita (ebMd, em app-src.txt):
- cada título de capítulo (estilo "TÍTULO 1 DUO") vira um capítulo do app; o subtítulo (estilo "SUBTITULO DUO") vira "##";
- o que vem antes do primeiro capítulo (a caixa "CONFERÊNCIA", com a lista de correções) vira o capítulo "Apresentação";
  o sumário automático fica de fora, porque o app já tem o seletor de capítulos;
- as caixas da conferência (tabela de uma célula com rótulo colorido: CORREÇÃO, ATUALIZAÇÃO, SÚMULA, TESE,
  JURISPRUDÊNCIA, CONEXÃO) viram citações com o rótulo e um marcador da cor (o app não pinta a caixa);
- as demais caixas de uma célula e as caixas de texto viram citações; tabelas viram tabelas (célula mesclada repete
  vazio; título que ocupa a linha inteira no topo vira uma linha em negrito antes da tabela);
- listas: marcador vira "- "; numeração "1." vira lista numerada; "a)", "i." e semelhantes viram parágrafos com o rótulo;
  o leitor do app renumera as listas numeradas sozinho: onde ele mostraria um número diferente do que está no texto
  (parágrafos "15." e "18." seguidos, ou "2." logo depois de marcadores), o item vira parágrafo, com o número do texto;
- nota de rodapé: a chamada vira "[n]" e o texto da nota vem logo depois do bloco, em citação;
- os links saem só com o texto (o app não torna links clicáveis);
- as caixas "Índice das notas", no fim, viram o capítulo "Índice das notas da conferência";
- imagem: o app não mostra imagem. Cada imagem do DOCX precisa de um texto no arquivo --figuras
  ({"<id do e-book>": ["Markdown da 1ª imagem", "da 2ª", ...]}; "" = imagem só ilustrativa, fica de fora).
  A conversão falha se o número de imagens não bater: nenhuma figura some sem aviso.
O texto não é reescrito. A conversão recusa dado pessoal de marca d'água (e-mail, CPF, "Licenciado para").
"""
import argparse
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MC = "{http://schemas.openxmlformats.org/markup-compatibility/2006}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
V = "{urn:schemas-microsoft-com:vml}"
DGM = "{http://schemas.openxmlformats.org/drawingml/2006/diagram}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"
ESTILO_CAPITULO, ESTILO_SECAO = "TTULO1DUO", "SUBTITULODUO"
MARCA = {"CORREÇÃO": "🔴", "ATUALIZAÇÃO": "🟠", "SÚMULA": "🔵", "TESE": "🔵", "JURISPRUDÊNCIA": "🔵", "CONEXÃO": "🟣"}
TITULO_INDICE = "Índice das notas"
WINGDINGS = {0xE0: "→", 0xE8: "→", 0xF0: "→", 0xDF: "←", 0xFC: "✓", 0xA7: "▪", 0x6C: "●", 0x6E: "■", 0x76: "❖", 0xD8: "➢"}
PII = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\buid:|cpfCnpj|Licenciad[oa] para|Baixado por", re.I)


def falha(msg):
    print(f"erro: {msg}", file=sys.stderr)
    sys.exit(1)


def ligado(e):
    """<w:b/> liga; <w:b w:val="0"/> desliga; ausente = None (herda)."""
    if e is None:
        return None
    return e.get(W + "val") not in ("0", "false", "off")


def romano(n, minusculo):
    out = ""
    for v, s in ((1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while n >= v:
            out += s
            n -= v
    return out.lower() if minusculo else out


def letra(n, minuscula):
    s = ""
    while n > 0:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s.lower() if minuscula else s


class Docx:
    def __init__(self, caminho):
        z = self.zip = zipfile.ZipFile(caminho)
        nomes = self.nomes = set(z.namelist())
        self.rels = {}
        if "word/_rels/document.xml.rels" in nomes:
            for r in ET.fromstring(z.read("word/_rels/document.xml.rels")).findall(REL + "Relationship"):
                self.rels[r.get("Id")] = r.get("Target")
        self.corpo = ET.fromstring(z.read("word/document.xml")).find(W + "body")
        self.estilos = self._estilos(ET.fromstring(z.read("word/styles.xml"))) if "word/styles.xml" in nomes else {}
        self.listas, self.nums = self._numeracao(ET.fromstring(z.read("word/numbering.xml"))) if "word/numbering.xml" in nomes else ({}, {})
        self.rodape = {}
        if "word/footnotes.xml" in nomes:
            for f in ET.fromstring(z.read("word/footnotes.xml")).findall(W + "footnote"):
                if f.get(W + "type") is None:
                    self.rodape[f.get(W + "id")] = f
        self.contadores = {}     # lista abstrata -> {nível: último número} (o Word continua a contagem entre listas da mesma definição)
        self.reinicios = set()   # (numId, nível) cujo reinício (startOverride) já foi aplicado
        self.n_nota = 0
        self.n_figura = 0

    @staticmethod
    def _estilos(raiz):
        bruto = {}
        for s in raiz.findall(W + "style"):
            rpr = s.find(W + "rPr")
            base = s.find(W + "basedOn")
            bruto[s.get(W + "styleId")] = {
                "base": base.get(W + "val") if base is not None else None,
                "b": ligado(rpr.find(W + "b")) if rpr is not None else None,
                "i": ligado(rpr.find(W + "i")) if rpr is not None else None,
            }
        def resolver(sid, chave, visto=()):
            s = bruto.get(sid)
            if s is None or sid in visto:
                return None
            return s[chave] if s[chave] is not None else resolver(s["base"], chave, visto + (sid,))
        return {sid: {"b": bool(resolver(sid, "b")), "i": bool(resolver(sid, "i"))} for sid in bruto}

    @staticmethod
    def _numeracao(raiz):
        abstratos = {}
        for a in raiz.findall(W + "abstractNum"):
            niveis = {}
            for l in a.findall(W + "lvl"):
                fmt, txt, ini = l.find(W + "numFmt"), l.find(W + "lvlText"), l.find(W + "start")
                niveis[int(l.get(W + "ilvl"))] = (fmt.get(W + "val") if fmt is not None else "decimal", txt.get(W + "val") if txt is not None else "", int(ini.get(W + "val")) if ini is not None else 1)
            abstratos[a.get(W + "abstractNumId")] = niveis
        nums = {}
        for n in raiz.findall(W + "num"):
            a = n.find(W + "abstractNumId")
            aid = a.get(W + "val") if a is not None else ""
            reinicio = {}
            for o in n.findall(W + "lvlOverride"):
                ini = o.find(W + "startOverride")
                if ini is not None:
                    reinicio[int(o.get(W + "ilvl"))] = int(ini.get(W + "val"))
            nums[n.get(W + "numId")] = (aid, abstratos.get(aid, {}), reinicio)
        return abstratos, nums

    # ---------- texto corrido ----------
    def _sym(self, e):
        fonte, cod = (e.get(W + "font") or ""), int(e.get(W + "char") or "20", 16)
        if fonte.lower().startswith(("wingdings", "symbol", "webdings")):
            return WINGDINGS.get(cod & 0xFF, "•")
        return chr(cod - 0xF000 if cod >= 0xF000 else cod)

    def _objetos(self, e):
        """Desenho/imagem dentro de um run -> lista de ("figura", None) ou ("caixas", [[parágrafos]])."""
        caixas = [[self.inline(p)[0] for p in t.iter(W + "p")] for t in e.iter(W + "txbxContent")]
        caixas = [[p for p in c if p] for c in caixas]
        caixas = [c for c in caixas if c]
        if caixas:
            return [("caixas", caixas)]
        dg = next(e.iter(DGM + "relIds"), None)
        if dg is not None:           # SmartArt: o texto fica em word/diagrams/dataN.xml, na ordem das ligações com a raiz
            alvo = "word/" + self.rels.get(dg.get(R + "dm"), "").lstrip("/")
            if alvo in self.nomes:
                dados = ET.fromstring(self.zip.read(alvo))
                ordem = {c.get("destId"): int(c.get("srcOrd") or 0) for c in dados.iter(DGM + "cxn") if c.get("type") in (None, "parOf")}
                nos = []
                for k, pt in enumerate(dados.iter(DGM + "pt")):
                    if pt.get("type") in (None, "node"):
                        txt = re.sub(r"\s+", " ", " ".join("".join(t.text or "" for t in par.iter(A + "t")) for par in pt.iter(A + "p"))).strip().replace("*", "∗")
                        if txt:
                            nos.append((ordem.get(pt.get("modelId"), k), k, txt))
                if nos:
                    return [("caixas", [[t] for _, _, t in sorted(nos)])]
        if any(True for _ in e.iter(A + "blip")) or any(True for _ in e.iter(V + "imagedata")):
            return [("figura", None)]
        return []

    def _runs(self, e, estilo, trechos, extras):
        for c in e:
            tag = c.tag
            if tag == W + "r":
                rpr = c.find(W + "rPr")
                b = i = None
                if rpr is not None:
                    b, i = ligado(rpr.find(W + "b")), ligado(rpr.find(W + "i"))
                    rs = rpr.find(W + "rStyle")
                    if rs is not None:
                        h = self.estilos.get(rs.get(W + "val"), {})
                        b = h.get("b") or None if b is None else b
                        i = h.get("i") or None if i is None else i
                b = estilo["b"] if b is None else b
                i = estilo["i"] if i is None else i
                for x in c:
                    t = x.tag
                    if t == W + "t":
                        trechos.append([x.text or "", b, i])
                    elif t == W + "tab":
                        trechos.append([" ", b, i])
                    elif t == W + "br":
                        if x.get(W + "type") not in ("page", "column"):
                            trechos.append(["\n", False, False])
                    elif t == W + "cr":
                        trechos.append(["\n", False, False])
                    elif t == W + "noBreakHyphen":
                        trechos.append(["-", b, i])
                    elif t == W + "sym":
                        trechos.append([self._sym(x), b, i])
                    elif t == W + "footnoteReference":
                        self.n_nota += 1
                        trechos.append([f"[{self.n_nota}]", False, False])
                        extras.append(("nota", (self.n_nota, x.get(W + "id"))))
                    elif t == MC + "AlternateContent":
                        alvo = x.find(MC + "Choice")
                        extras.extend(self._objetos(alvo if alvo is not None else x))
                    elif t in (W + "drawing", W + "pict", W + "object"):
                        extras.extend(self._objetos(x))
            elif tag in (W + "hyperlink", W + "ins", W + "smartTag", W + "fldSimple", W + "sdtContent", W + "sdt"):
                self._runs(c, estilo, trechos, extras)

    def inline(self, p, titulo=False):
        """Parágrafo -> (Markdown de uma linha, extras). Com titulo=True sai texto puro (o app já destaca títulos)."""
        ps = p.find(f"{W}pPr/{W}pStyle")
        estilo = {"b": False, "i": False} if titulo else self.estilos.get(ps.get(W + "val") if ps is not None else "", {"b": False, "i": False})
        trechos, extras = [], []
        self._runs(p, estilo, trechos, extras)
        juntos = []
        for t, b, i in trechos:
            t = t.replace("\u00a0", " ").replace("\u00ad", "").replace("\u200b", "")
            if not t:
                continue
            if titulo:
                b = i = False
            if juntos and (not t.strip(" ") or (juntos[-1][1], juntos[-1][2]) == (b, i)) and "\n" not in t and "\n" not in juntos[-1][0]:
                juntos[-1][0] += t
            else:
                juntos.append([t, bool(b), bool(i)])
        out = []
        for t, b, i in juntos:
            if t == "\n":
                out.append("\n")
                continue
            t = t.replace("*", "∗")
            miolo = t.strip(" ")
            if not miolo or not (b or i):
                out.append(t)
                continue
            m = "***" if b and i else "**" if b else "*"
            out.append(t[:len(t) - len(t.lstrip(" "))] + m + miolo + m + t[len(t.rstrip(" ")):])
        txt = re.sub(r"[ \t]+", " ", "".join(out))
        txt = re.sub(r" *\n *", "\n", txt).strip(" \n")
        return txt, extras

    # ---------- listas ----------
    def rotulo(self, p):
        """(tipo, nível, rótulo): tipo "ul", "ol" (1., 2., ...), "txt" (a), i., ...) ou None."""
        npr = p.find(f"{W}pPr/{W}numPr")
        if npr is None:
            return None, 0, ""
        nid, il = npr.find(W + "numId"), npr.find(W + "ilvl")
        nid, il = (nid.get(W + "val") if nid is not None else "0"), int(il.get(W + "val")) if il is not None else 0
        aid, niveis, reinicio = self.nums.get(nid, ("", {}, {}))
        if nid == "0" or not niveis or il not in niveis:
            return None, 0, ""
        fmt, modelo, _ = niveis[il]
        cont = self.contadores.setdefault(aid, {})
        if il in reinicio and (nid, il) not in self.reinicios:
            self.reinicios.add((nid, il))
            cont[il] = reinicio[il] - 1
        cont[il] = cont.get(il, niveis[il][2] - 1) + 1
        for k in [k for k in cont if k > il]:
            del cont[k]
        if fmt == "bullet":
            return "ul", il, ""
        if fmt == "none":
            return None, 0, ""
        def um(k):
            f, n = niveis.get(k, ("decimal", "", 1))[0], cont.get(k, niveis.get(k, ("", "", 1))[2])
            if f in ("lowerLetter", "upperLetter"):
                return letra(n, f == "lowerLetter")
            if f in ("lowerRoman", "upperRoman"):
                return romano(n, f == "lowerRoman")
            return str(n)
        if fmt == "decimal" and modelo == f"%{il + 1}.":
            return "ol", il, um(il) + "."
        return "txt", il, re.sub(r"%(\d)", lambda m: um(int(m.group(1)) - 1), modelo)

    # ---------- blocos ----------
    def extras_md(self, extras, figuras):
        blocos = []
        for tipo, dado in extras:
            if tipo == "nota":
                n, fid = dado
                nota = self.rodape.get(fid)
                pars = [self.inline(p)[0] for p in nota.iter(W + "p")] if nota is not None else []
                pars = [x for p in pars for x in p.split("\n") if x.strip()]
                if not pars:
                    print(f"  aviso: a nota de rodapé {n} está em branco no documento", file=sys.stderr)
                    pars = ["(nota em branco no material)"]
                blocos.append("\n".join([f"> **[{n}]** {pars[0]}"] + [f"> {x}" for x in pars[1:]]))
            elif tipo == "figura":
                k = self.n_figura
                self.n_figura += 1
                if figuras is None or k >= len(figuras):
                    falha(f"a imagem nº {k + 1} do documento não tem texto no arquivo de figuras (--figuras)")
                if figuras[k].strip():
                    blocos.append(figuras[k].strip("\n"))
            else:
                caixas = dado
                if len(caixas) > 1 and all(len(c) == 1 and len(c[0]) <= 60 for c in caixas):
                    passos = []
                    for c in caixas:           # desenho de fluxo: o DOCX repete as caixas; fica a sequência sem repetição
                        if c[0] not in passos:
                            passos.append(c[0])
                    blocos.append("> " + " → ".join(passos))
                else:
                    for c in caixas:
                        blocos.append("\n".join("> " + x for p in c for x in p.split("\n") if x.strip()))
        return blocos

    def celula(self, tc, extras, marcador_recuo=False):
        """Parágrafos de uma célula, cada um já com o marcador de lista em texto."""
        linhas = []
        for c in tc:
            if c.tag == W + "p":
                txt, ex = self.inline(c)
                extras.extend(ex)
                tipo, _, rot = self.rotulo(c)
                if not txt:
                    continue
                recuo = c.find(f"{W}pPr/{W}ind")
                if tipo == "ul" or (tipo is None and marcador_recuo and recuo is not None and int(recuo.get(W + "left") or recuo.get(W + "start") or 0) > 0):
                    txt = "• " + txt
                elif tipo in ("ol", "txt"):
                    txt = f"{rot} {txt}"
                linhas.extend(x for x in txt.split("\n") if x.strip())
            elif c.tag == W + "tbl":
                for tr in c.iter(W + "tr"):
                    cel = [" ".join(self.celula(t, extras)) for t in tr.findall(W + "tc")]
                    if any(cel):
                        linhas.append(" · ".join(x for x in cel if x))
        return linhas

    def tabela(self, tbl):
        """Tabela do DOCX -> (tipo, Markdown, extras, rótulo, título). tipo: "caixa" ou "tabela"."""
        linhas_x = tbl.findall(W + "tr")
        extras = []
        celulas = [tr.findall(W + "tc") for tr in linhas_x]
        if all(len(c) <= 1 for c in celulas):
            # caixa de uma coluna: da conferência (rótulo colorido no primeiro run) ou caixa simples do texto
            tcs = [c[0] for c in celulas if c]
            rot = tit = ""
            p0 = tcs[0].find(W + "p") if tcs else None
            if p0 is not None:
                runs = [r for r in p0.iter(W + "r") if "".join(t.text or "" for t in r.findall(W + "t")).strip()]
                if runs and runs[0].find(f"{W}rPr/{W}shd") is not None:
                    rot = "".join(t.text or "" for t in runs[0].findall(W + "t")).strip()
                    tit = re.sub(r"\s+", " ", "".join("".join(t.text or "" for t in r.findall(W + "t")) for r in runs[1:])).strip().replace("*", "∗")
            linhas = []
            for k, tc in enumerate(tcs):
                ls = self.celula(tc, extras, marcador_recuo=bool(rot))
                if k == 0 and rot:
                    ls = ls[1:]                    # a primeira linha (rótulo + título) é refeita abaixo
                linhas.extend(ls)
            if rot:
                cab = " ".join(x for x in (MARCA.get(rot, ""), rot) if x) + (f" · {tit}" if tit else "")
                linhas.insert(0, f"**{cab}**")
            if not linhas:
                return "vazio", "", extras, rot, tit
            return "caixa", "\n".join("> " + l for l in linhas), extras, rot, tit
        grade = []
        for tcs in celulas:
            linha = []
            for tc in tcs:
                pr = tc.find(W + "tcPr")
                span = int(pr.find(W + "gridSpan").get(W + "val")) if pr is not None and pr.find(W + "gridSpan") is not None else 1
                vm = pr.find(W + "vMerge") if pr is not None else None
                continua = vm is not None and vm.get(W + "val") in (None, "continue")
                txt = "" if continua else "<br>".join(self.celula(tc, extras)).replace("|", "/")
                linha.append((txt, span))
            grade.append(linha)
        ncol = max(sum(s for _, s in l) for l in grade)
        antes = []
        while len(grade) > 2 and len(grade[0]) == 1 and grade[0][0][1] >= ncol and grade[0][0][0]:
            antes.append("**" + grade.pop(0)[0][0].replace("**", "").replace("<br>", " ") + "**")
        md = []
        for k, l in enumerate(grade):
            cel = []
            for txt, span in l:
                cel.extend([txt] + [""] * (span - 1))
            cel += [""] * (ncol - len(cel))
            md.append("| " + " | ".join(cel) + " |")
            if k == 0:
                md.append("| " + " | ".join(["---"] * ncol) + " |")
        return "tabela", "\n\n".join(antes + ["\n".join(md)]), extras, "", ""


ITEM = re.compile(r"^(\s*)([-*•]|(\d+)\.)\s+(.*)$")


def proteger_numeracao(md):
    """Refaz a conta do leitor do app (ebMd) e tira da lista o item cujo número ele mostraria errado.

    O leitor numera cada lista a partir do primeiro item e ignora o número escrito nos seguintes. Um U+2060 (invisível)
    depois do ponto faz a linha deixar de ser item de lista: ela aparece como parágrafo, com o número do texto.
    """
    linhas, pilha = md.split("\n"), []
    for k, l in enumerate(linhas):
        if not l.strip():
            if not ITEM.match(linhas[k + 1] if k + 1 < len(linhas) else ""):
                pilha = []
            continue
        it = ITEM.match(l)
        if not it:
            if not (pilha and re.match(r"^\s+\S", l)):
                pilha = []
            continue
        d, tipo, num = len(it.group(1)), ("ol" if it.group(3) else "ul"), int(it.group(3) or 0)
        while pilha and d < pilha[-1][0]:
            pilha.pop()
        if not pilha or d > pilha[-1][0]:
            pilha.append([d, tipo, num])
        elif pilha[-1][1] != tipo:
            pilha[-1] = [d, tipo, 1]
        else:
            pilha[-1][2] += 1
        if tipo == "ol" and pilha[-1][2] != num:
            linhas[k] = f"{it.group(1)}{num}.\u2060 {it.group(4)}"
            pilha = []
    return "\n".join(linhas)


def converter(caminho, eid, disc, titulo, subtitulo, grupo, atualizado, figuras):
    d = Docx(caminho)
    caps = [{"t": "Apresentação", "blocos": []}]
    indice = None
    cont = {"capitulos": 0, "secoes": 0, "caixas": {}, "caixas_texto": 0, "tabelas": 0, "itens_lista": 0, "notas": 0, "figuras": 0}

    def destino():
        return indice if indice is not None else caps[-1]["blocos"]

    primeiro = True
    for e in d.corpo:
        if e.tag == W + "p":
            ps = e.find(f"{W}pPr/{W}pStyle")
            estilo = ps.get(W + "val") if ps is not None else ""
            if estilo in (ESTILO_CAPITULO, ESTILO_SECAO):
                txt, extras = d.inline(e, titulo=True)
                txt = txt.replace("\n", " ").strip()
                if txt and estilo == ESTILO_CAPITULO:
                    if indice is not None:
                        falha(f"capítulo \"{txt}\" depois do índice das notas")
                    caps.append({"t": txt.upper(), "blocos": []})
                    cont["capitulos"] += 1
                elif txt:
                    destino().append(("b", "## " + txt))
                    cont["secoes"] += 1
            else:
                txt, extras = d.inline(e)
                tipo, nivel, rot = d.rotulo(e)
                if txt and primeiro and len(caps) == 1:
                    primeiro = False          # a primeira linha do arquivo é o título do e-book, que o app já mostra
                    txt = ""
                if txt:
                    if tipo == "ul":
                        destino().append(("li", "  " * nivel + "- " + txt.replace("\n", "<br>")))
                        cont["itens_lista"] += 1
                    elif tipo == "ol":
                        destino().append(("li", "  " * nivel + f"{rot} " + txt.replace("\n", "<br>")))
                        cont["itens_lista"] += 1
                    else:
                        destino().append(("b", (f"{rot} " if tipo == "txt" else "") + txt.replace("\n", "<br>")))
                        cont["itens_lista"] += tipo == "txt"
            for b in d.extras_md(extras, figuras):
                destino().append(("b", b))
        elif e.tag == W + "tbl":
            tipo, md, extras, rot, tit = d.tabela(e)
            if rot and tit == TITULO_INDICE and indice is None:
                indice = []
            if tipo == "caixa":
                destino().append(("b", md))
                if rot:
                    cont["caixas"][rot] = cont["caixas"].get(rot, 0) + 1
                else:
                    cont["caixas_texto"] += 1
            elif tipo == "tabela":
                destino().append(("b", md))
                cont["tabelas"] += 1
            for b in d.extras_md(extras, figuras):
                destino().append(("b", b))
        # w:sdt no corpo é o sumário automático do Word: fica de fora
    cont["notas"], cont["figuras"] = d.n_nota, d.n_figura
    if figuras is not None and d.n_figura != len(figuras):
        falha(f"{eid}: o arquivo de figuras tem {len(figuras)} textos, mas o documento tem {d.n_figura} imagens")
    if not cont["capitulos"]:
        falha(f"{eid}: nenhum título de capítulo (estilo \"TÍTULO 1 DUO\") no documento")
    if indice:
        caps.append({"t": "Índice das notas da conferência", "blocos": indice})

    def juntar(blocos):
        out = []
        for k, (tipo, txt) in enumerate(blocos):
            out.append(txt)
            if k + 1 < len(blocos):
                out.append("\n" if tipo == "li" and blocos[k + 1][0] == "li" else "\n\n")
        return proteger_numeracao("".join(out).strip("\n")) + "\n"

    saida = []
    for c in caps:
        if not c["blocos"]:
            if c["t"] == "Apresentação":
                continue
            falha(f"{eid}: capítulo \"{c['t']}\" sem texto")
        saida.append({"id": f"c{len(saida) + 1}", "t": c["t"], "md": juntar(c["blocos"])})
    ebook = {"id": eid, "titulo": titulo, "subtitulo": subtitulo, "disc": disc, "atualizado": atualizado, "caps": saida}
    if grupo:
        ebook = {**{k: ebook[k] for k in ("id", "titulo", "subtitulo", "disc")}, "grupo": grupo, "atualizado": atualizado, "caps": saida}
    tudo = "\n".join(c["t"] + "\n" + c["md"] for c in saida)
    m = PII.search(tudo)
    if m:
        falha(f"{eid}: dado pessoal ou marca d'água no texto (\"{m.group(0)[:40]}\")")
    for l in tudo.split("\n"):
        if re.match(r"^#(\s|#{6,})", l) or "\x00" in l:
            falha(f"{eid}: linha que o app não renderiza: {l[:60]}")
    cont["caracteres"] = sum(len(c["md"]) for c in saida)
    return ebook, cont


def resumo(eid, ebook, cont):
    caixas = ", ".join(f"{k} {v}" for k, v in sorted(cont["caixas"].items()))
    return (f"{eid}: {len(ebook['caps'])} capítulos, {cont['secoes']} seções, {cont['caracteres']:,} caracteres; caixas da conferência: {caixas or 'nenhuma'}; "
            f"outras caixas {cont['caixas_texto']}, tabelas {cont['tabelas']}, itens de lista {cont['itens_lista']}, notas de rodapé {cont['notas']}, imagens {cont['figuras']}")


def main():
    ap = argparse.ArgumentParser(description="E-book conferido (DOCX) -> JSON do Aprofundamento")
    ap.add_argument("--catalogo")
    ap.add_argument("--origem")
    ap.add_argument("--saida")
    ap.add_argument("--figuras")
    ap.add_argument("--id")
    ap.add_argument("--disc")
    ap.add_argument("--titulo")
    ap.add_argument("--subtitulo", default="")
    ap.add_argument("--grupo", default="")
    ap.add_argument("--atualizado", default="")
    ap.add_argument("arquivos", nargs="*")
    a = ap.parse_args()
    figuras = json.load(open(a.figuras, encoding="utf-8")) if a.figuras else {}
    if a.catalogo:
        if not (a.origem and a.saida):
            falha("com --catalogo, informe --origem (pasta dos DOCX) e --saida (pasta dos JSON)")
        cat = json.load(open(a.catalogo, encoding="utf-8"))
        os.makedirs(a.saida, exist_ok=True)
        vistos = set()
        for item in cat["ebooks"]:
            if item["id"] in vistos:
                falha(f"id repetido no catálogo: {item['id']}")
            vistos.add(item["id"])
            origem = os.path.join(a.origem, item["arquivo"])
            if not os.path.exists(origem):
                falha(f"arquivo não encontrado: {origem}")
            ebook, cont = converter(origem, item["id"], item["disc"], item["titulo"], item.get("subtitulo", ""), cat.get("grupo", ""), cat["atualizado"], figuras.get(item["id"], []))
            with open(os.path.join(a.saida, item["id"] + ".json"), "w", encoding="utf-8", newline="\n") as f:
                json.dump(ebook, f, ensure_ascii=False)
            print(resumo(item["id"], ebook, cont))
        return
    if len(a.arquivos) != 2 or not (a.id and a.disc and a.titulo and a.atualizado):
        falha("uso: --id ID --disc DISC --titulo T --atualizado AAAA-MM-DD [--subtitulo S] [--grupo G] [--figuras F.json] ARQUIVO.docx SAIDA.json")
    ebook, cont = converter(a.arquivos[0], a.id, a.disc, a.titulo, a.subtitulo, a.grupo, a.atualizado, figuras.get(a.id, []))
    with open(a.arquivos[1], "w", encoding="utf-8", newline="\n") as f:
        json.dump(ebook, f, ensure_ascii=False)
    print(resumo(a.id, ebook, cont))


if __name__ == "__main__":
    main()
