// Insere no Cronograma o programa do III Concurso da DPE/RN e o quadro da prova objetiva.
// Uso: node ferramentas/conteudo/dpern/inserir_dpern.mjs <repo> <rn-2026.json>
//   O JSON sai de extrair_edital_rn2026.py (Edital nº 1 – DPE/RN – Defensor, Cebraspe, 1º/12/2026).
//   Rodar de novo troca o que já estiver no catálogo. O id antigo do regulamento (rn-2025) é removido: o edital o substitui.
import { readFileSync, writeFileSync } from "node:fs";

const [repo, origem] = process.argv.slice(2);
if (!repo || !origem) { console.error("Uso: node inserir_dpern.mjs <repo> <rn-2026.json>"); process.exit(1); }
const programa = JSON.parse(readFileSync(origem, "utf8"));

function regravar(arquivo, transformar, indent) {
  const caminho = `${repo}/${arquivo}`;
  const s = readFileSync(caminho, "utf8");
  const i = s.indexOf("{"), f = s.lastIndexOf("}");
  const obj = JSON.parse(s.slice(i, f + 1));
  transformar(obj);
  writeFileSync(caminho, s.slice(0, i) + JSON.stringify(obj, null, indent) + s.slice(f + 1));
}

const SUBSTITUI = ["rn-2025"];
const { id, fonte, fonteUrl, cargo, relatorio, plano, lacunas, disciplinas } = programa;
regravar("arquivos/cronograma-conteudo.js", obj => {
  for (const velho of SUBSTITUI) delete obj[velho];
  obj[id] = { id, fonte, fonteUrl, cargo, relatorio, plano, lacunas, disciplinas };
});

// Quadro do subitem 7.1 do edital: prova objetiva com 4 grupos de 25 questões, sem divisão por disciplina dentro do grupo.
const GRUPOS = [
  ["I", "Grupo I: Direito Constitucional, Direito Administrativo e Princípios Institucionais da Defensoria Pública"],
  ["II", "Grupo II: Direito Penal, Direito Processual Penal e Execução Penal"],
  ["III", "Grupo III: Direito Civil, Direito Processual Civil e Direito do Consumidor"],
  ["IV", "Grupo IV: Direitos Humanos, Direitos Difusos e Coletivos e Direito da Criança e do Adolescente"],
];
const grupos = GRUPOS.map(([g, label]) => ({
  label, valor: 25,
  subjects: [...new Set(disciplinas.filter(d => d.observacao.startsWith(`Grupo ${g} `)).flatMap(d => d.canonicais))],
  evidencia: `Edital nº 1 – DPE/RN – Defensor (1º/12/2026), subitem 7.1: Grupo ${g}, 25 questões da prova escrita objetiva (P1).`,
}));
if (grupos.some(g => !g.subjects.length)) throw new Error("grupo sem disciplina: confira o campo observacao");
regravar("arquivos/cronograma-pesos.js", obj => {
  for (const velho of SUBSTITUI) delete obj[velho];
  obj[id] = {
    fonte, tipo: "grupos", grupos,
    nota: "Prova objetiva do Edital nº 1 – DPE/RN (Cebraspe): 100 questões de múltipla escolha com cinco opções (A a E), 0,10 ponto cada, em 4 grupos de 25, sem divisão por disciplina dentro do grupo (subitens 7.1, 8.4 e 8.13.2). Reservar 25% do tempo a cada grupo e repartir entre as disciplinas listadas é hipótese de tempo, não peso oficial individual. Eliminado quem fizer menos de 6,00 (60 acertos); seguem à discursiva os 400 primeiros da ampla concorrência e os cotistas com a nota mínima (8.13.4 e 8.13.5). Na nota final, a objetiva pesa 2/9, as discursivas 4/9, a oral 2/9 e os títulos 1/9 (item 14.1).",
  };
}, 2);

console.log("ok", id, disciplinas.length, "rubricas", disciplinas.reduce((n, d) => n + d.topicos.length, 0), "tópicos");
