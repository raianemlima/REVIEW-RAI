"""Extrai o item 18.2 (objetos de avaliação) do Edital nº 1 – DPU, de 30/12/2026 (Cebraspe), para o catálogo do Cronograma.

    pdftotext -layout edital.pdf edital.txt
    python3 ferramentas/conteudo/dpu/extrair_edital_dpu2026.py edital.txt ferramentas/conteudo/dados/dpu/dpu-2026.json

Um assunto por item de primeiro nível. Os itens que não cabem num bloco de estudo são divididos pelos subitens (DIVISOES),
sem mudar o texto do edital. A prioridade A/B/C vem de prioridades.json (hipótese editorial, não é dado da banca).
"equiv" liga o assunto ao de outro edital do catálogo quando os títulos tratam do mesmo tema na mesma matéria: é o que permite
abrir o resumo que já existe no app e avisar o que já foi estudado para outra prova.
"""
import json, os, re, sys, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(AQUI, "..", "..", "..")
ENT, SAIDA = sys.argv[1], sys.argv[2]
bruto = open(ENT, encoding="utf-8").read()
ini = bruto.index("18.2.2 Em todos"); fim = bruto.index("TARCIJANY", ini)
pagina0 = bruto.count("\f", 0, ini) + 1
DISCIPLINAS = [  # nome no edital, id, disciplinas canônicas, grupo, fração estimada da prova (itens de 50 no grupo)
    ("DIREITO CIVIL", "direito_civil", ["direito_civil"], "I", 10),
    ("DIREITO PROCESSUAL CIVIL", "direito_processual_civil", ["direito_processual_civil"], "I", 12),
    ("DIREITO DO CONSUMIDOR", "direito_do_consumidor", ["direito_do_consumidor"], "I", 7),
    ("DIREITO DO TRABALHO", "direito_do_trabalho", ["direito_do_trabalho"], "I", 7),
    ("DIREITO PROCESSUAL DO TRABALHO", "direito_processual_do_trabalho", ["direito_processual_do_trabalho"], "I", 6),
    ("TUTELA PROCESSUAL COLETIVA", "tutela_processual_coletiva", ["tutela_coletiva", "direitos_difusos_e_coletivos"], "I", 8),
    ("DIREITO PENAL", "direito_penal", ["direito_penal", "legislacao_penal_extravagante"], "II", 17),
    ("CRIMINOLOGIA", "criminologia", ["criminologia"], "II", 5),
    ("DIREITO PROCESSUAL PENAL", "direito_processual_penal", ["direito_processual_penal", "execucao_penal"], "II", 15),
    ("DIREITO PENAL MILITAR", "direito_penal_militar", ["direito_penal_militar"], "II", 4),
    ("DIREITO PROCESSUAL PENAL MILITAR", "direito_processual_penal_militar", ["direito_processual_penal_militar"], "II", 4),
    ("DIREITO ELEITORAL", "direito_eleitoral", ["direito_eleitoral"], "II", 5),
    ("DIREITO CONSTITUCIONAL", "direito_constitucional", ["direito_constitucional"], "III", 12),
    ("DIREITO ADMINISTRATIVO", "direito_administrativo", ["direito_administrativo"], "III", 10),
    ("DIREITO AMBIENTAL", "direito_ambiental", ["direito_ambiental_urbanistico"], "III", 4),
    ("DIREITO TRIBUTÁRIO", "direito_tributario", ["direito_tributario"], "III", 5),
    ("DIREITO PREVIDENCIÁRIO E DA ASSISTÊNCIA SOCIAL", "direito_previdenciario_assistencia", ["direito_previdenciario"], "III", 13),
    ("PRINCÍPIOS INSTITUCIONAIS DA DEFENSORIA PÚBLICA", "principios_institucionais", ["direito_institucional_defensoria_publica"], "III", 6),
    ("DIREITOS HUMANOS", "direitos_humanos", ["direitos_humanos"], "IV", 13),
    ("DIREITO DAS RELAÇÕES ÉTNICO-RACIAIS E ANTIDISCRIMINATÓRIO", "relacoes_etnico_raciais", ["direito_antidiscriminatorio", "direito_filosofia_formacao_humanistica"], "IV", 6),
    ("DIREITO DAS POPULAÇÕES VULNERÁVEIS", "populacoes_vulneraveis", ["direito_populacoes_vulneraveis", "direito_da_crianca_e_adolescente", "direito_do_idoso", "direito_pessoas_idosas_deficiencia"], "IV", 11),
    ("DIREITO INTERNACIONAL", "direito_internacional", ["direito_internacional"], "IV", 9),
    ("FILOSOFIA DO DIREITO", "filosofia_do_direito", ["filosofia_sociologia_juridica"], "IV", 4),
    ("FUNDAMENTOS DE SOCIOLOGIA JURÍDICA", "sociologia_juridica", ["direito_sociologia_estado"], "IV", 3),
    ("FUNDAMENTOS DE CIÊNCIA POLÍTICA", "ciencia_politica", ["ciencia_politica"], "IV", 4),
]
DIVISOES = {  # (disciplina, item): [(letra, primeiro subitem da parte, título da parte), ...]
    ("direito_processual_civil", 6): [("a", "6.1", "Sujeitos do processo: partes, procuradores, despesas, honorários e gratuidade"), ("b", "6.5", "Sujeitos do processo: litisconsórcio, intervenção de terceiros, Ministério Público e auxiliares")],
    ("direito_do_consumidor", 19): [("a", "19.1", "Apostas de quota fixa: proibição pela MP nº 1.394/2026, direitos do apostador e publicidade"), ("b", "19.6", "Apostas de quota fixa: ludopatia, responsabilidade civil, dívidas de jogo e defesa")],
    ("direito_constitucional", 7): [("a", "7.1", "Direitos fundamentais: teoria geral, direitos individuais, igualdade e proteção de dados"), ("b", "7.5", "Direitos sociais em espécie, reserva do possível e renda básica"), ("c", "7.6", "Nacionalidade e direitos políticos")],
    ("direito_constitucional", 10): [("a", "10.1", "Separação de poderes, Poder Legislativo e Poder Executivo"), ("b", "10.4", "Poder Judiciário e competência da Justiça Federal (art. 109)"), ("c", "10.6", "Repercussão geral, relevância, súmula vinculante, reclamação e precatórios")],
    ("direito_constitucional", 12): [("a", "12.1", "Controle de constitucionalidade: sistemas e controle difuso"), ("b", "12.3", "Controle concentrado, modulação e estado de coisas inconstitucional")],
    ("direito_constitucional", 16): [("a", "16.1", "Ordem social: seguridade, saúde e educação"), ("b", "16.4", "Ordem social: família, pessoa com deficiência, povos indígenas e quilombolas")],
    ("direito_administrativo", 10): [("a", "10.1", "Agentes públicos: cargos, contratação temporária, concurso e reserva de vagas"), ("b", "10.3", "Servidores federais: Lei nº 8.112/1990, acumulação, greve e responsabilidade"), ("c", "10.7", "Militares das Forças Armadas: estatuto, serviço militar, reforma e licenciamento")],
    ("direito_previdenciario_assistencia", 2): [("a", "2.1", "RGPS: segurados, dependentes, filiação e período de graça"), ("b", "2.2", "RGPS: carência, salário de benefício e renda mensal"), ("c", "2.4", "RGPS: aposentadorias programada, rural, híbrida, especial e da pessoa com deficiência"), ("d", "2.4.5", "RGPS: benefícios por incapacidade, acidente do trabalho e auxílio-acidente"), ("e", "2.4.7", "RGPS: pensão por morte, auxílio-reclusão, salário-maternidade e demais benefícios"), ("f", "2.5", "RGPS: serviços, acumulação, tempo de contribuição, revisão, decadência e seguro-desemprego")],
    ("direito_previdenciario_assistencia", 5): [("a", "5.1", "Assistência social: LOAS e Sistema Único de Assistência Social"), ("b", "5.3", "Benefício de prestação continuada e auxílio-inclusão"), ("c", "5.5", "Cadastro Único, Bolsa Família, benefícios eventuais e renda básica"), ("d", "5.10", "Assistência social: cumulação, migrantes, população em situação de rua, cuidados e alimentação")],
    ("direito_previdenciario_assistencia", 7): [("a", "7.1", "Competência previdenciária e Juizados Especiais Federais"), ("b", "7.3", "Turma Nacional de Uniformização: pedido, admissibilidade, súmulas e temas"), ("c", "7.4", "Ações previdenciárias: requerimento prévio, prova, tutela provisória e execução contra o INSS")],
    ("principios_institucionais", 1): [("a", "1.1", "Acesso à justiça: evolução, modelos de assistência jurídica e ondas renovatórias"), ("b", "1.4", "Assistência jurídica integral, gratuidade e critérios de necessidade da DPU")],
    ("principios_institucionais", 6): [("a", "6.1", "Atuação da Defensoria: solução extrajudicial, tutela coletiva e custos vulnerabilis"), ("b", "6.4", "Atuação da Defensoria: curadoria especial, pessoas jurídicas, sistemas internacionais, DNDH e honorários")],
    ("direitos_humanos", 3): [("a", "3.1", "Sistema global de direitos humanos"), ("b", "3.2", "Sistema interamericano: tratados, Corte IDH e controle de convencionalidade"), ("c", "3.2.5", "Comissão Interamericana, Defensor Público Interamericano e a DPU no sistema"), ("d", "3.3", "Sistema brasileiro de direitos humanos, tratados na Constituição, IDC e MERCOSUL"), ("e", "3.5", "Obrigações estatais, responsabilidade internacional, reparação e direitos das vítimas")],
    ("direitos_humanos", 12): [("a", "12.1", "Direitos humanos e tecnologias: IA, privacidade, discriminação algorítmica e reconhecimento facial"), ("b", "12.5", "Direitos humanos e tecnologias: exclusão digital, desinformação, trabalho e atuação da Defensoria")],
    ("populacoes_vulneraveis", 2): [("a", "2.1", "Criança e adolescente: proteção integral, convivência familiar e adoção"), ("b", "2.4", "Criança e adolescente: ato infracional, SINASE, violência, primeira infância e ECA Digital")],
    ("direito_internacional", 2): [("a", "2.1", "Migração: Lei nº 13.445/2017, vistos, autorização de residência e retirada compulsória"), ("b", "2.4", "Refúgio, apatridia, asilo, deslocados internos e não devolução")],
}
PRI = json.load(open(os.path.join(AQUI, "prioridades.json"), encoding="utf-8"))

