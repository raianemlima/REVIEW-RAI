"""Monta os seis e-books do Grupo IV da DPU (Aprofundamento) a partir dos textos em Markdown.

Uso: python3 -I montar_ebooks_grupo_iv.py <pasta dos .md> <pasta de saída>

Os .md ficam FORA do repositório (público). Cada assunto começa com "@@ <id do assunto> | <título do capítulo>" e vira
um capítulo. O script liga cada assunto do edital ao capítulo (campo editais) e recusa assunto faltando, sobrando,
sem título "##" ou com sintaxe que o leitor do app não mostra. Depois: node ferramentas/ajustes/selar_conteudo.mjs.
"""
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
DATA = "2027-01-02"
LIVROS = {
    "1-internacional": ("dpu-direito-internacional", "Direito Internacional", "direito_internacional", "dh"),
    "2-filosofia": ("dpu-filosofia-do-direito", "Filosofia do Direito", "filosofia_do_direito", "dc"),
    "3-sociologia": ("dpu-sociologia-juridica", "Sociologia Jurídica", "sociologia_juridica", "dc"),
    "4-politica": ("dpu-ciencia-politica", "Ciência Política", "ciencia_politica", "dc"),
    "5-etnico": ("dpu-relacoes-etnico-raciais", "Relações Étnico-Raciais e Direito Antidiscriminatório", "relacoes_etnico_raciais", "dh"),
    "6-vulneraveis": ("dpu-populacoes-vulneraveis", "Direito das Populações Vulneráveis", "populacoes_vulneraveis", "dh"),
}


def montar(origem, saida):
    edital = json.loads((RAIZ / "ferramentas/conteudo/dados/dpu/dpu-2026.json").read_text("utf-8"))
    disciplinas = {d["id"]: d for d in edital["disciplinas"]}
    saida.mkdir(parents=True, exist_ok=True)
    total = 0
    for arquivo, (ident, titulo, disciplina, disc) in LIVROS.items():
        texto = (origem / f"{arquivo}.md").read_text("utf-8")
        topicos = {t["id"]: t for t in disciplinas[disciplina]["topicos"]}
        caps, mapa = [], {}
        for parte in re.split(r"^@@ ", texto, flags=re.M)[1:]:
            cabeca, md = parte.split("\n", 1)
            tid, t = (x.strip() for x in cabeca.split("|", 1))
            md = md.strip() + "\n"
            if tid not in topicos or tid in mapa:
                sys.exit(f"{arquivo}: assunto inesperado ou repetido: {tid}")
            if not md.startswith("## "):
                sys.exit(f"{tid}: o capítulo precisa começar com título ##")
            if re.search(r"^# |\]\(http|<(?!br>)[a-z/]", md, re.M):
                sys.exit(f"{tid}: sintaxe que o leitor não mostra")
            if md.count("**") % 2:
                sys.exit(f"{tid}: negrito sem fechar")
            p = topicos[tid].get("prioridade", "")
            i = md.index("\n") + 1
            md = md[:i] + f"\n*No edital: DPU, item {re.sub('[ab]$', '', topicos[tid]['item'])} · prioridade {p}*\n\n" + md[i:]
            mapa[tid] = [len(caps), 0, 1]
            caps.append({"id": f"c{len(caps) + 1}", "t": t, "md": md})
        if set(mapa) != set(topicos):
            sys.exit(f"{arquivo}: faltam {sorted(set(topicos) - set(mapa))}")
        livro = {"id": ident, "titulo": titulo, "subtitulo": f"{len(caps)} assuntos do edital da DPU, com itens de certo ou errado",
                 "disc": disc, "grupo": "DPU · Grupo IV", "atualizado": DATA, "caps": caps, "editais": {"dpu-2026": mapa}}
        (saida / f"{ident}.json").write_text(json.dumps(livro, ensure_ascii=False), "utf-8")
        total += len(caps)
        print(f"{ident}: {len(caps)} capítulos, {sum(len(c['md']) for c in caps)} caracteres")
    print(f"{total} assuntos")


if __name__ == "__main__":
    montar(Path(sys.argv[1]), Path(sys.argv[2]))
