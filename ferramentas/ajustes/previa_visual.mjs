// Gera _preview_fixture.html: uma cópia do index.html sem a tela de entrada, com um baralho
// fictício de 71 cartões, para conferir o visual no navegador sem conta nem conteúdo real.
// Uso: node ferramentas/ajustes/previa_visual.mjs && py -m http.server 8765
// O arquivo gerado é ignorado pelo git e nunca entra na publicação.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const raiz = fileURLToPath(new URL("../..", import.meta.url));
let html = readFileSync(join(raiz, "index.html"), "utf8");
const ini = html.indexOf("<script>// Tela de entrada"), fim = html.indexOf("})();</script>", ini) + "})();</script>".length;
if (ini < 0 || fim < ini) throw new Error("index.html: tela de entrada não encontrada");
const tipos = ["conceito", "pegadinha", "multipla_escolha"];
const cartoes = Array.from({ length: 71 }, (_, i) => ({
  id: "c" + i, disc: ["dc", "dpc", "dpn"][i % 3], tema: "Tema " + (i % 5), abr: "nucleo_comum", tipo: tipos[i % 3],
  frente: `Pergunta fictícia ${i}: qual é o fundamento constitucional da assistência jurídica integral e gratuita?`,
  verso: i % 3 === 1 ? "CERTO" : i % 3 === 2 ? "A" : "Art. 5º, LXXIV, da Constituição.",
  porque: "Explicação fictícia para a pré-visualização.", inc: 3, peso: 3, ord: i, origem: "Fixture",
}));
const deck = { versao: "fixture", disciplinas: [
  { id: "dc", nome: "Direito Constitucional", curto: "Constitucional", peso: 1 },
  { id: "dpc", nome: "Processo Civil", curto: "Proc. Civil", peso: 1 },
  { id: "dpn", nome: "Direito Penal", curto: "Penal", peso: 1 },
], cartoes,
  // Lei seca e doutrina fictícias: só para ver as camadas, a jurisprudência por artigo (índice público real) e a ordem de leitura.
  leiseca: [{ id: "cf-dls", nome: "Constituição Federal (trecho fictício para a prévia)", curto: "CF", disc: "dc", completa: false, fonte: "Prévia local", grupos: [{ nome: "Direitos fundamentais", itens: [
    { h: "TÍTULO II · DOS DIREITOS E GARANTIAS FUNDAMENTAIS" },
    { a: "5", n: 7, x: "Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza.\nLXXIV - o Estado prestará assistência jurídica integral e gratuita aos que comprovarem insuficiência de recursos;\nLXXVIII - a todos são assegurados a razoável duração do processo e os meios que garantam a celeridade de sua tramitação." },
    { q: "A assistência jurídica integral e gratuita depende de comprovação de insuficiência de recursos.", b: "CESPE 2015 - Defensor Público (DPE-RN)", g: "Certo", c: "Texto do inciso LXXIV." },
    { a: "134", n: 4, x: "Art. 134. A Defensoria Pública é instituição permanente, essencial à função jurisdicional do Estado, incumbindo-lhe, como expressão e instrumento do regime democrático, fundamentalmente, a orientação jurídica, a promoção dos direitos humanos e a defesa, em todos os graus, judicial e extrajudicial, dos direitos individuais e coletivos, de forma integral e gratuita, aos necessitados.\n§ 2º Às Defensorias Públicas Estaduais são asseguradas autonomia funcional e administrativa e a iniciativa de sua proposta orçamentária." },
  ] }] }, { id: "cpc-dls", nome: "Código de Processo Civil (trecho fictício para a prévia)", curto: "CPC", disc: "dpc", completa: false, fonte: "Prévia local", grupos: [{ nome: "Partes", itens: [{ a: "72", n: 5, x: "Art. 72. O juiz nomeará curador especial ao:\nI - incapaz, se não tiver representante legal ou se os interesses deste colidirem com os daquele, enquanto durar a incapacidade;\nII - réu preso revel, bem como ao réu revel citado por edital ou com hora certa, enquanto não for constituído advogado.\nParágrafo único. A curatela especial será exercida pela Defensoria Pública, nos termos da lei." }] }] }],
  doutrina: { obras: [{ id: "ob1", autor: "Autoria fictícia", titulo: "Manual fictício de Direito Constitucional" }], conceitos: [
    { id: "cn1", obra: "ob1", area: "Constitucional", titulo: "Assistência jurídica integral e gratuita", texto: "Conceito fictício para a prévia: direito fundamental que vai além da assistência judiciária e inclui orientação, consultoria e atuação extrajudicial.", base: ["art. 5º, LXXIV, da CF", "art. 134 da CF"] },
    { id: "cn2", obra: "ob1", area: "Processo Civil", titulo: "Curadoria especial", texto: "Conceito fictício para a prévia: função atípica da Defensoria, independente de hipossuficiência econômica.", base: ["art. 72 do CPC"] },
  ] } };
const harness = `<script>
// PRÉ-VISUALIZAÇÃO LOCAL com baralho fictício: não é publicada e não usa conta nem conteúdo real.
const DECK = ${JSON.stringify(deck)};
(async () => {
  const src = await (await fetch("app-src.txt")).text();
  const s = document.createElement("script"); s.textContent = src; document.body.appendChild(s);
  onboarding = () => {};
  for (const el of document.querySelectorAll("script[data-lazy-src]")) {
    await new Promise((ok, err) => { const t = document.createElement("script"); t.src = el.dataset.lazySrc; t.onload = ok; t.onerror = err; document.body.appendChild(t); });
  }
  const hoje = today(); for (const c of DECK.cartoes) S.cards[c.id] = { s: 2, d: 5, due: hoje, last: hoje - 3, reps: 1, lapses: 0, f: hoje - 3 };
  S.logs = {}; S.logs[monthKey(Date.now() - 86400000)] = { fixture: [Date.now() - 86400000, "c0", 3, 0, 1] };
  render();
  // ?aba=sessao&tema=escuro abre direto em uma tela (serve para capturas automáticas).
  const q = new URLSearchParams(location.search);
  if (q.get("tema")) { localStorage.setItem("revisao-dpe-tema", q.get("tema")); temaAplicar(); }
  if (q.get("aba")) go(q.get("aba"));
  if (q.get("modo")) { S.ajustes.mcPerguntadoDia = today(); go("sessao"); startModo(q.get("modo")); }
  document.documentElement.dataset.previaPronta = "1";
})();
</script>`;
html = html.slice(0, ini) + harness + html.slice(fim);
html = html.replace('<script type="text/plain" id="app-src" data-src="app-src.txt"></script>', "");
writeFileSync(join(raiz, "_preview_fixture.html"), html);
console.log("ok: _preview_fixture.html gerado (abra com um servidor estático; o service worker guarda o CSS em cache, então desregistre-o ao testar mudanças de estilo).");