# texto corrido com a página do PDF de cada caractere
texto, marcas = "", []
for n, folha in enumerate(bruto[ini:fim].split("\f")):
    marcas.append((len(texto), pagina0 + n))
    for l in folha.split("\n"):
        l = l.strip()
        if l: texto += re.sub(r"\s+", " ", l) + " "
def pagina_em(i): return [p for a, p in marcas if a <= i][-1]

def fmt(n):
    n = n.replace(".", ""); return n if len(n) <= 3 else f"{int(n):,}".replace(",", ".")
LEIS = [
    (r"Leis?\s+Complementar(?:es)?\s+nº\s*([\d.]+)/(\d{4})", "Lei Complementar nº {}/{}"), (r"Emenda Constitucional\s+nº\s*([\d.]+)/(\d{4})", "Emenda Constitucional nº {}/{}"),
    (r"Medida Provisória\s+nº\s*([\d.]+)/(\d{4})", "Medida Provisória nº {}/{}"), (r"Decreto-Lei\s+nº\s*([\d.]+)/(\d{4})", "Decreto-Lei nº {}/{}"), (r"Decreto\s+nº\s*([\d.]+)/(\d{4})", "Decreto nº {}/{}"),
    (r"(?:Resolução (CNJ|CNDH|CJF|CONANDA|CSDPU)) nº\s*([\d.]+)/(\d{4})", "Resolução {} nº {}/{}"),
    (r"(?:Lei|Leis|e|,)\s+nº\s*([\d.]+)/(\d{4})", "Lei nº {}/{}"),
]
NOMES = re.compile(r"\b(Código (?:Civil|Penal Militar|Penal|de Processo Civil|de Processo Penal Militar|de Processo Penal|de Defesa do Consumidor|Tributário Nacional|Eleitoral)|Constituição Federal|Súmula(?: Vinculante)? nº \d+)")
def leis_de(t):
    achados = []
    for rx, f in LEIS:
        for m in re.finditer(rx, t):
            g = [x if re.fullmatch(r"[A-Z]+|\d{4}", x) else fmt(x) for x in m.groups()]
            v = f.format(*g); num = g[-2] + "/" + g[-1]
            if not any(num in a for _, a in achados): achados.append((m.start(), v))
    achados += [(m.start(), m.group(1)) for m in NOMES.finditer(t)]
    return list(dict.fromkeys(v for _, v in sorted(achados)))
