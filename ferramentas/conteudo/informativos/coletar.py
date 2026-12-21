"""Coleta os Informativos do STF e do STJ (texto oficial público) e gera JSON para a aba Informativos.

    python ferramentas/conteudo/informativos/coletar.py CACHE/ SAIDA/ [--desde 2024-01-01] [--ate 2023-12-31]
                                                                     [--stf-de 1120] [--stj-de 799]

--ate descarta as edições divulgadas depois da data; --stf-de e --stj-de dizem em que edição começar a descer (sem
eles, a busca começa na mais nova). Servem para coletar só anos anteriores sem rebaixar os mais novos.

- STF: https://www.stf.jus.br/arquivo/informativo/documento/informativo<N>.htm
- STJ: https://processo.stj.jus.br/jurisprudencia/externo/informativo/?acao=pesquisarumaedicao&livre=<NNNN>

CACHE guarda o HTML baixado (fora do repositório, para não rebaixar). SAIDA recebe um JSON por tribunal e
ano (stf-2024.json, stj-2025.json...) e o indice.json. Os dois tribunais publicam texto oficial, sem marca
d'água nem dado pessoal. Requer beautifulsoup4 e lxml.

O STF mudou a página duas vezes: até a edição 1001 (dezembro de 2020) o texto vem separado por <br>, sem "Resumo:"
nem "Tese fixada:" (parse_stf_antigo); as edições 1002 a 1004 estão em UTF-8; daí em diante valem os parágrafos <p>.
"""
import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

