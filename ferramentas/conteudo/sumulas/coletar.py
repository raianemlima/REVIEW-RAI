"""Coleta as súmulas do STF (súmulas e súmulas vinculantes) e do STJ nos sites oficiais e gera o JSON da tela Pesquisar.

    python ferramentas/conteudo/sumulas/coletar.py CACHE/ SAIDA/

Fontes (texto oficial público):
- STF, súmulas 1 a 736: enunciado, data de aprovação e observação vêm do PDF "Súmula do STF - Completo"
  (www.stf.jus.br/arquivo/cms/jurisprudenciaSumula/anexo/Enunciados_Sumulas_STF_1_a_736_Completo.pdf); a situação
  atual (cancelada, revogada, superada, alterada) vem da lista "Aplicação das Súmulas no STF"
  (portal.stf.jus.br/jurisprudencia/sumariosumulas.asp?base=30), que é mais nova que o PDF.
- STF, súmulas vinculantes: a lista (base=26) dá o número e a situação; a página de cada uma dá o enunciado e a
  data de publicação.
- STJ: PDF "Enunciados das Súmulas do STJ" em ordem crescente
  (www.stj.jus.br/docs_internet/jurisprudencia/tematica/download/SU/Verbetes/VerbetesSTJ_asc.pdf), com o órgão, a
  data do julgamento e a nota de cancelamento ou alteração. A consulta scon.stj.jus.br recusa acesso automático.

CACHE guarda o que foi baixado (fora do repositório). SAIDA recebe sumulas.json: copie para arquivos/sumulas/.
Requer beautifulsoup4, lxml e pymupdf.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

import pymupdf
from bs4 import BeautifulSoup

# o STF responde 403 a pedido sem agente de navegador completo e sem Accept
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8", "Accept-Language": "pt-BR,pt;q=0.9"}
STF_PDF = "https://www.stf.jus.br/arquivo/cms/jurisprudenciaSumula/anexo/Enunciados_Sumulas_STF_1_a_736_Completo.pdf"
STF_LISTA = "https://portal.stf.jus.br/jurisprudencia/sumariosumulas.asp?base="
STJ_PDF = "https://www.stj.jus.br/docs_internet/jurisprudencia/tematica/download/SU/Verbetes/VerbetesSTJ_asc.pdf"
SITUACOES = ("cancelada", "revogada", "superada", "alterada")


def baixar(url, arq, minimo=2000, tentativas=3):
    if arq.exists() and arq.stat().st_size > minimo:
        return arq.read_bytes()
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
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


def limpa(t):
    # espaço de largura zero e hífen opcional aparecem no meio das palavras do portal do STF ("cance\u200blada")
    return re.sub(r"\s+", " ", re.sub("[\u200b\u00ad]", "", t or "").replace("\xa0", " ").replace("\u202f", " ")).strip()


def iso(d, m, a):
    try:
        return date(int(a), int(m), int(d)).isoformat()
    except ValueError:
        return ""


def br(data_iso):
    return f"{data_iso[8:10]}/{data_iso[5:7]}/{data_iso[:4]}" if data_iso else ""


def texto_pdf(dados):
    with pymupdf.open(stream=dados, filetype="pdf") as doc:
        return "\n".join(p.get_text() for p in doc)


def situacao_de(txt):
    t = limpa(txt).lower()
    return next((s for s in SITUACOES if s in t), "")


# ---------------------------------------------------------------- STF
def lista_stf(html, vinculante):
    """Lista do portal: número -> (situação atual, endereço da página da súmula)."""
    s = BeautifulSoup(html.decode("utf8", errors="replace"), "lxml")
    rx = re.compile(r"^Súmula Vinculante (\d+)\b(.*)$" if vinculante else r"^Súmula (\d+)\b(.*)$")
    out = {}
    for a in s.find_all("a", href=re.compile(r"sumariosumulas\.asp\?base=\d+&sumula=\d+")):
        m = rx.match(limpa(a.get_text(" ")))
        if m:
            out[int(m.group(1))] = (situacao_de(m.group(2)), "https://portal.stf.jus.br/jurisprudencia/" + a["href"])
    return out


def sumulas_stf_pdf(txt):
    """PDF completo: cada súmula é "SÚMULA N", o enunciado, "Data de Aprovação", a sessão e, às vezes, "Observação"."""
    linhas = [l.rstrip() for l in txt.split("\n")]
    cab = re.compile(r"^\s*SÚMULA (\d+)\s*$")
    inicios = [i for i, l in enumerate(linhas) if cab.match(l)]
    out = {}
    for k, i in enumerate(inicios):
        fim = inicios[k + 1] if k + 1 < len(inicios) else len(linhas)
        bloco = [l for l in linhas[i + 1:fim] if not re.fullmatch(r"\s*\d{1,3}\s*", l)]   # número da página
        if not any(l.strip() == "Data de Aprovação" for l in bloco):
            continue   # sumário do começo do PDF
        ap = next(j for j, l in enumerate(bloco) if l.strip() == "Data de Aprovação")
        enunciado = limpa(" ".join(bloco[:ap]))
        marca = re.search(r"\((Superada|Cancelada|Revogada|Alterada)\)\s*$", enunciado)
        if marca:
            enunciado = enunciado[:marca.start()].strip()
        sessao = limpa(next((l for l in bloco[ap + 1:] if l.strip()), ""))
        md = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", sessao)
        obs = ""
        if any(l.strip() == "Observação" for l in bloco):
            ob = max(j for j, l in enumerate(bloco) if l.strip() == "Observação")
            obs = limpa(" ".join(bloco[ob + 1:]))
        out[int(cab.match(linhas[i]).group(1))] = {
            "texto": enunciado, "data": iso(*md.groups()) if md else "", "ref": sessao,
            "situacao": marca.group(1).lower() if marca else "", "obs": obs}
    return out


def coleta_stf(cache):
    pdf = baixar(STF_PDF, cache / "stf-sumulas-completo.pdf", 100000)
    lista = baixar(STF_LISTA + "30", cache / "stf-lista-30.html", 50000)
    if not pdf or not lista:
        sys.exit("STF: não consegui baixar o PDF das súmulas ou a lista do portal")
    do_pdf, da_lista = sumulas_stf_pdf(texto_pdf(pdf)), lista_stf(lista, False)
    itens = []
    for n in sorted(do_pdf):
        s = do_pdf[n]
        sit, url = da_lista.get(n, ("", ""))
        if sit != s["situacao"]:
            print(f"STF súmula {n}: o PDF diz '{s['situacao']}', a lista do portal diz '{sit}' (vale a lista)", flush=True)
        if n not in da_lista:
            sit = s["situacao"]
        itens.append({"tribunal": "STF", "tipo": "Súmula", "num": n, "texto": s["texto"], "data": s["data"], "ref": s["ref"],
                      "situacao": sit, "obs": s["obs"], "url": url})
    faltam = sorted(set(da_lista) - set(do_pdf))
    if faltam:
        print("STF: súmulas da lista que não estão no PDF:", faltam, flush=True)
    return itens


def pagina_sv(html):
    s = BeautifulSoup(html.decode("utf8", errors="replace"), "lxml")
    sec = s.select_one("section.conteudo") or s
    titulo = sec.select_one("div.titulo")
    if not titulo or not re.match(r"Súmula Vinculante \d+", limpa(titulo.get_text(" "))):
        return None   # o portal devolve a lista quando a súmula não tem página
    corpo = titulo.find_next_sibling("div", class_="parCOM")
    todo = limpa(sec.get_text(" "))
    m = re.search(r"Data de publicação do enunciado:\s*([^.]{0,40}?(\d{1,2})º?[-/.](\d{1,2})[-/.](\d{4}))", todo)
    return {"texto": limpa(corpo.get_text(" ")) if corpo else "", "data": iso(m.group(2), m.group(3), m.group(4)) if m else "",
            "ref": f"Publicada no {re.sub(r' de .*$', '', m.group(1)).strip()} de {br(iso(m.group(2), m.group(3), m.group(4)))}" if m else ""}


def coleta_sv(cache):
    lista = baixar(STF_LISTA + "26", cache / "stf-lista-26.html", 30000)
    if not lista:
        sys.exit("STF: não consegui baixar a lista das súmulas vinculantes")
    itens, pendentes = [], []
    for n, (sit, url) in sorted(lista_stf(lista, True).items()):
        h = baixar(url, cache / f"stf-sv-{n}.html", 30000)
        p = pagina_sv(h) if h else None
        if not p or not p["texto"]:
            print(f"STF súmula vinculante {n}: sem página ou sem enunciado", flush=True)
            continue
        if "pendente de publicação" in p["texto"]:   # a súmula vinculante 30 foi aprovada e nunca publicada
            print(f"STF súmula vinculante {n}: {p['texto']} (fica fora da base)", flush=True)
            pendentes.append(n)
            continue
        itens.append({"tribunal": "STF", "tipo": "Súmula Vinculante", "num": n, "texto": p["texto"], "data": p["data"], "ref": p["ref"],
                      "situacao": sit, "obs": "", "url": url})
    return itens, pendentes


# ---------------------------------------------------------------- STJ
def sumulas_stj_pdf(txt):
    """Cada verbete: "SÚMULA N (SÚMULA CANCELADA)", "VEJA MAIS", o enunciado, "(ÓRGÃO, julgado em ..., DJe ...)" e a nota."""
    linhas = [l.strip() for l in txt.split("\n")]
    linhas = [l for l in linhas if l and l != "VEJA MAIS" and not l.startswith("scon.stj.jus.br/") and not re.fullmatch(r"\d{1,3}(/\d{1,3})?", l)]
    cab = re.compile(r"^(?:\S )?SÚMULA (\d+)(?: \(SÚMULA ([A-Z]+)\))?$")
    inicios = [i for i, l in enumerate(linhas) if cab.match(l)]
    itens = []
    for k, i in enumerate(inicios):
        m = cab.match(linhas[i])
        corpo = limpa(" ".join(linhas[i + 1:inicios[k + 1] if k + 1 < len(inicios) else len(linhas)]))
        # o fecho entre parênteses separa o enunciado da nota; vale o primeiro "(..., julgado em ...)"
        # duas súmulas antigas (152 e 217) só trazem a data do Diário da Justiça
        f = re.search(r"\((?:SÚMULA\s+\d+,\s*)?([A-ZÇÃÕÁÉÍÓÚ ]+?),\s*(julgado em|DJe?)\s*(\d{1,2})/(\d{1,2})/(\d{4})([^()]*)\)", corpo)
        if not f:
            print("STJ súmula", m.group(1), "sem fecho de julgamento:", corpo[-120:], flush=True)
            continue
        orgao = limpa(f.group(1)).title().replace(" De ", " de ")
        data = iso(f.group(3), f.group(4), f.group(5))
        quando = "julgado em" if f.group(2) == "julgado em" else "publicada no DJ de"
        itens.append({"tribunal": "STJ", "tipo": "Súmula", "num": int(m.group(1)), "texto": corpo[:f.start()].strip(), "data": data,
                      "ref": f"{orgao}, {quando} {br(data)}", "situacao": (m.group(2) or "").lower(),
                      "obs": re.sub(r"^SÚMULA [A-Z]+:\s*", "", corpo[f.end():].strip()), "url": ""})
    return itens


def coleta_stj(cache):
    pdf = baixar(STJ_PDF, cache / "stj-verbetes-asc.pdf", 100000)
    if not pdf:
        sys.exit("STJ: não consegui baixar o PDF dos enunciados")
    return sumulas_stj_pdf(texto_pdf(pdf))


def confere(itens, rotulo, esperado_min, pendentes=()):
    nums = [i["num"] for i in itens]
    buracos = sorted(set(range(1, max(nums) + 1)) - set(nums) - set(pendentes))
    vazios = [i["num"] for i in itens if len(i["texto"]) < 15 or not i["data"]]
    print(f"{rotulo}: {len(itens)} (1 a {max(nums)}), fora de vigor ou alteradas: {sum(1 for i in itens if i['situacao'])}", flush=True)
    if buracos or vazios or len(nums) != len(set(nums)) or len(itens) < esperado_min:
        sys.exit(f"{rotulo}: coleta incompleta (faltam {buracos}; sem texto ou sem data: {vazios})")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    cache, saida = Path(args[0]), Path(args[1])
    cache.mkdir(parents=True, exist_ok=True)
    saida.mkdir(parents=True, exist_ok=True)
    stf, (sv, pendentes), stj = coleta_stf(cache), coleta_sv(cache), coleta_stj(cache)
    confere(stf, "STF súmulas", 736)
    confere(sv, "STF súmulas vinculantes", 62, pendentes)
    confere(stj, "STJ súmulas", 676)
    for i in stf + sv + stj:
        for k in ("obs", "url", "situacao"):
            if not i[k]:
                del i[k]
    base = {"gerado": date.today().isoformat(),
            "fontes": {"STF": "https://portal.stf.jus.br/jurisprudencia/sumariosumulas.asp?base=30",
                       "STF vinculantes": "https://portal.stf.jus.br/jurisprudencia/sumariosumulas.asp?base=26", "STJ": STJ_PDF},
            "itens": sv + stf + stj}
    # newline="\n": no Windows o texto sairia em CRLF
    with open(saida / "sumulas.json", "w", encoding="utf8", newline="\n") as f:
        f.write(json.dumps(base, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("pronto:", len(base["itens"]), "súmulas em", saida / "sumulas.json")


if __name__ == "__main__":
    main()
