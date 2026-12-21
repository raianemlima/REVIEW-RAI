# Extrai o item 17.2 (Conhecimentos) do Edital nº 1 – DPE/RN – Defensor (Cebraspe, 1º/12/2026) para o catálogo do Cronograma.
import json, re, sys, unicodedata, vm_catalogo
ENT = sys.argv[1]; SAIDA = sys.argv[2]; REPO = sys.argv[3]
linhas = open(ENT, encoding="utf-8").read().split("\n")
# 1. texto corrido com a página de cada caractere
pag = 55; partes = []; paginas = []
for l in linhas:
    m = re.match(r"===== PÁGINA (\d+) =====", l)
    if m: pag = int(m.group(1)); continue
    t = l.strip()
    if not t: continue
    partes.append(t); paginas.append(pag)
# posição inicial de cada linha no texto corrido
texto = ""; pos_pag = []
for t, p in zip(partes, paginas):
    pos_pag.append((len(texto), p)); texto += t + " "
def pagina_em(i):
    p = pos_pag[0][1]
    for ini, pg in pos_pag:
        if ini <= i: p = pg
        else: break
    return p
# 2. vocabulário do catálogo para colar palavras partidas pela extração ("Órgão s", "nu lidades")
vocab = vm_catalogo.vocabulario(REPO)
def norm(s): return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
def colar(t):
    toks = t.split(" "); out = []; i = 0
    while i < len(toks):
        a = toks[i]
        if i + 1 < len(toks):
            b = toks[i + 1]; ab = a + b
            la, lb, lab = norm(a.strip(".,;:()")), norm(b.strip(".,;:()")), norm(ab.strip(".,;:()"))
            if la and lb and lab in vocab and (la not in vocab or lb not in vocab or len(lb) == 1) and a[-1:].isalpha() and b[:1].isalpha() and not b[:1].isupper():
                out.append(ab); i += 2; continue
        out.append(a); i += 1
    return " ".join(out)
DISCIPLINAS = [
    ("DIREITO CONSTITUCIONAL", "direito_constitucional", ["direito_constitucional"], "I"),
    ("DIREITO ADMINISTRATIVO", "direito_administrativo", ["direito_administrativo"], "I"),
    ("PRINCÍPIOS INSTITUCIONAIS DA DEFENSORIA PÚBLICA", "principios_institucionais", ["direito_institucional_defensoria_publica"], "I"),
    ("DIREITO PENAL", "direito_penal", ["direito_penal", "legislacao_penal_extravagante"], "II"),
    ("DIREITO PROCESSUAL PENAL", "direito_processual_penal", ["direito_processual_penal"], "II"),
    ("EXECUÇÃO PENAL", "execucao_penal", ["execucao_penal"], "II"),
    ("DIREITO CIVIL", "direito_civil", ["direito_civil"], "III"),
    ("DIREITO PROCESSUAL CIVIL", "direito_processual_civil", ["direito_processual_civil"], "III"),
    ("DIREITO DO CONSUMIDOR", "direito_do_consumidor", ["direito_do_consumidor"], "III"),
    ("DIREITOS HUMANOS", "direitos_humanos", ["direitos_humanos"], "IV"),
    ("DIREITOS DIFUSOS E COLETIVOS", "direitos_difusos_coletivos", ["direitos_difusos_e_coletivos"], "IV"),
    ("DIREITO DA CRIANÇA E DO ADOLESCENTE", "direito_crianca_adolescente", ["direito_da_crianca_e_adolescente"], "IV"),
]
# 3. cabeçalhos no texto corrido
cab = []
for nome, rid, canon, grupo in DISCIPLINAS:
    m = re.search(re.escape(nome) + r"\s*:\s*", texto)
    if not m: raise SystemExit("cabeçalho ausente: " + nome)
    cab.append((m.start(), m.end(), nome, rid, canon, grupo))
cab.sort()
fim_total = len(texto)
ITEM = re.compile(r"(?:(?<=[.;:?!)] )|(?<=^))(\d{1,2}) (?=[A-ZÀ-ÚÁÉÍÓÚÂÊÔÃÕÇ(\"“])")
LEIS = [
    (re.compile(r"Lei\s+Complementar\s+(?:Federal\s+|Estadual\s+)?n[ºo°]?\s*([\d.]+)\s*(?:/(\d{2,4})|, de [^,.;]*?\bde (\d{4}))"), lambda m: f"Lei Complementar nº {m.group(1)}/{ano(m.group(2) or m.group(3))}"),
    (re.compile(r"Lei\s+(?:Federal\s+)?n[ºo°]?\s*([\d.]+)\s*(?:/(\d{2,4})|, de [^,.;]*?\bde (\d{4}))"), lambda m: f"Lei nº {fmt(m.group(1))}/{ano(m.group(2) or m.group(3))}"),
    (re.compile(r"Decreto(?:-Lei)?\s+n[ºo°]?\s*([\d.]+)\s*(?:/(\d{2,4})|, de [^,.;]*?\bde (\d{4}))"), lambda m: f"Decreto nº {fmt(m.group(1))}/{ano(m.group(2) or m.group(3))}"),
    (re.compile(r"\b(Código (?:Civil|Penal|de Processo Civil|de Processo Penal|de Defesa do Consumidor|Tributário Nacional|Eleitoral|de Trânsito Brasileiro))"), lambda m: m.group(1)),
    (re.compile(r"\b(Estatuto d[aoe]s? [A-ZÀ-Ú][\wÀ-ú]+(?: (?:e|da|do|de|das|dos|com)(?: (?:do|da|de))? [A-Za-zÀ-ú][\wÀ-ú]+)*)"), lambda m: m.group(1).rstrip(".")),
    (re.compile(r"\b(Constituição (?:Federal|Estadual|da República))"), lambda m: m.group(1)),
    (re.compile(r"\b(Convenção [A-ZÀ-Ú][^.;:()]{3,90}?)(?=[.;:(])"), lambda m: m.group(1).strip()),
    (re.compile(r"\b(Súmula(?: Vinculante)? n[ºo°]?\s*\d+)"), lambda m: m.group(1)),
]
def fmt(n):
    n = n.replace(".", "")
    return n if len(n) <= 3 else f"{int(n):,}".replace(",", ".")