# o STF responde 403 a pedido sem agente de navegador completo e sem Accept
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "Accept-Language": "pt-BR,pt;q=0.9"}
MESES = {m: i + 1 for i, m in enumerate(
    "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split())}
DATA_EXT = re.compile(r"(\d{1,2})º? de (\w+) (?:de )?(\d{4})", re.I)


def baixar(url, arq, tentativas=3):
    if arq.exists() and arq.stat().st_size > 2000:
        return arq.read_bytes()
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                dados = r.read()
            arq.write_bytes(dados)
            time.sleep(0.3)
            return dados
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(2 * (i + 1))
        except Exception:
            time.sleep(2 * (i + 1))
    return None


def data_iso(txt):
    m = DATA_EXT.search(txt or "")
    if not m or m.group(2).lower() not in MESES:
        return ""
    return date(int(m.group(3)), MESES[m.group(2).lower()], int(m.group(1))).isoformat()


def limpa(t):
    return re.sub(r"\s+", " ", (t or "").replace("\xa0", " ")).strip()


META_CHARSET = re.compile(r"(?i)<meta[^>]+charset[^>]*>")


def sopa(texto):
    """O texto já vem decodificado. Com o <meta charset=ISO-8859-1> da página, o lxml relê parte dele como ISO-8859-1
    e troca "ç" por "Ã§" em blocos inteiros (acontecia em edições do STJ); sem o <meta>, não."""
    return BeautifulSoup(META_CHARSET.sub("", texto), "lxml")


def decodifica(html_bytes):
    """As edições 1002 a 1004 do STF vêm em UTF-8, apesar do cabeçalho da página."""
    try:
        return html_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return html_bytes.decode("cp1252", errors="replace")


# ---------------------------------------------------------------- STJ
def decodifica_stj(html_bytes):
    """A página do STJ é ISO-8859-1, com pontuação do Windows-1252 (aspas curvas, travessão) em alguns textos."""
    t = html_bytes.decode("latin-1")
    return re.sub("[\u0080-\u009f]", lambda m: m.group(0).encode("latin-1").decode("cp1252", errors="ignore"), t)


def parse_stj(html, n):
    s = sopa(html)
    blocos = s.select(".clsInformativoBlocoItem")
    if not blocos:
        return None
    ed = {"tribunal": "STJ", "info": n, "data": "", "itens": []}
    atual, orgao = None, ""
    for b in blocos:
        t = b.select_one(".clsInformativoTitulo")
        if t:  # a página traz outras edições (destaques); cada bloco diz a sua
            tit = limpa(t.get_text(" "))
            m = re.match(r"Informativo\s*n[ºo°]\.?\s*(\d+)", tit)
            atual = int(m.group(1)) if m else None
            if atual == n and not ed["data"]:
                ed["data"] = data_iso(tit)
        if atual != n:
            continue
        og = b.select_one(".clsInformativoOrgaojulgador")
        if og:
            orgao = limpa(og.get_text(" ")).title()
        it = {"orgao": orgao}
        rotulo = None
        for lin in b.select(".divLinha"):
            lab = lin.select_one(".clsInformativoLabel")
            txt = lin.select_one(".clsInformativoTexto, .clsInformativoTextoFormatado")
            if lab and limpa(lab.get_text(" ")):
                rotulo = limpa(lab.get_text(" "))
                if txt is None:
                    continue
            if txt is None or rotulo is None:
                continue
            valor = limpa(txt.get_text(" "))
            chave = {"Processo": "processo", "Ramo do Direito": "ramo", "Tema": "tema", "Destaque": "tese",
                     "Informações do Inteiro Teor": "resumo", "Informações Adicionais": "adicionais"}.get(rotulo)
            if chave and valor:
                it[chave] = it[chave] + (" | " if chave == "adicionais" else " ") + valor if chave in it else valor
        if not it.get("tema") and it.get("tese"):
            if it["tese"].startswith("Informamos que"):
                continue   # aviso de que o destaque de outra edição foi alterado: não é julgado
            it["tema"] = limpa(it.get("processo", "").split(",")[0])   # sem "Tema" na página: o processo serve de título
        if it.get("tema") or it.get("tese"):
            ed["itens"].append(it)
    return ed if ed["itens"] else None


def coleta_stj(cache, desde, ate="9999", inicio=0, parar_apos_falhas=3):
    eds, n, falhas = [], inicio or 920, 0
    # procura a edição mais nova descendo até achar uma que exista
    while n > 0:
        arq = cache / f"stj{n:04d}.html"
        h = baixar(f"https://processo.stj.jus.br/jurisprudencia/externo/informativo/?acao=pesquisarumaedicao&livre={n:04d}", arq)
        ed = parse_stj(decodifica_stj(h), n) if h else None
        if ed is None:
            arq.unlink(missing_ok=True)
            if eds:
                falhas += 1
                if falhas >= parar_apos_falhas:
                    break
            n -= 1
            continue
        falhas = 0
        if ed["data"] and ed["data"] < desde:
            break
        if ed["data"] <= ate:
            eds.append(ed)
            print("STJ", n, ed["data"], len(ed["itens"]), flush=True)
        n -= 1
    return eds


# ---------------------------------------------------------------- STF
ORGAO = re.compile(r"^\d+(?:\.\d+)?\s+(PLENÁRIO|PRIMEIRA TURMA|SEGUNDA TURMA|TURMAS?)\s*$", re.I)
FIM_CORPO = re.compile(r"^\d+(?:\.\d+)?\s+(INOVAÇÕES NORMATIVAS|PLENÁRIO VIRTUAL EM EVIDÊNCIA|ÍNDICE|SESSÕES|AGENDA|CLIPPING|REPERCUSSÃO GERAL EM EVIDÊNCIA)", re.I)
ODS = re.compile(r"^ODS:\s*[\d, e]+?\s*(?=[A-ZÀ-Ú“]|$)")
RAMO = re.compile(r"^(DIREITO|DIREITOS|SISTEMA|PROCESSO|ADMINISTRAÇÃO|ASSUNTOS|ORDEM|TRIBUTAÇÃO)\b[^a-zçãõáéíóú]*$")
FECHA = re.compile(r"(relator|relatora|rel\.|redator).{0,200}(julgamento|julgado|j\.|sessão|finalizado)|(julgamento (finalizado|iniciado|em)|julgado em)\b", re.I)
PROCESSO = re.compile(r"^(?:QO n[oa] )?[A-Z][A-Za-z]{1,7} \d")   # "ADI 6.536/DF, relator ...": linha de processo no fim do julgado
TRAVESSAO = re.compile(r" [–—-] ")
PARTES = re.compile(r"^(?:(?:\d+ª )?Parte(?: \d+)?\s*[:\-–—]?\s*|\(parte (?:inicial|final) do julgamento\)\s*)+$", re.I)   # atalhos de áudio e vídeo: "Parte 1 - Parte 2 -"
TIT = "@@TIT@@"


def eh_fecho(p):
    """Linha que fecha o julgado: "ADI 1/DF, relator Min. X, julgamento em ..." ou, até 2020, "ADI 1/DF, rel. Min. X, 15.5.2019. (ADI-1)"."""
    return len(p) < 600 and bool(FECHA.search(p) or (PROCESSO.match(p) and re.search(r"julgamento virtual|\([A-Za-z]+-\d+\)\s*$", p)))


def parse_stf(html_bytes, n):
    t = decodifica(html_bytes)
    s = sopa(t)
    for br in s.find_all("br"):
        br.replace_with(" ")
    # get_text("") e não " ": a página parte palavras em vários <span> ("j" + "ulgamento") e o espaço quebrava o fecho
    ps = [limpa(p.get_text("")) for p in s.body.find_all("p")] if s.body else []
    ps = [p for p in ps if p]
    if len(ps) < 20:
        return parse_stf_antigo(t, n)
    topo = " ".join(ps[:6])
    m = re.search(r"Data de divulga[çc][ãa]o:\s*(.+?)(?:\s{2}|$)", topo)
    data = data_iso(m.group(1)) if m else data_iso(topo)
    ed = {"tribunal": "STF", "info": n, "data": data, "itens": []}
    # corpo: o sumário vem antes; o corpo começa na seção (órgão) que precede o 1º cabeçalho de ramo em maiúsculas
    prim = next((i for i, p in enumerate(ps) if p.isupper() and p.startswith("DIREITO") and TRAVESSAO.search(p)), None)
    if prim is None:
        return ed
    antes = [i for i in range(prim) if ORGAO.match(ps[i])]
    ini = antes[-1] if antes else prim
    orgao, ramo = "", ""
    atual = None
    modo = None
    ultimo = None   # julgado fechado por último: as outras linhas de processo do mesmo julgado vão para o fecho dele

    def fecha():
        nonlocal atual, ultimo
        ultimo = None
        if atual and atual.get("titulo") and "Nenhum caso foi selecionado" not in atual["titulo"]:
            atual["resumo"] = " ".join(atual.pop("_res", [])).strip()
            atual["notas"] = atual.pop("_notas", [])
            atual.pop("_fechado", None)
            atual.pop("_aberto", None)
            for k in ("tese", "resumo"):
                if not atual.get(k):
                    atual.pop(k, None)
            ed["itens"].append(atual)
            ultimo = atual if atual.get("fecho") else None
        atual = None

    for p in ps[ini:]:
        up = p.upper()
        if FIM_CORPO.match(p) or up.startswith("INOVAÇÕES NORMATIVAS") or p.startswith("Supremo Tribunal Federal - STF"):   # o último é o rodapé
            fecha()
            break
        mo = ORGAO.match(p)
        if mo:
            fecha()
            orgao = {"PLENÁRIO": "Plenário", "PRIMEIRA TURMA": "Primeira Turma", "SEGUNDA TURMA": "Segunda Turma"}.get(mo.group(1).upper(), "Turmas")
            continue
        if p == "Sumário" or p.upper() == "SUMÁRIO" or PARTES.match(p):
            continue
        if p.isupper() and up.startswith("DIREITO") and len(p) < 400:
            if atual is None or atual.get("_aberto") is False or atual.get("_res") or atual.get("_fechado"):
                fecha()
            ramo = p
            continue
        if atual is None:
            if ultimo and PROCESSO.match(p) and eh_fecho(p):
                ultimo["fecho"] += " | " + p   # julgamento conjunto: uma linha por processo
                continue
            if ultimo and re.match(r"^\(\d+\)", p):
                ultimo["notas"].append(p)   # nota que veio depois da linha do processo
                continue
            if len(p) < 400 and not p.endswith(":"):
                atual = {"orgao": orgao, "ramo": ramo, "titulo": p, "_res": [], "_notas": []}
                modo = "res"
            continue
        if re.fullmatch(r"tese fixada:?", p, re.I) or p.startswith("Tese fixada:") and len(p) < 20:
            modo = "tese"
            continue
        if re.fullmatch(r"resumo:?", p, re.I):
            modo = "res"
            continue
        if re.match(r"^\(\d+\)", p):
            atual["_notas"].append(p)
            continue
        if modo == "tese":
            atual["tese"] = (atual.get("tese", "") + " " + p).strip()
            continue
        # só linha que começa pelo processo: parágrafo do resumo com "relator" e "julgamento" não fecha o julgado
        if PROCESSO.match(p) and eh_fecho(p) and len(atual["_res"]) >= 1:
            atual["fecho"] = p
            atual["_fechado"] = True
            fecha()
            continue
        p = ODS.sub("", p).strip()
        if p:
            atual["_res"].append(p)
    fecha()
    return ed


ORGAO_ANT = re.compile(r"^(?:\d+(?:\.\d+)? )?(PLENÁRIO|REPERCUSSÃO GERAL|PRIMEIRA TURMA|SEGUNDA TURMA|1ª TURMA|2ª TURMA)$", re.I)


def parse_stf_antigo(t, n):
    """Edições até a 1001: sem <p>. Cada julgado começa numa âncora <a name>, precedida do ramo em maiúsculas."""
    t = re.sub(r"(?i)<a\s+name=[^>]*>", lambda m: f"<br>{TIT} " + m.group(0), t)
    t = re.sub(r"(?i)<br\s*/?>|</center>|</p>|</div>|</tr>|</li>", "\n", t)
    s = sopa(t)
    for x in s(["script", "style"]):
        x.decompose()
    ls = [limpa(l) for l in s.get_text("").split("\n")]
    ls = [l for l in ls if l]
    if len(ls) < 20:
        return None
    topo = " ".join(ls[:14])
    m = re.search(r"Data de divulga[çc][ãa]o:\s*(.+?)\.", topo)
    data = data_iso(m.group(1)) if m else data_iso(re.sub(r"^.*?Bras[íi]lia,", "", topo))
    ed = {"tribunal": "STF", "info": n, "data": data, "itens": []}
    # o corpo começa no primeiro órgão em maiúsculas (o sumário usa "Plenário", "1ª Turma") ou na âncora "1.1 Plenário"
    ini = next((i for i, l in enumerate(ls) if (l.isupper() and ORGAO_ANT.match(l)) or (l.startswith(TIT) and ORGAO_ANT.match(l[len(TIT):].strip()))), None)
    if ini is None:
        return ed
    nomes = {"PLENÁRIO": "Plenário", "REPERCUSSÃO GERAL": "Plenário", "PRIMEIRA TURMA": "Primeira Turma", "1ª TURMA": "Primeira Turma",
             "SEGUNDA TURMA": "Segunda Turma", "2ª TURMA": "Segunda Turma"}
    orgao, ramo, atual, modo, ultimo = "", "", None, "res", None

    def fecha():
        nonlocal atual, ultimo
        ultimo = None
        if atual and atual["titulo"] and (atual["_res"] or atual.get("tese")):
            atual["resumo"] = " ".join(atual.pop("_res")).strip()
            atual["notas"] = atual.pop("_notas")
            for k in ("tese", "resumo", "fecho"):
                if not atual.get(k):
                    atual.pop(k, None)
            ed["itens"].append(atual)
            ultimo = atual if atual.get("fecho") else None
        atual = None

    for l in ls[ini:]:
        marcada = l.startswith(TIT)
        txt = l[len(TIT):].strip() if marcada else l
        mo = ORGAO_ANT.match(txt)
        if mo and (marcada or txt.isupper()):
            fecha()
            orgao, ramo = nomes[mo.group(1).upper()], ""
            continue
        if marcada:
            fecha()
            if not txt:
                continue
            if txt.isupper() or re.match(r"^\d+(\.\d+)? ", txt) or txt.startswith("*") or re.match(r"(?i)(clipping|inovações|outras informações|transcrições)", txt):
                if not re.match(r"^1 - INFORMATIVO$", txt):
                    break   # Clipping, Inovações Legislativas, Plenário Virtual em Evidência: acabou o corpo
                continue
            atual = {"orgao": orgao, "ramo": ramo, "titulo": re.sub(r"\s*-\s*$", "", txt), "_res": [], "_notas": []}
            ramo, modo = "", "res"
            continue
        if txt.isupper() and txt.startswith("DIREITO") and len(txt) < 400:
            fecha()
            ramo = txt
            continue
        if PARTES.match(txt):
            continue
        if atual is None:
            if ultimo and PROCESSO.match(txt) and eh_fecho(txt):
                ultimo["fecho"] += " | " + txt
            continue
        if re.fullmatch(r"tese fixada:?", txt, re.I):
            modo = "tese"
            continue
        if re.fullmatch(r"resumo:?", txt, re.I):
            modo = "res"
            continue
        if re.fullmatch(r"ODS:?\s*[\d, e]+", txt):   # selo dos Objetivos de Desenvolvimento Sustentável
            continue
        if re.match(r"^\(\d+\)", txt):
            atual["_notas"].append(txt)
            continue
        if modo == "tese":
            atual["tese"] = (atual.get("tese", "") + " " + txt).strip()
            continue
        if atual["_res"] and PROCESSO.match(txt) and eh_fecho(txt):
            atual["fecho"] = txt
            fecha()
            continue
        atual["_res"].append(txt)
    fecha()
    return ed


def coleta_stf(cache, desde, ate="9999", inicio=0):
    eds, n, falhas = [], inicio or 1260, 0
    while n > 0:
        arq = cache / f"stf{n}.htm"
        h = baixar(f"https://www.stf.jus.br/arquivo/informativo/documento/informativo{n}.htm", arq)
        ed = parse_stf(h, n) if h else None
        if ed is None:
            arq.unlink(missing_ok=True)
            if eds:
                falhas += 1
                if falhas >= 3:
                    break
            n -= 1
            continue
        falhas = 0
        if ed["data"] and ed["data"] < desde:
            break
        if ed["data"] <= ate:
            eds.append(ed)
            print("STF", n, ed["data"], len(ed["itens"]), flush=True)
        n -= 1
    return eds


def main():
    args, opc, bruto = [], {}, sys.argv[1:]
    while bruto:
        a = bruto.pop(0)
        if a.startswith("--"):
            opc[a[2:]] = bruto.pop(0) if bruto else ""
        else:
            args.append(a)
    desde, ate = opc.get("desde", "2024-01-01"), opc.get("ate", "9999")
    inicio = {"stf": int(opc.get("stf-de", 0)), "stj": int(opc.get("stj-de", 0))}
    if len(args) != 2:
        sys.exit(__doc__)
    cache, saida = Path(args[0]), Path(args[1])
    cache.mkdir(parents=True, exist_ok=True)
    saida.mkdir(parents=True, exist_ok=True)
    indice = []
    for nome, fn in (("stf", coleta_stf), ("stj", coleta_stj)):
        eds = fn(cache, desde, ate, inicio[nome])
        por_ano = {}
        for e in eds:
            por_ano.setdefault((e["data"] or "0000")[:4], []).append(e)
        for ano, lst in por_ano.items():
            lst.sort(key=lambda e: -e["info"])
            (saida / f"{nome}-{ano}.json").write_text(json.dumps(lst, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
            indice.append({"tribunal": nome.upper(), "ano": ano, "edicoes": len(lst), "itens": sum(len(e["itens"]) for e in lst),
                           "de": min(e["info"] for e in lst), "ate": max(e["info"] for e in lst), "arquivo": f"{nome}-{ano}.json"})
    (saida / "indice.json").write_text(json.dumps(sorted(indice, key=lambda x: (x["tribunal"], x["ano"])), ensure_ascii=False, indent=1), encoding="utf8", newline="\n")   # sem newline, o Windows grava CRLF
    print("pronto:", sum(i["itens"] for i in indice), "itens")


if __name__ == "__main__":
    main()