def titulo_de(t):
    t = re.sub(r"^\d+\.?\s+", "", t)
    t = re.split(r"(?<!nº)\s\d{1,2}\.\d", t)[0]
    frase = re.split(r"(?<=[a-zçãõéíóúâêôA-Z)])(?<!\bart)(?<!\barts)\.\s", t + " ")[0].strip().rstrip(":;,. -")
    # "Superendividamento: prevenção" fica inteiro; enumerações longas ficam só com o que vem antes dos dois-pontos
    t = frase if ":" in frase and len(frase) <= 90 else re.split(r"(?<=[a-zçãõéíóúâêôA-Z)])[:;]\s", frase)[0].strip()
    return (t[:140].rsplit(" ", 1)[0] + "…") if len(t) > 140 else t + "."

cab, pos = [], 0
for nome, *resto in DISCIPLINAS:
    m = re.compile(re.escape(nome) + r"\s*:\s*(?=1)").search(texto, pos)
    if not m: raise SystemExit("cabeçalho ausente: " + nome)
    cab.append((m.start(), m.end(), nome, *resto)); pos = m.end()
ITEM = re.compile(r"(?:^|(?<=[.;:?!)a-z0-9] ))(\d{1,2})\.? (?=[A-ZÀ-Ú“\"(])")
disciplinas = []
for k, (_, a, nome, rid, canon, grupo, parte) in enumerate(cab):
    corpo = texto[a:cab[k + 1][0] if k + 1 < len(cab) else len(texto)]
    corpo = re.sub(r"\s*GRUPO [IV]+\s*$", "", corpo).rstrip()
    cortes, esperado = [], 1
    for m in ITEM.finditer(corpo):
        if int(m.group(1)) == esperado: cortes.append(m.start()); esperado += 1
    if not cortes or cortes[0]: raise SystemExit(nome + ": o item 1 não abre o corpo")
    cortes.append(len(corpo))
    pri = {x: f for f in "AB" for x in PRI[rid][f].split()}
    partes = []
    for n in range(len(cortes) - 1):
        i, f = cortes[n], cortes[n + 1]; t = corpo[i:f]; div = DIVISOES.get((rid, n + 1))
        if not div: partes.append((str(n + 1), i, t, titulo_de(t))); continue
        ps = []
        for letra, sub, _ in div:
            m = re.search(r"(?<= )" + re.escape(sub) + r"\.? ", t)
            if not m: raise SystemExit(f"{nome}: subitem {sub} ausente")
            ps.append(m.start())
        for j, (letra, sub, tit) in enumerate(div):
            abre = 0 if j == 0 else ps[j]; fecha = ps[j + 1] if j + 1 < len(ps) else len(t)
            partes.append((f"{n + 1}{letra}", i + abre, t[abre:fecha], tit + "."))
    faltam = set(pri) - {p[0] for p in partes}
    if faltam: raise SystemExit(f"{rid}: prioridade para item inexistente {sorted(faltam)}")
    topicos = []
    for n, (item, desloc, t, tit) in enumerate(partes):
        t = re.sub(r"\s+([.,;:)])", r"\1", t.strip()); t += "" if t.endswith(".") else "."
        topicos.append({"id": f"d{k+1:03d}_t{n+1:03d}", "titulo": tit, "texto": t, "pagina": f"Edital nº 1 – DPU (30/12/2026), item 18.2, p. {pagina_em(a + desloc)}",
                        "leis": leis_de(t), "juris": [], "item": item, "prioridade": pri.get(item, "C")})
    disciplinas.append({"id": rid, "nome": nome, "canonicais": canon, "observacao": f"Grupo {grupo} da prova objetiva (50 itens no grupo).", "parte": parte, "topicos": topicos})

