// Insere no Cronograma o programa do VII Concurso da DPU e o quadro da prova objetiva.
// Uso: node ferramentas/conteudo/dpu/inserir_dpu.mjs <repo> <dpu-2026.json>   (JSON de extrair_edital_dpu2026.py)
//   Rodar de novo troca só o que é da DPU; os outros editais não mudam.
import { readFileSync, writeFileSync } from "node:fs";

const [repo, origem] = process.argv.slice(2);
if (!repo || !origem) { console.error("Uso: node inserir_dpu.mjs <repo> <dpu-2026.json>"); process.exit(1); }
const { disciplinas: brutas, ...programa } = JSON.parse(readFileSync(origem, "utf8"));
const { id, fonte } = programa;

function regravar(arquivo, transformar, indent) {
  const caminho = `${repo}/${arquivo}`, s = readFileSync(caminho, "utf8"), i = s.indexOf("{"), f = s.lastIndexOf("}");
  const obj = JSON.parse(s.slice(i, f + 1));
  transformar(obj);
  writeFileSync(caminho, s.slice(0, i) + JSON.stringify(obj, null, indent) + s.slice(f + 1));
}
const disciplinas = brutas.map(({ parte, ...d }) => ({ ...d, topicos: d.topicos.map(({ item, ...t }) => t) }));
regravar("arquivos/cronograma-conteudo.js", obj => { obj[id] = { ...programa, disciplinas }; });

const doGrupo = g => brutas.filter(d => d.observacao.startsWith(`Grupo ${g} `));
const grupos = [["I", "Direito Civil, Processual Civil, Consumidor, Trabalho, Processual do Trabalho e Tutela Coletiva"],
  ["II", "Direito Penal, Criminologia, Processual Penal, Penal Militar, Processual Penal Militar e Eleitoral"],
  ["III", "Constitucional, Administrativo, Ambiental, Tributário, Previdenciário e Assistência Social e Princípios Institucionais"],
  ["IV", "Direitos Humanos, Étnico-Raciais, Populações Vulneráveis, Internacional, Filosofia, Sociologia e Ciência Política"]].map(([g, nomes]) => {
  const ds = doGrupo(g), soma = ds.reduce((n, d) => n + d.parte, 0);
  if (soma !== 50) throw new Error(`Grupo ${g}: as partes somam ${soma}, não 50`);
  return { label: `Grupo ${g}: ${nomes}`, valor: 50, subjects: [...new Set(ds.flatMap(d => d.canonicais))], partes: Object.fromEntries(ds.map(d => [d.id, d.parte])),
    evidencia: `Edital nº 1 – DPU (30/12/2026), subitem 8.1: Grupo ${g}, 50 itens da prova objetiva. A divisão entre as matérias do grupo é estimativa.` };
});
regravar("arquivos/cronograma-pesos.js", obj => {
  obj[id] = { fonte, tipo: "grupos", grupos,
    nota: "Prova objetiva do Edital nº 1 – DPU (Cebraspe): 200 itens para julgar certo ou errado, em 4 grupos de 50. Acerto vale +0,50, erro vale −0,50 e item em branco vale zero (subitem 9.13.2). É eliminado quem fizer menos de 50,00 pontos no total ou zero ou menos em qualquer grupo (subitem 9.13.4). O edital não divide os itens por matéria dentro do grupo: a repartição usada aqui é hipótese editorial, pela atribuição federal da DPU e pela extensão do programa." };
}, 2);
console.log("ok", id, disciplinas.length, "matérias", disciplinas.reduce((n, d) => n + d.topicos.length, 0), "assuntos");
