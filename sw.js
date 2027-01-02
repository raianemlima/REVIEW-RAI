// Review DPE · service worker
// Offline: o app e as fontes ficam guardados no aparelho. Atualização: a versão nova espera o aviso "Atualizar".
const CACHE = "review-dpe-assuntos-v51", DADOS = "revisao-dpe-dados";
const CORE = ["./", "index.html", "deck.enc", "app-src.txt", "arquivos/metacognicao.js", "arquivos/cronograma-taxonomia.js", "arquivos/cronograma-conteudo.js", "arquivos/cronograma-motor.js", "arquivos/cronograma.js", "arquivos/cronograma-pesos.js", "arquivos/cronograma.css", "arquivos/interface.js", "arquivos/organizacao.js", "arquivos/interface.css", "arquivos/dashboard-editais.js", "arquivos/dashboard-editais.css", "manifest.webmanifest", "privacidade.html", "termos.html", "direitos-humanos-dpesp.html", "plano-dpdf-2026.html", "plano-dpeam-2026.html", "plano-dpern-2027.html", "plano-dpu-2027.html", "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "fonts/fonts.css", "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2",
  "fonts/ibm-plex-mono-latin-400-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2",
  "fonts/newsreader-latin-400-normal.woff2", "fonts/newsreader-latin-500-normal.woff2", "fonts/newsreader-latin-600-normal.woff2", "fonts/newsreader-latin-400-italic.woff2", "fonts/rubik-latin-wght-normal.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(async c => {
  const pendentes = [];
  for (const url of CORE) if (!(await c.match(url))) pendentes.push(url);
  return c.addAll(pendentes.map(url => new Request(url, { cache: "reload" })));   // ignora o cache HTTP: a versão nova não herda arquivo velho
})); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== DADOS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => {
  const d = e.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  if (d.type === "LEMBRETE_AGORA") e.waitUntil(avisar(true));
  if (d.type === "LEMBRETE_CHECAR") e.waitUntil(avisar(false));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;   // só o próprio site: a API do GitHub (sincronização) nunca passa pelo cache
  // termos, privacidade e páginas de divulgação: sempre a versão publicada (o cache só serve sem internet)
  if (/\/(termos|privacidade|conheca|materias-dpe)\.html$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match("index.html"))));
    return;
  }
  // dados da Pesquisa: cache próprio, que não é apagado a cada versão do app (ver dadoGuardado)
  if (DADO_RX.test(new URL(e.request.url).pathname)) {
    e.respondWith(dadoGuardado(e.request).then(r => r || comum(e.request), () => comum(e.request)));
    return;
  }
  e.respondWith(comum(e.request));
});
// caminho comum: o que já está guardado; senão a rede, guardando a resposta no cache desta versão do app
function comum(request) {
  return caches.match(request, { ignoreSearch: true }).then(hit => hit || fetch(request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(request, copy)); }
    return r;
  }).catch(() => request.mode === "navigate" ? caches.match("index.html") : Response.error()));   // só a navegação cai no app offline; dado (JSON, módulo) falha de verdade em vez de virar HTML
}

// ---- dados da Pesquisa (Informativos, Teses do STJ, súmulas, citações por artigo) ----
// São dezenas de MB que quase nunca mudam. No cache do app, que troca de nome a cada publicação, eram baixados de novo a
// cada versão. Aqui ficam no cache DADOS, que o "activate" preserva, e a versão de cada arquivo vem de
// arquivos/dados-versao.json (gerado na publicação por ferramentas/ci/versao_dados.mjs): só o arquivo que mudou é baixado
// outra vez. Sem o manifesto, ou para arquivo fora dele, vale o caminho comum.
const DADO_RX = /\/arquivos\/(informativos|jurisprudencia-em-teses|sumulas|citacoes)\/[^/]+\.json$/, MANIFESTO = "arquivos/dados-versao.json";
let _mani = null, _maniEm = 0;
async function manifestoDados() {   // rede primeiro (arquivo pequeno), cópia guardada quando não há internet; relido a cada 5 minutos
  if (_mani && Date.now() - _maniEm < 300000) return _mani;
  const c = await caches.open(DADOS);
  let m = null;
  try { const r = await fetch(MANIFESTO, { cache: "no-store" }); if (r.ok) { const copia = r.clone(); m = (await r.json()).arquivos || {}; await c.put(MANIFESTO, copia); } } catch (e) {}
  if (!m) { try { const g = await c.match(MANIFESTO); m = g ? ((await g.json()).arquivos || {}) : null; } catch (e) {} }
  _mani = m || {}; _maniEm = m ? Date.now() : 0;   // sem manifesto, tenta de novo no próximo pedido
  return _mani;
}
async function dadoGuardado(request) {
  const url = new URL(request.url), base = new URL("./", self.location.href).pathname;
  const v = (await manifestoDados())[url.pathname.slice(base.length)];
  if (!v) return null;
  const c = await caches.open(DADOS), chave = url.origin + url.pathname + "?v=" + v;
  const hit = await c.match(chave);
  if (hit) return hit;
  let r;
  try { r = await fetch(request); }
  catch (e) {   // sem rede, com versão nova no manifesto: serve a cópia anterior do mesmo arquivo, se houver
    for (const k of await c.keys()) if (new URL(k.url).pathname === url.pathname) return c.match(k);
    throw e;
  }
  if (r.ok) {
    await c.put(chave, r.clone());
    for (const k of await c.keys()) if (new URL(k.url).pathname === url.pathname && k.url !== chave) await c.delete(k);   // a versão anterior sai
  }
  return r;
}

// ---- lembrete diário (Android/Chrome com o app instalado: Periodic Background Sync) ----
const dia = ts => { const d = new Date(ts - 4 * 3600000); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
async function lerResumo() { try { const c = await caches.open(DADOS), r = await c.match("resumo.json"); return r ? await r.json() : null; } catch (e) { return null; } }
async function gravar(nome, obj) { const c = await caches.open(DADOS); await c.put(nome, new Response(JSON.stringify(obj))); }
async function avisar(forcar) {
  const r = await lerResumo(); if (!r || (!r.on && !forcar)) return;
  const agora = new Date(), hoje = dia(agora.getTime());
  if (!forcar) {
    const [hh, mm] = String(r.hora || "19:00").split(":").map(Number);
    if (agora.getHours() * 60 + agora.getMinutes() < hh * 60 + mm) return;          // ainda não é a hora
    const u = await (async () => { try { const c = await caches.open(DADOS), x = await c.match("ultimo.json"); return x ? await x.json() : {}; } catch (e) { return {}; } })();
    if (u.dia === hoje) return;                                                       // já avisou hoje
  }
  const venc = (r.vencidos && r.vencidos[hoje]) != null ? r.vencidos[hoje] : (r.vencidosHoje || 0);
  const corpo = venc > 0 ? `Você tem ${venc} ${venc === 1 ? "revisão" : "revisões"} para hoje. Dá para fazer em poucos minutos.` : "Abra o app e veja o plano de hoje.";
  await self.registration.showNotification("Hora de revisar", { body: corpo, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "lembrete-diario", data: { url: "./?acao=sessao" } });
  if (!forcar) await gravar("ultimo.json", { dia: hoje });
}
self.addEventListener("periodicsync", e => { if (e.tag === "lembrete-diario") e.waitUntil(avisar(false)); });
self.addEventListener("notificationclick", e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => { for (const c of cs) if ("focus" in c) { c.focus(); if (c.navigate) c.navigate(url); return; } return self.clients.openWindow(url); }));
});