# ---- equivalentes em outros editais do catálogo: mesma matéria canônica e mesmo tema no título ----
def norm(s): return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")
VAZIAS = set("a ao aos as com da das de do dos e em entre geral gerais na nas no nos o os ou para pela pelas pelo pelos por sobre direito direitos lei leis nº n teoria conceito conceitos nocoes disposicoes especie processo especies principios outros outras".split())
def raizes(s): return {w[:6] for w in re.findall(r"[a-z]{3,}", norm(s)) if w not in VAZIAS}
def tema(t): return re.split(r"[.:;(]\s?", re.sub(r"^\s*(ponto [ivx]+\s*·?\s*)?[\d.]*\s*[—-]?\s*", "", t, flags=re.I))[0]
s = open(os.path.join(REPO, "arquivos", "cronograma-conteudo.js"), encoding="utf-8").read()
catalogo = json.loads(s[s.index("{"):s.rindex("}") + 1])
manual = json.load(open(os.path.join(AQUI, "equivalentes.json"), encoding="utf-8")) if os.path.exists(os.path.join(AQUI, "equivalentes.json")) else {}
ordem = sorted((e for e in catalogo if e not in ("dpu-2026",) and catalogo[e].get("cargo") == "defensor"), key=lambda e: (e != "rn-2026", -int(re.search(r"\d{4}", e).group()), e))
for d in disciplinas:
    for t in d["topicos"]:
        alvo = raizes(tema(t["titulo"])) if t["item"].isdigit() else raizes(t["titulo"]); eq = []
        for e in ordem:
            melhor = None
            for d2 in catalogo[e]["disciplinas"]:
                if not set(d2.get("canonicais", [])) & set(d["canonicais"]): continue
                for t2 in d2["topicos"]:
                    b = raizes(tema(t2["titulo"])); comum = alvo & b
                    if not comum: continue
                    j = len(comum) / len(alvo | b)
                    if j >= 0.75 and (melhor is None or j > melhor[0]): melhor = (j, f'{e}:{d2["id"]}:{t2["id"]}')
            if melhor: eq.append(melhor[1])
        chave = f'{d["id"]}:{t["item"]}'
        eq = manual.get(chave, []) + [x for x in eq if x not in manual.get(chave, [])]
        if eq: t["equiv"] = eq[:6]