def ano(a):
    a = a.strip(". ")
    return a if len(a) == 4 else ("19" + a if int(a) > 30 else "20" + a)
def leis_de(t):
    out = []
    for rx, f in LEIS:
        for m in rx.finditer(t):
            v = f(m)
            if v not in out: out.append(v)
    return out
def titulo_de(t):
    t = re.sub(r"^\d+\s+", "", t)
    t = re.split(r"(?<=[a-zçãõéíóúâêôA-Z)])[.:]\s", t)[0].strip().rstrip(":;,. -")
    return (t[:140].rsplit(" ", 1)[0] + "…") if len(t) > 140 else t + "."
# palavras que a extração do PDF partiu e o vocabulário não resolve (conferidas no edital)
PARTIDAS = [("C onvenção", "Convenção"), ("D ireito", "Direito"), ("De fensoria", "Defensoria"), ("Di reitos", "Direitos"), ("Jus tiça", "Justiça"), ("Si stema", "Sistema"), ("con stitucionais", "constitucionais"), ("po líticas", "políticas"), ("re forma", "reforma"), ("so cial", "social"), ("Ór gãos", "Órgãos"), ("origens, origens,", "origens,")]
disciplinas = []
for k, (ini, fim_cab, nome, rid, canon, grupo) in enumerate(cab):
    fim = cab[k + 1][0] if k + 1 < len(cab) else fim_total
    corpo = texto[fim_cab:fim]
    corpo = re.sub(r"\s*BLOCO [IV]+\s*$", "", corpo).strip()
    # itens numerados em sequência
    cortes = []; esperado = 1
    for m in ITEM.finditer(corpo):
        if int(m.group(1)) == esperado:
            cortes.append(m.start()); esperado += 1
    if not cortes or cortes[0] != 0:
        raise SystemExit(f"{nome}: item 1 não começa o corpo ({corpo[:60]!r})")
    cortes.append(len(corpo))
    topicos = []
    for n in range(len(cortes) - 1):
        t = corpo[cortes[n]:cortes[n + 1]].strip()
        t = re.sub(r"\s+", " ", t).replace(" -", "-").replace("- ", "-").replace(" ,", ",").replace(" .", ".")
        t = re.sub(r"\((\s*)", "(", t).replace(" )", ")")
        t = colar(t)
        t = t.replace("Lei Federal n 18.072/1990", "Lei Federal nº 8.072/1990").replace("10.826/200 3", "10.826/2003")
        t = re.sub(r"/(\d{3}) (\d)\b", r"/\1\2", t)
        for de, para in PARTIDAS: t = t.replace(de, para)
        if not t.endswith("."): t += "."
        t = re.sub(r"^(\d+) ", r"\1 ", t)
        pg = pagina_em(fim_cab + cortes[n])
        topicos.append({"id": f"d{k+1:03d}_t{n+1:03d}", "titulo": titulo_de(t), "texto": t,
                        "pagina": f"Edital nº 1 – DPE/RN – Defensor (1º/12/2026), item 17.2, p. {pg}", "leis": leis_de(t), "juris": []})
    disciplinas.append({"id": rid, "nome": nome, "canonicais": canon,
                        "observacao": f"Grupo {grupo} da prova objetiva (25 questões no grupo; Bloco {grupo} do item 17.2).", "topicos": topicos})
programa = {
    "id": "rn-2026",
    "fonte": "Edital nº 1 – DPE/RN – Defensor, de 1º de dezembro de 2026 (Cebraspe), item 17.2 · III Concurso de Defensor Público Substituto do RN",
    "fonteUrl": "http://www.cebraspe.org.br/concursos/dpe_rn_26_defensor",
    "cargo": "defensor", "relatorio": True, "plano": "plano-dpern-2027.html",
    "lacunas": ["Texto extraído do PDF do edital; a extração separa algumas palavras no meio (ex.: \"Co nstitucionais\"), coladas de volta quando a palavra inteira existe no catálogo. Em caso de dúvida, confira a página indicada do edital."],
    "disciplinas": disciplinas,
}
json.dump(programa, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
tot = 0
for d in disciplinas:
    tot += len(d["topicos"]); print(f'{d["id"]}: {len(d["topicos"])} itens · leis: {sum(len(t["leis"]) for t in d["topicos"])}')
print("total", tot)