# ---- seção dos e-books "Pontos de prova" que trata do assunto: as mesmas regras revisadas de ligar_pontos_de_prova.py.
# O app acha a seção pelo título, quando o e-book está aberto no aparelho: [id do e-book, início do título normalizado]. ----
sys.path.insert(0, os.path.join(AQUI, ".."))
from ligar_pontos_de_prova import REGRAS, SEM_RESUMO, cabeca, titulo_limpo
SECOES = json.load(open(os.path.join(AQUI, "secoes.json"), encoding="utf-8"))
for d in disciplinas:
    for t in d["topicos"]:
        chave = f'{d["id"]}:{t["item"]}'
        if chave in SECOES:
            if SECOES[chave]: t["resumo"] = SECOES[chave]
            continue
        tit = titulo_limpo(t["titulo"])
        if SEM_RESUMO.search(tit): continue
        for alvo in (cabeca(t["titulo"]), tit):
            r = next((r for r in REGRAS if set(d["canonicais"]) & r[0] and alvo and r[3].search(alvo)), None)
            if r: t["resumo"] = [r[1], r[2]]; break
programa = {
    "id": "dpu-2026", "fonte": "Edital nº 1 – DPU, de 30 de dezembro de 2026 (Cebraspe), item 18.2 · VII Concurso de Defensor Público Federal",
    "fonteUrl": "http://www.cebraspe.org.br/concursos/dpu_26_defensor", "cargo": "defensor", "relatorio": False, "plano": "plano-dpu-2027.html",
    "lacunas": [
        "Os itens muito extensos do edital (por exemplo, o Regime Geral de Previdência) foram divididos em blocos pelos subitens; o texto é o do edital. Em caso de dúvida, confira a página indicada.",
        "A prioridade A, B ou C é hipótese editorial, feita pela atribuição federal da DPU e pela recorrência dos temas em provas de Defensoria. A banca não divulga peso por assunto.",
        "O edital cobra a jurisprudência do STF, dos tribunais superiores e da TNU, os enunciados das Câmaras de Coordenação e Revisão da DPU e as resoluções do CSDPU (item 18.2.2). O app ainda não traz os enunciados da DPU nem as súmulas da TNU.",
    ], "disciplinas": disciplinas}
json.dump(programa, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
tot = {"A": 0, "B": 0, "C": 0}
for d in disciplinas:
    c = {p: sum(t["prioridade"] == p for t in d["topicos"]) for p in "ABC"}
    for p in c: tot[p] += c[p]
    print(f'{d["id"]}: {len(d["topicos"])} {c} equiv {sum("equiv" in t for t in d["topicos"])}')
print(tot, sum(tot.values()))
