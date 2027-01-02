// Review DPE · cronograma orientado por editais de Defensor(a) Público(a).
// O catálogo é uma síntese documental dos anexos fornecidos pelo usuário.
// Este módulo não cria cartões: ele organiza horas, dias, disciplinas e metas já existentes.
  (function () {
    "use strict";

  const DISCIPLINAS_EDITAIS = Array.isArray(window.DPE_DISCIPLINAS_CANONICAS) ? window.DPE_DISCIPLINAS_CANONICAS : [];
  const CORE = DISCIPLINAS_EDITAIS.filter(d => d.nucleoComum === true).map(d => d.id);
  const DISC_MAP = Object.fromEntries(DISCIPLINAS_EDITAIS.map(d => [d.id, { ...d }]));

  // 18 editais para a carreira de Defensor(a) Público(a), publicados entre 2021 e 2026,
  // e o Edital nº 1 – DPDF/2026 (servidor: Analista de Apoio à Assistência Judiciária – Direito e Legislação),
  // identificado como cargo de servidor e excluído do relatório de frequência dos editais de Defensor.
  // O Edital nº 01/2026 – DPE/AM (VI Concurso de servidores, FCC; cargo R, Analista Jurídico – Ciência Jurídica) também.
  // O III Concurso da DPE/RN entra pelo Edital nº 1/2026 (Cebraspe, 1º/12/2026), item 17.2: 12 matérias em 4 blocos,
  // prova objetiva em 4/4/2027. Substituiu o regulamento (Res. nº 344/2025), que era incompleto.
  // O VII Concurso da DPU (federal) entra pelo Edital nº 1, de 30/12/2026 (Cebraspe), item 18.2: 25 matérias em 4 grupos.
  // Provas discursivas isoladas, caderno de prova, outros concursos de servidores e edital de 2014 ficaram fora.
  const EDITAIS_DPE = [
    ["ac-2024","AC",2024,"DPE/AC · VI Concurso"],
    ["dpu-2026","DPU",2026,"DPU · VII Concurso · Defensor Público Federal · Edital 1/2026 (Cebraspe)"],
    ["ap-2022","AP",2022,"DPE/AP · II Concurso"],
    ["am-2025","AM",2025,"DPE/AM · V Concurso"],
    ["ce-2022","CE",2022,"DPE/CE · Edital 01/2022"],
    ["es-2023","ES",2023,"DPE/ES · V Concurso"],
    ["ma-2026","MA",2026,"DPE/MA · VII Concurso"],
    ["mg-2023","MG",2023,"DPE/MG · IX Concurso"],
    ["mt-2022","MT",2022,"DPE/MT · VI Concurso"],
    ["mt-2025","MT",2025,"DPE/MT · VII Concurso"],
    ["pe-2025","PE",2025,"DPE/PE · IV Concurso"],
    ["rj-2026","RJ",2026,"DPE/RJ · XXIX Concurso"],
    ["rn-2026","RN",2026,"DPE/RN · III Concurso · Edital 1/2026 (Cebraspe)"],
    ["ro-2022","RO",2022,"DPE/RO · Edital 01/2022"],
    ["rs-2025","RS",2025,"DPE/RS · VII Concurso"],
    ["sc-2024","SC",2024,"DPE/SC · Concurso 01/2024"],
    ["sc-2026","SC",2026,"DPE/SC · Concurso 01/2026"],
    ["se-2021","SE",2021,"DPE/SE · Edital 01/2021"],
    ["sp-2026","SP",2026,"DPE/SP · X Concurso"],
    ["to-2021","TO",2021,"DPE/TO · Edital 01/2021"],
    ["df-2026","DF",2026,"DPDF · Analista Direito e Legislação (servidor) · Edital 1/2026"],
    ["am-2026-servidor","AM",2026,"DPE/AM · Analista Jurídico (servidor) · Edital 1/2026"]
  ].map(([id, estado, ano, nome]) => {
    const canonicas = window.DPE_CONTEUDOS_EDITAIS?.[id]?.disciplinas.flatMap(d => d.canonicais || []) || [];
    return { id, estado, ano, nome, subjects: [...new Set(canonicas)] };
  });

  const dias = [[1,'Seg'],[2,'Ter'],[3,'Qua'],[4,'Qui'],[5,'Sex'],[6,'Sáb'],[7,'Dom']];
  const escLocal = v => typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normLocal = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const motor = () => window.DPE_CRONOGRAMA_MOTOR;
  const programas = () => window.DPE_CONTEUDOS_EDITAIS || {};
  const unidades = p => programas()[p.conteudoId || (p.editalId !== 'comum' ? p.editalId : '')]?.disciplinas || [];
  for (const programa of Object.values(programas())) for (const d of programa.disciplinas) {
    if (!DISC_MAP[d.id]) DISC_MAP[d.id] = {id:d.id,nome:d.nome,cobertura:'Rubrica do programa oficial',aliases:[],canonicais:d.canonicais};
  }
  function disciplina(id,p) { return unidades(p || S.cronogramaDraft || {}).find(d=>d.id===id) || DISC_MAP[id] || {id,nome:id,topicos:[]}; }
  function normalizarPercentuais(ids, weights = {}, totalCent = 10000) {
    if (!ids.length) return {};
    const vals=ids.map(id=>Number.isFinite(+weights[id]) && +weights[id]>0 ? +weights[id] : 0), soma=vals.reduce((a,b)=>a+b,0);
    const ps=ids.map((id,i)=>{const exato=(soma?vals[i]/soma:1/ids.length)*totalCent;return{id,i,cent:Math.floor(exato),resto:exato-Math.floor(exato)};});
    const ordem=ps.slice().sort((a,b)=>b.resto-a.resto||a.i-b.i), saldo=totalCent-ps.reduce((n,x)=>n+x.cent,0);
    for(let i=0;i<saldo;i++) ordem[i%ordem.length].cent++;
    return Object.fromEntries(ps.map(x=>[x.id,x.cent/100]));
  }
  const pesosIguais = ids => normalizarPercentuais(ids);
  function lerPercentual(v) { const s=String(v??'').trim(); if(!/^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(s))return NaN;const n=Number(s.replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=100?n:NaN; }
  const fmt = n => Number(n||0).toFixed(2).replace('.',',');
  const somaPesos = pesos => Object.values(pesos||{}).reduce((s,n)=>s+(+n||0),0);
  function sugerirPesos(editalId, ids) {
    const perfil=window.DPE_PESOS_EDITAIS?.[editalId], bases={}, dados=programas()[editalId]?.disciplinas||[];
    if(!perfil?.grupos?.length)return pesosIguais(ids);
    for(const g of perfil.grupos) for(const id of g.subjects||[]) bases[id]=(bases[id]||0)+g.valor/Math.max(1,g.subjects.length);
    const vals={};
    // quadro com a parte de cada matéria no grupo (estimativa editorial): vale a parte, não a média do grupo
    if(perfil.grupos.every(g=>g.partes)) { const partes=Object.assign({},...perfil.grupos.map(g=>g.partes)); if(ids.every(id=>partes[id]>0)) return normalizarPercentuais(ids,partes); }
    for(const id of ids) {
      const d=dados.find(x=>x.id===id), refs=d?.canonicais||[id];
      vals[id]=refs.reduce((n,c)=>n+(bases[c]||0),0);
      const proprio=perfil.grupos.find(g=>normLocal(g.label)===normLocal(d?.nome||DISC_MAP[id]?.nome));
      if(proprio)vals[id]=proprio.valor;
    }
    const positivos=Object.values(vals).filter(n=>n>0), reserva=positivos.length?positivos.reduce((a,b)=>a+b,0)/positivos.length:1;
    return normalizarPercentuais(ids,Object.fromEntries(ids.map(id=>[id,vals[id]||reserva])));
  }
  function metodoHtml(id,ids,modo) {
    const perfil=window.DPE_PESOS_EDITAIS?.[id];
    const msg=modo==='manual'?'Distribuição personalizada.':modo==='igual'?'Divisão igual entre as disciplinas selecionadas.':perfil?.grupos?.length?'Sugestão pelo quadro da prova objetiva.':'Divisão equilibrada: não há ponderação numérica verificada para esta referência.';
    return `${msg} Percentuais orientam frequência aproximada dos blocos, não minissessões diárias. Cada disciplina recebe uma visita mínima no ciclo; por isso a proporção real pode diferir, principalmente com pouco tempo. Rubricas combinadas não são duplicadas.${perfil?`<details><summary>Fonte da sugestão de tempo</summary><p>${escLocal(perfil.fonte)} · ${escLocal(perfil.nota)}</p>${perfil.grupos.map(g=>`<p>${escLocal(g.label)}: ${g.valor} · ${escLocal(g.evidencia)}</p>`).join('')}</details>`:''}`;
  }
  function normalizarDias(a) { const ds=[...new Set((a||[]).map(Number).filter(d=>d>=1&&d<=7))].sort((a,b)=>a-b);return ds.length?ds:[1,2,3,4,5]; }
  function novoPlano(editalId='comum') {
    const ref=programas()[editalId], ed=EDITAIS_DPE.find(x=>x.id===editalId), subjects=ref?ref.disciplinas.map(d=>d.id):(ed?ed.subjects:CORE).slice();
    return {v:2,ativo:false,editalId,conteudoId:ref?editalId:'',horasSemana:5,dias:[1,2,3,4,5],subjects,pesos:pesosIguais(subjects),blocoMin:40,revisaoMin:0,aplicarMetas:true,topicosSelecionados:{},escolhas:{},atualizadoEm:0};
  }
  function planoAtual() {
    ensureAj(); const original=S.ajustes.cronograma || novoPlano();
    // Ler um plano anterior não o migra nem sobrescreve percentuais no armazenamento.
    const p=JSON.parse(JSON.stringify(original));
    p.horasSemana=clamp(Number(p.horasSemana)||5,1,60);p.dias=normalizarDias(p.dias);p.blocoMin=clamp(Number(p.blocoMin)||40,15,180);
    p.subjects=[...new Set((p.subjects||CORE).filter(id=>DISC_MAP[id]))];p.pesos=p.pesos||pesosIguais(p.subjects);
    return p;
  }
  function prepararDraft(p) {
    p.conteudoId=p.conteudoId||(p.editalId!=='comum'?p.editalId:'');p.revisaoMin=Number(p.revisaoMin)||0;p.topicosSelecionados=p.topicosSelecionados||{};p.escolhas=p.escolhas||{};
    const ds=unidades(p);
    if(ds.length) {
      const old=p.subjects, oldPesos=p.pesos;
      p.subjects=ds.filter(d=>old.includes(d.id)||(d.canonicais||[]).some(id=>old.includes(id))).map(d=>d.id);
      p.pesos=normalizarPercentuais(p.subjects,Object.fromEntries(p.subjects.map(id=>{const d=ds.find(x=>x.id===id);return[id,oldPesos[id]??d.canonicais.reduce((n,c)=>n+(oldPesos[c]||0),0)];})));
    }
    p.pesosModo=p.pesosModo||(S.ajustes.cronograma?.pesos?'manual':'edital');
    if(!p.ativo&&p.pesosModo==='edital')p.pesos=sugerirPesos(p.editalId,p.subjects);
    return p;
  }
  // Só arquivos .html da raiz do site: o campo vem do catálogo estático, mas não vira URL arbitrária.
  const planoSeguro = v => typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/.test(v);
  function editalSelecionado(p) { return EDITAIS_DPE.find(x=>x.id===p.editalId); }
  const minutosPorDia = p => Math.round(p.horasSemana*60/Math.max(1,p.dias.length));
  const metaCartoesPorDia = p => p.v===2 ? (p.revisaoMin>0?clamp(Math.round(p.revisaoMin/4),5,50):0) : clamp(Math.round(minutosPorDia(p)/4),5,50);
  function dataApp() { return typeof dayToDate==='function'?dayToDate(today()):new Date(); }
  function inicioSemana() { const d=dataApp();d.setDate(d.getDate()-((d.getDay()+6)%7));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function semanaAtual(p) { const parse=s=>{const a=s.split('-').map(Number);return Date.UTC(a[0],a[1]-1,a[2]);};return clamp(Math.floor((parse(inicioSemana())-parse(p.inicio||inicioSemana()))/604800000),0,51); }
  function disciplinasDoBaralho(subjects) {
    if(typeof DECK==='undefined')return[];
    return (DECK.disciplinas||[]).filter(d=>subjects.some(id=>{const refs=DISC_MAP[id]?.canonicais||[id];return refs.some(c=>{const nome=normLocal(DISC_MAP[c]?.nome||c),deck=normLocal(d.nome||d.curto||d.id);return deck===nome||deck===normLocal(DISC_MAP[c]?.aliases?.[0]);});})).map(d=>d.id);
  }
  function disciplinaDeckIds(subjectId,p) {
    if(typeof DECK==='undefined')return new Set();
    const d=disciplina(subjectId,p), nomes=[subjectId,d.nome,...(d.canonicais||[]),...(DISC_MAP[subjectId]?.aliases||[])].map(normLocal).filter(Boolean), ids=new Set([subjectId,...(d.canonicais||[])]);
    for(const item of DECK.disciplinas||[]) if(nomes.includes(normLocal(item.id))||nomes.includes(normLocal(item.nome))||nomes.includes(normLocal(item.curto))) ids.add(item.id);
    return ids;
  }
  // ---- ligação do assunto do dia com o conteúdo do próprio app ----
  const globalOu = (fn, fallback) => { try { const v = fn(); return v === undefined ? fallback : v; } catch (_) { return fallback; } };
  let _fontesApp = null;
  function fontesApp() {
    const deck = typeof DECK === 'undefined' ? {} : DECK;
    const teses = globalOu(() => (typeof tsDados === 'function' ? tsDados() : TESES_PUBLICO).itens, []);
    const sumulas = globalOu(() => (typeof dpeDados === 'function' ? dpeDados() : DPE_PUBLICO).sumulas, []);
    const provas = globalOu(() => typeof provasDados === 'function' ? provasDados() : PROVAS_PUBLICO, []);
    const k = [deck.cartoes?.length, deck.leiseca?.length, teses?.length, sumulas?.length, provas?.length].join(':');
    if (!_fontesApp || _fontesApp.k !== k || _fontesApp.f.cartoes !== deck.cartoes) _fontesApp = { k, f: { cartoes: deck.cartoes || [], leiseca: deck.leiseca || [], teses: teses || [], sumulas: sumulas || [], provas: provas || [] } };
    return _fontesApp.f;
  }
  // julgados dos Informativos e da Jurisprudência em Teses do STJ: o índice é calculado na publicação
  // (ferramentas/conteudo/cronograma_juris.mjs) e baixado uma vez; o service worker guarda para o uso offline
  let _juris = null, _jurisTentou = 0;
  function jurisIndice() {
    if (_juris || typeof fetch !== 'function' || Date.now() - _jurisTentou < 60000) return _juris;
    _jurisTentou = Date.now();
    let pedido; try { pedido = fetch('arquivos/cronograma-juris.json'); } catch (_) { return _juris; }
    Promise.resolve(pedido).then(r => r && r.ok ? r.json() : null).then(j => {
      if (!j || !j.assuntos) return;
      _juris = j; _relCache.clear();
      const ativo = typeof document !== 'undefined' && document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (!ativo && typeof S === 'object' && ['cronograma', 'hoje'].includes(S.tab) && typeof go === 'function') go(S.tab);
    }).catch(() => {});
    return _juris;
  }
  function julgadosDoAssunto(p, b) {
    const J = jurisIndice(), cid = p.conteudoId || (p.editalId !== 'comum' ? p.editalId : '');
    const a = J && J.assuntos[motor().chaveTopico(cid, b.disciplinaId, b.topicoId)];
    if (!a) return null;
    return { total: a[0], itens: a[1].map(i => { const x = J.itens[i] || []; return { fonte: x[0], k: 'j' + i, s: 0, item: { trib: x[1], rot: x[2], tit: x[3], txt: x[4], q: x[5], ed: x[6] }, motivo: 'mesmo assunto' }; }) };
  }
  const _relCache = new Map();
  function conteudoRelacionado(p, b) {
    const f = fontesApp(), t = b.objeto || {}, k = `${p.conteudoId}:${b.disciplinaId}:${b.topicoId}:${f.cartoes.length}:${f.teses.length}:${f.provas.length}:${jurisIndice() ? 1 : 0}`;
    if (_relCache.has(k)) return _relCache.get(k);
    const d = disciplina(b.disciplinaId, p), ids = [...disciplinaDeckIds(b.disciplinaId, p)];
    const nomes = [d.nome, b.nome, ...(d.canonicais || []).map(c => DISC_MAP[c]?.nome), ...ids.map(id => (f.cartoes.length && typeof DISC === 'object' ? DISC[id]?.nome : ''))].filter(Boolean);
    const r = motor().relacionarConteudo ? motor().relacionarConteudo(f, { titulo: t.titulo, texto: t.texto, leis: t.leis, juris: t.juris, discIds: ids, discNomes: nomes }) : null;
    if (r) r.disciplinaId = ids.find(id => f.cartoes.some(c => c.disc === id)) || '';
    const jul = r && julgadosDoAssunto(p, b);
    if (jul) { r.juris = { total: r.juris.total + jul.total, itens: [...r.juris.itens, ...jul.itens] }; r.total += jul.total; }
    if (_relCache.size > 400) _relCache.clear(); _relCache.set(k, r); return r;
  }
  // ---- revisão depois do estudo: cartão novo só entra na revisão diária quando o assunto foi marcado "Estudei este assunto"
  // num edital do Cronograma. O que já está em revisão segue o FSRS normalmente.
  const _cartoesTopico = new Map();
  function cartoesDoTopico(k) {
    const f = fontesApp(), memo = _cartoesTopico.get(k);
    if (memo && memo.n === f.cartoes.length && memo.ref === f.cartoes) return memo.ids;
    const [conteudoId, disciplinaId, topicoId] = String(k).split(':'), p = { conteudoId, editalId: conteudoId || 'comum' };
    const d = disciplina(disciplinaId, p), t = (d.topicos || []).find(x => x.id === topicoId);
    let ids = [];
    if (t && motor()?.cartoesDoAssunto) {
      const discIds = [...disciplinaDeckIds(disciplinaId, p)];
      const nomes = [d.nome, ...(d.canonicais || []).map(c => DISC_MAP[c]?.nome)].filter(Boolean);
      ids = motor().cartoesDoAssunto(f, { titulo: t.titulo, texto: t.texto, leis: t.leis, juris: t.juris, discIds, discNomes: nomes });
    }
    _cartoesTopico.set(k, { n: f.cartoes.length, ref: f.cartoes, ids });
    return ids;
  }
  let _liberados = null;
  function cartoesLiberados() {
    if (typeof DECK === 'undefined' || !motor()?.cartoesDoAssunto) return null;
    const reg = registros(), f = fontesApp();
    const chaves = Object.keys(reg).filter(k => reg[k]?.concluido).sort();
    const assinatura = f.cartoes.length + '|' + chaves.join(',');
    if (_liberados && _liberados.assinatura === assinatura && _liberados.ref === f.cartoes) return _liberados.r;
    const ids = new Set();
    for (const k of chaves) for (const id of cartoesDoTopico(k)) ids.add(id);
    _liberados = { assinatura, ref: f.cartoes, r: { ids, assuntos: chaves.length } };
    return _liberados.r;
  }
  window.DPE_CARTOES_LIBERADOS = cartoesLiberados;
  window.DPE_CARTOES_DO_ASSUNTO = cartoesDoTopico;
  // botões diretos de um assunto ("edital:disciplina:topico"), os mesmos do bloco em Hoje
  window.DPE_ACOES_DO_ASSUNTO = k => {
    const [conteudoId, disciplinaId, topicoId] = String(k).split(':'), p = { conteudoId, editalId: conteudoId || 'comum' };
    const d = disciplina(disciplinaId, p), t = (d.topicos || []).find(x => x.id === topicoId);
    return t ? acoesAssunto(p, { disciplinaId, topicoId, objeto: t, nome: d.nome }).acoes : [];
  };
  function registrarEstudo(k, feito) {
    S.ajustes.cronogramaProgresso = { ...registros(), [k]: { concluido: feito, em: Math.max(Date.now(), (registros()[k]?.em || 0) + 1) } };
    queue('ajustes');
    if (!feito || typeof toast !== 'function') return;
    const novos = cartoesDoTopico(k).filter(id => !S.cards[id]).length;
    toast(novos ? `${novos} ${novos === 1 ? 'cartão deste assunto entrou' : 'cartões deste assunto entraram'} na sua revisão.` : 'Assunto registrado. Não há cartão novo ligado a ele.');
  }
  function liberaHtml(p, b) {
    const k = chave(p, b);
    const ids = cartoesDoTopico(k), novos = ids.filter(id => !S.cards[id]).length, feito = !!registros()[k]?.concluido;
    if (!ids.length) return `<small class="cr-libera" data-cr-libera="0">Nenhum cartão ligado a este assunto.</small>`;
    return `<small class="cr-libera" data-cr-libera="${ids.length}">${feito ? `${ids.length} ${ids.length === 1 ? 'cartão deste assunto está' : 'cartões deste assunto estão'} na sua revisão` : `Ao marcar, ${novos} ${novos === 1 ? 'cartão novo entra' : 'cartões novos entram'} na revisão`}.</small>`;
  }
  const irAttr = o => `data-cr-ir="${escLocal(JSON.stringify(o))}"`;
  // botões diretos do assunto: trechos, lei seca, questões; o primeiro disponível é o principal (nunca fica sem ação)
  // atalho de Lei seca só quando a lei é do assunto: citada no edital ou a lei da própria disciplina. Coincidência de
  // palavras em outra lei (ex.: "convivência familiar" no Estatuto da PcD para um assunto do ECA) fica só em "Ver tudo".
  const LEI_DA_DISCIPLINA = [[/constitucional/, 'cf'], [/consumidor/, 'cdc'], [/coletiv|difus/, 'acp'], [/humanos|internacional/, 'cadh'], [/execucao penal|penitenciari|prisional/, 'mandela'], [/idos/, 'idoso'], [/deficien/, 'epcd'], [/mulher|genero|domestic/, 'lmp'], [/defensoria|institucional/, 'lc80'], [/juizados/, 'jec'], [/urbanistic|moradia|agrari|fundiari/, 'moradia'], [/alimentos/, 'alimentos'], [/racial|vulnera|situacao de rua/, 'vulneraveis']];
  // No baralho publicado a lei da disciplina pode ter outro id que o da tabela acima: as do curso levam o sufixo -dls (e
  // substituem a seleção antiga) e o Estatuto da Pessoa com Deficiência é a l13146 (texto oficial) ou a epd-dls (grifada).
  const ID_BASE_DA_LEI = { 'cf-dls': 'cf', 'cdc-dls': 'cdc', 'idoso-dls': 'idoso', 'lmp-dls': 'lmp', 'l13146': 'epcd', 'epd-dls': 'epcd' };
  const idBaseDaLei = id => ID_BASE_DA_LEI[id] || id;
  function leiDoAssunto(p, b, r) {
    const itens = (r?.lei?.itens || []).filter(x => x.fonte === 'leiseca'); if (!itens.length) return null;
    const n = normLocal([disciplina(b.disciplinaId, p).nome, b.nome, b.objeto?.titulo].filter(Boolean).join(' '));
    const daDisc = new Set(LEI_DA_DISCIPLINA.filter(([re]) => re.test(n)).map(([, id]) => id));
    return itens.find(x => x.motivo === 'lei citada no edital') || itens.find(x => daDisc.has(idBaseDaLei(x.item.id))) || null;
  }
  function acoesAssunto(p, b) {
    const t = resumoDoAssunto(p, b), r = conteudoRelacionado(p, b), out = [];
    if (t && t.n) out.push({ ico: '📖', txt: 'Ler o resumo', ir: { v: 'eb', id: t.id, ci: t.ci, a: `eb${t.ci}-${t.k}` }, tipo: 'resumo' });
    const L = leiDoAssunto(p, b, r);
    if (L) { const arts = L.artigos || []; out.push({ ico: '⚖️', txt: `Lei seca${L.item.curto ? ': ' + L.item.curto : ''}`, ir: { v: 'lei', dip: L.item.id, gi: arts[0]?.gi || 0, q: arts.length === 1 ? String(arts[0].a) : '' }, tipo: 'lei' }); }
    const Q = r?.questoes, qp = Q?.itens?.find(x => x.fonte === 'prova'), qc = Q?.itens?.find(x => x.fonte === 'cartao');
    if (qp) out.push({ ico: '❓', txt: `Questões (${Q.total})`, ir: { v: 'prova', id: qp.prova.id, mat: qp.item.materia || '', n: qp.item.n }, tipo: 'questoes' });
    else if (qc) out.push({ ico: '❓', txt: `Questões (${Q.total})`, ir: { v: 'lib', disc: qc.item.disc || '', tipo: 'multipla_escolha', q: '', tema: '' }, tipo: 'questoes' });
    if (!out.length || (b.objeto?.prioridade && !(t && t.n))) out.push({ ico: '🔎', txt: 'Buscar o assunto no app', ir: { v: 'busca', q: (b.objeto?.titulo || b.topico || '').replace(/^\s*\d+(?:\.\d+)*\s*/, '').replace(/[.;:]+$/, '').slice(0, 60) }, tipo: 'busca' });
    return { acoes: out, resumo: t };
  }
  function acoesHtml(p, b) {
    const { acoes, resumo } = acoesAssunto(p, b);
    const sem = resumo && !resumo.n ? `<small class="cr-sem-trecho" data-cr-resumo="0">Sem resumo deste assunto: estude pela lei seca e pelos cartões.</small>` : '';
    return `<div class="cr-acoes">${acoes.map((a, i) => `<button type="button" class="btn small ${i ? '' : 'primary'}" data-cr-acao="${a.tipo}" ${irAttr(a.ir)}>${a.ico} ${escLocal(a.txt)}</button>`).join('')}</div>${sem}`;
  }
  // resumo do assunto nos e-books "Resumos por matéria" (Aprofundamento): e.editais[edital][tópico] = [capítulo, âncora, 1],
  // ou null quando o assunto do edital não tem resumo
  function resumoDoAssunto(p, b) {
    let semResumo = null;
    for (const e of globalOu(() => DECK.ebooks, []) || []) {
      const m = e && e.editais && e.editais[p.conteudoId];
      if (!m || !Object.hasOwn(m, b.topicoId)) continue;
      const [ci, k] = m[b.topicoId] || [];
      if (Number.isInteger(ci) && Number.isInteger(k) && e.caps?.[ci]) return { id: e.id, titulo: e.titulo, cap: e.caps[ci].t, ci, k, n: 1 };
      semResumo ||= { id: e.id, titulo: e.titulo, n: 0 };
    }
    return resumoIndicado(b.objeto) || resumoEquivalente(b.objeto) || semResumo;
  }
  // assunto.resumo = [e-book, início do título da seção]: a seção é achada pelo título (âncora = ordem do título no capítulo, como no leitor)
  function resumoIndicado(t) {
    if (!Array.isArray(t?.resumo)) return null;
    const e = (globalOu(() => DECK.ebooks, []) || []).find(x => x?.id === t.resumo[0]), alvo = normLocal(t.resumo[1]);
    for (let ci = 0; alvo && ci < (e?.caps?.length || 0); ci++) {
      let k = 0;
      for (const l of String(e.caps[ci].md || '').split('\n')) {
        const m = /^(#{2,6})\s+(.*)$/.exec(l); if (!m) continue;
        if (m[1].length === 2 && normLocal(m[2]).startsWith(alvo)) return { id: e.id, titulo: e.titulo, cap: e.caps[ci].t, ci, k, n: 1 };
        k++;
      }
    }
    return null;
  }
  // assunto.equiv = ["edital:disciplina:assunto", ...]: o resumo já ligado ao mesmo tema em outro edital
  function resumoEquivalente(t) {
    for (const ref of Array.isArray(t?.equiv) ? t.equiv : []) {
      const [ed, , id] = ref.split(':');
      for (const e of globalOu(() => DECK.ebooks, []) || []) {
        const [ci, k] = e?.editais?.[ed]?.[id] || [];
        if (Number.isInteger(ci) && Number.isInteger(k) && e.caps?.[ci]) return { id: e.id, titulo: e.titulo, cap: e.caps[ci].t, ci, k, n: 1, via: ed };
      }
    }
    return null;
  }
  // o mesmo tema já marcado como estudado no programa de outro edital
  function estudadoEmOutro(t) {
    const ref = (Array.isArray(t?.equiv) ? t.equiv : []).find(r => registros()[r]?.concluido);
    return ref ? EDITAIS_DPE.find(e => e.id === ref.split(':')[0]) || null : null;
  }
  const selosHtml = t => { const o = estudadoEmOutro(t); return `${t?.prioridade ? `<span class="cr-pri cr-pri-${t.prioridade.toLowerCase()}">Prioridade ${escLocal(t.prioridade)}</span>` : ''}${o ? `<p class="cr-ja" data-cr-ja>Você já marcou um assunto equivalente no plano da ${escLocal(o.nome.split(' · ')[0])}. Aqui, vá direto às questões e ao que é próprio deste edital.</p>` : ''}`; };
  function resumoHtml(p, b) {
    const t = resumoDoAssunto(p, b);
    if (!t) return '';
    if (!t.n) return `<p class="cr-trechos cr-trechos-vazio" data-cr-resumo="0">Sem resumo deste assunto: estude pela lei seca, pelos cartões e pelas fontes oficiais.</p>`;
    return `<p class="cr-trechos" data-cr-resumo="1"><button type="button" class="btn small primary" ${irAttr({ v: 'eb', id: t.id, ci: t.ci, a: `eb${t.ci}-${t.k}` })}>📖 Ler o resumo</button><small>${escLocal(t.titulo)} › ${escLocal(t.cap)}</small></p>`;
  }
  const resumir = (s, n = 160) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n) + '…' : x; };
  const frenteCartao = c => c.tipo === 'multipla_escolha' && typeof parseMC === 'function' ? globalOu(() => parseMC(c.frente).stem, c.frente) : c.frente;
  function itemRelHtml(x) {
    if (x.fonte === 'cartao') { const c = x.item; return `<li><b>${escLocal(c.tema || 'Cartão')}</b><span>${escLocal(resumir(frenteCartao(c)))}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'lib', disc: c.disc || '', q: c.id })}>Abrir cartão</button></li>`; }
    if (x.fonte === 'leiseca') { const d = x.item, arts = x.artigos || []; return `<li><b>${escLocal(d.nome || d.curto || d.id)}</b><span>${arts.length ? 'Artigos sobre o assunto: ' + arts.map(a => escLocal(a.r || 'art. ' + a.a)).join(', ') : escLocal(x.motivo)}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'lei', dip: d.id, gi: arts[0]?.gi || 0, q: arts.length === 1 ? String(arts[0].a) : '' })}>Ler na Lei seca</button>${arts.length > 1 ? arts.map(a => `<button type="button" class="btn small ghost" ${irAttr({ v: 'lei', dip: d.id, gi: a.gi, q: String(a.a) })}>${escLocal(a.r || 'Art. ' + a.a)}</button>`).join('') : ''}</li>`; }
    if (x.fonte === 'tese') { const t = x.item; return `<li><b>${escLocal(`${t.tribunal || ''} · ${t.tipo || ''}${t.num ? ' ' + t.num : ''}`)}</b><span>${escLocal(resumir(t.texto))}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'tese', q: t.processo || (t.num ? 'tema ' + t.num : resumir(t.texto, 40)) })}>Ver em Teses</button></li>`; }
    if (x.fonte === 'sumula') { const s = x.item; return `<li><b>${escLocal(`${s.tribunal || ''} · ${s.tipo || 'Súmula'}`)}</b><span>${escLocal(resumir(s.enunciado))}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'sum', ramo: s.ramo || '', tri: s.tribunal || '' })}>Ver em Defensoria</button></li>`; }
    if (x.fonte === 'inf') { const j = x.item; return `<li><b>${escLocal(j.rot)}</b><span>${escLocal(j.tit)}${j.txt ? ' · ' + escLocal(resumir(j.txt)) : ''}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'inf', trib: j.trib, q: j.q })}>Ver em Informativos</button></li>`; }
    if (x.fonte === 'jt') { const j = x.item; return `<li><b>${escLocal(j.rot)}</b><span>${escLocal(j.tit)} · ${escLocal(resumir(j.txt))}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'jt', q: j.q, ed: j.ed })}>Ver em Teses STJ</button></li>`; }
    if (x.fonte === 'prova') { const q = x.item, P = x.prova; return `<li><b>${escLocal(`${P.nome} · questão ${q.n}`)}</b><span>${escLocal(resumir(q.assunto || q.enunciado))}${q.fonte ? ' · ' + escLocal(q.fonte) : ''}</span><button type="button" class="btn small ghost" ${irAttr({ v: 'prova', id: P.id, mat: q.materia || '', n: q.n })}>Resolver questão</button></li>`; }
    return '';
  }
  const GRUPOS_REL = [['tema', 'Assunto/tema', 'cartões de conceito, comparativos, teses defensivas e certo/errado', ''], ['lei', 'Lei e lei seca', 'dispositivos e cartões de lei seca', 'lei_seca'], ['juris', 'Súmulas e jurisprudência', 'teses, súmulas, informativos e cartões de jurisprudência', 'jurisprudencia'], ['questoes', 'Questões', 'questões reais de provas e cartões de múltipla escolha', 'multipla_escolha']];
  function resumoRelacionado(r) {
    if (!r) return '';
    const partes = GRUPOS_REL.filter(([g]) => r[g].total).map(([g, nome]) => `${r[g].total} ${nome.toLowerCase()}`);
    return `<p class="cr-app-resumo" data-cr-app-resumo>${partes.length ? `<b>No app para este assunto:</b> ${escLocal(partes.join(' · '))}` : 'Ainda não há conteúdo do app ligado a este assunto; use o edital e as fontes oficiais.'}</p>`;
  }
  function plataformaHtml(r, p, b) {
    if (!r) return '';
    const termo = r.assunto || '';
    const grupos = GRUPOS_REL.map(([g, nome, desc, tipoCard]) => {
      const G = r[g], cartoes = G.itens.filter(x => x.fonte === 'cartao').length;
      const verTodos = G.total > G.itens.length && r.disciplinaId ? `<button type="button" class="btn small" ${irAttr({ v: 'lib', disc: r.disciplinaId, tipo: tipoCard, q: '', tema: '' })}>Ver todos na Biblioteca</button>` : '';
      return `<section class="cr-rel-grupo" data-cr-rel="${g}"><div class="cr-platform-heading"><b>${nome}</b><span>${G.total ? `${G.total} ${G.total === 1 ? 'item' : 'itens'} no app` : 'nada específico'}</span></div>${G.total ? `<ul class="cr-platform-list">${G.itens.map(itemRelHtml).join('')}</ul>${cartoes ? verTodos : ''}` : `<p>Não encontrei ${desc} ligados a este assunto.</p>`}</section>`;
    }).join('');
    return `<section class="cr-platform ${r.total ? '' : 'cr-platform-empty'}"><div class="cr-platform-heading"><b>Estudar com o conteúdo do app</b><span>${r.total ? `${r.total} ${r.total === 1 ? 'resultado' : 'resultados'}` : 'sem resultado interno'}</span></div><p>Ligação automática pelo assunto${termo ? ` “${escLocal(termo)}”` : ''}, pelas leis citadas no edital e pela disciplina. Confira a pertinência: é uma busca por correspondência, não uma curadoria.</p>${grupos}${r.disciplinaId ? `<button type="button" class="btn small" ${irAttr({ v: 'busca', q: (b.objeto?.titulo || '').replace(/^\s*\d+(?:\.\d+)*\s*/, '').replace(/[.;:]+$/, '').slice(0, 60) })}>Buscar este assunto em tudo</button>` : ''}</section>`;
  }
  function irPara(o) {
    if (!o || typeof S !== 'object') return;
    if (o.v === 'lib') { S.libView = ''; S.libDisc = o.disc || ''; S.libTema = o.tema || ''; S.libTipo = o.tipo || ''; S.libStatus = ''; S.libQuery = o.q || ''; go('biblioteca'); }
    else if (o.v === 'lei') { S.lsDip = o.dip; S.lsGrp = Number(o.gi) || 0; S.lsQ = o.q || ''; S.lsCaiu = false; go('leiseca'); }
    else if (o.v === 'tese') { S.tsQ = o.q || ''; S.tsRamo = ''; S.tsTri = ''; S.tsTipo = ''; S.tsNovas = false; go('teses'); }
    else if (o.v === 'sum') { S.defTri = o.tri || ''; S.defRamo = o.ramo || ''; go('defensoria'); }
    else if (o.v === 'prova') { S.pvId = o.id; S.pvMat = o.mat || ''; const P = globalOu(() => provasDados(), []).find(x => x.id === o.id), lista = P ? P.questoes.filter(q => !S.pvMat || q.materia === S.pvMat) : []; S.pvI = Math.max(0, lista.findIndex(q => q.n === o.n)); go('prova'); }
    else if (o.v === 'inf') { S.infF = { trib: o.trib || '', ano: '', area: '', q: o.q || '', tese: false, nao: false, n: globalOu(() => INF_PASSO, 25) }; go('informativos'); }
    else if (o.v === 'jt') { S.tesF = { ramo: '', q: o.q || '', nao: false, n: globalOu(() => TES_PASSO, 15), abertos: o.ed ? { ['ed' + o.ed]: true } : {} }; go('tesesstj'); }
    else if (o.v === 'busca') { S.buscaQ = o.q || ''; go('busca'); }
    else if (o.v === 'eb') { S.libView = 'ebooks'; S.ebId = o.id; S.ebCap = Number(o.ci) || 0; S.ebAncora = o.a || null; go('biblioteca'); }
  }
  function bindBiblioteca(root=document) {
    root.querySelectorAll('[data-cr-ir]').forEach(b => b.onclick = e => { e.preventDefault(); let o = null; try { o = JSON.parse(b.dataset.crIr); } catch (_) {} irPara(o); });
  }
  function resumoPlano(p) { return `${escLocal(editalSelecionado(p)?.nome||'Núcleo comum')} · ${p.horasSemana} h/semana · ${p.dias.map(id=>dias.find(x=>x[0]===id)[1]).join(', ')}`; }
  function distribuicaoHtml(ids,weights,p) { return ids.map(id=>`<label class="cr-peso"><span>${escLocal(disciplina(id,p).nome)}</span><input type="text" inputmode="decimal" required autocomplete="off" data-cr-peso="${escLocal(id)}" value="${fmt(weights[id])}" aria-label="Percentual de ${escLocal(disciplina(id,p).nome)}" aria-describedby="crTotal"><b>%</b></label>`).join(''); }
  const registros = () => S.ajustes.cronogramaProgresso || {};
  const chave = (p,b) => motor().chaveTopico(p.conteudoId,b.disciplinaId,b.topicoId);
  function materialHtml(p,b,tarefa=false) {
    const t=b.objeto, m=motor().materiais(t,b.nome), origem=programas()[p.conteudoId], plataforma=conteudoRelacionado(p,b);
    const pagina=/^\d+$/.test(t.pagina)?`página ${t.pagina}`:t.pagina;
    const nomes={lexml:'Consultar normas · LexML',stf:'Pesquisar STF',stj:'Pesquisar STJ',volp:'Consultar grafia · VOLP/ABL',ibge:'Consultar dados locais · IBGE'};
    const links=Object.entries(m.consulta).map(([tipo,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${nomes[tipo]}</a>`).join(' ');
    return `<details class="cr-material"><summary>${tarefa?'Ver tudo sobre o assunto':'Assunto completo e materiais'}</summary>${tarefa?resumoRelacionado(plataforma):''}${plataformaHtml(plataforma,p,b)}<p class="cr-source">${escLocal(origem?.fonte)} · ${escLocal(pagina||'localizador não disponível')}${origem?.fonteUrl?` · <a href="${escLocal(origem.fonteUrl)}" target="_blank" rel="noopener noreferrer">Documento oficial</a>`:''}</p><p class="cr-texto">${escLocal(t.texto)}</p>${m.leis.length?`<p><b>Lei/norma citada neste item:</b> ${escLocal(m.leis.join('; '))}</p>`:m.tipo?'':'<p>O item não numera uma lei específica. Estude primeiro os conceitos; consulte a norma pertinente quando aplicável.</p>'}${m.juris.length?`<p><b>Jurisprudência citada no item:</b> ${escLocal(m.juris.join('; '))}</p>`:m.tipo?'':'<p><b>Jurisprudência:</b> pesquise o assunto abaixo; este item não cita um precedente numerado.</p>'}<p><b>Termo de consulta:</b> ${escLocal(t.titulo)}</p><details class="cr-consulta-externa" ${plataforma?.total?'':'open'}><summary>${plataforma?.total?'Conferência complementar (opcional)':'Sem conteúdo interno específico: conferir nas fontes externas'}</summary><p>Use estas consultas para confirmar vigência, texto original ou jurisprudência depois de estudar o conteúdo da plataforma. Elas não são acórdãos ou materiais didáticos selecionados.</p><div class="cr-fontes">${links}</div></details><ol>${m.orientacao.map(s=>`<li>${escLocal(s)}</li>`).join('')}</ol></details>`;
  }
  function blocoHtml(p,b,ativo=false) {
    if(!b.disciplinaId)return `<article class="cr-bloco cr-revisao"><b>Revisão complementar · ${b.minutos} min</b><p>Revisar não substitui ler o assunto. A fila e o FSRS continuam independentes.</p></article>`;
    const feito=!!registros()[chave(p,b)]?.concluido;
    const disponiveis=disciplina(b.disciplinaId,p).topicos||[];
    if(ativo)return `<article class="cr-bloco cr-tarefa ${feito?'cr-feito':''}" data-cr-bloco="${b.id}"><small>${escLocal(b.nome)} · ${b.minutos} min${b.tipo==='revisita'?' · revisita':''}</small><h4>${escLocal(b.topico)}</h4>${selosHtml(b.objeto)}${acoesHtml(p,b)}<label class="cr-concluir cr-concluir-btn"><input type="checkbox" data-cr-concluir="${escLocal(chave(p,b))}" ${feito?'checked':''}> ${feito?'Assunto estudado':'Marcar como estudado'}</label>${liberaHtml(p,b)}${materialHtml(p,b,true)}</article>`;
    return `<article class="cr-bloco ${feito?'cr-feito':''}" data-cr-bloco="${b.id}"><small>${escLocal(b.nome)} · ${b.minutos} min${b.tipo==='revisita'?' · revisita após percorrer os assuntos':''}</small><h4>${escLocal(b.topico)}</h4>${selosHtml(b.objeto)}${resumoHtml(p,b)}${resumoRelacionado(conteudoRelacionado(p,b))}${materialHtml(p,b)}<label class="cr-concluir"><input type="checkbox" data-cr-concluir="${escLocal(chave(p,b))}" ${feito?'checked':''}> Estudei este assunto</label>${liberaHtml(p,b)}${ativo?'':`<label class="field cr-trocar"><span>Escolher outro assunto deste bloco</span><select data-cr-trocar="${b.id}">${disponiveis.filter(t=>t.id===b.topicoId||!registros()[motor().chaveTopico(p.conteudoId,b.disciplinaId,t.id)]?.concluido).map(t=>`<option value="${escLocal(t.id)}" ${t.id===b.topicoId?'selected':''}>${escLocal(t.titulo)}</option>`).join('')}</select></label>`}</article>`;
  }
  function semanaPreview(p,w=0) {
    if(!motor()||!unidades(p).length)return dias.map(([id,n])=>`<div class="cr-dia ${p.dias.includes(id)?'':'off'}"><b>${n}</b><small>${p.dias.includes(id)?minutosPorDia(p)+' min disponíveis':'dia livre'}</small>${p.dias.includes(id)?'<p>Escolha o edital de conteúdo para montar os assuntos.</p>':''}</div>`).join('');
    const a=motor().gerarAgenda(p,w);
    return a.dias.map(d=>`<div class="cr-dia ${d.minutos?'':'off'}"><b>${dias[d.dia-1][1]}</b><small>${d.minutos?`${d.minutos} min no dia · ${d.blocos.length} bloco(s)`:'dia livre'}</small>${d.blocos.map(b=>blocoHtml(p,b)).join('')}</div>`).join('');
  }
  function programaHtml(p) {
    const ds=unidades(p), escolhidas=new Set(p.subjects);
    if(!ds.length)return '<p class="hint">Selecione uma referência de conteúdo. O núcleo comum compara matérias, mas não atribui um programa genérico a todos os estados.</p>';
    const comPri=ds.some(d=>d.topicos.some(t=>t.prioridade));
    return (comPri?`<div class="cr-pri-escolha"><p class="hint">Cada assunto tem prioridade A (núcleo), B (recorrente) ou C (cauda longa). É hipótese editorial, não é dado da banca. O plano sempre começa pelos A de cada matéria.</p><div class="row"><button type="button" class="btn small" data-cr-pri="A">Só A</button><button type="button" class="btn small" data-cr-pri="AB">A e B</button><button type="button" class="btn small" data-cr-pri="ABC">Todos</button></div></div>`:'')+ds.filter(d=>escolhidas.has(d.id)).map(d=>`<details class="cr-programa"><summary>${escLocal(d.nome)} · ${d.topicos.length} assuntos</summary>${d.observacao?`<p class="hint">${escLocal(d.observacao)}</p>`:''}<div class="cr-assuntos">${d.topicos.map(t=>`<label data-cr-assunto-linha><input type="checkbox" data-cr-topico="${escLocal(t.id)}" data-cr-disc="${escLocal(d.id)}" ${!Object.hasOwn(p.topicosSelecionados,d.id)||p.topicosSelecionados[d.id].includes(t.id)?'checked':''}><span>${t.prioridade?`<b class="cr-pri cr-pri-${t.prioridade.toLowerCase()}">${t.prioridade}</b> `:''}${escLocal(t.titulo)} <small>· ${escLocal(/^\d+$/.test(t.pagina)?'p. '+t.pagina:t.pagina)}</small></span></label>`).join('')}</div></details>`).join('');
  }
  // ---- dias perdidos: o que passou sem ser estudado volta para os dias que faltam até a prova (motor: replanejar) ----
  const isoDia = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const dataCurta = iso => iso.slice(8,10)+'/'+iso.slice(5,7);
  const estudado = p => ref => !!registros()[`${p.conteudoId}:${ref}`]?.concluido;
  // data salva em Ajustes; sem ela (ou se já passou), a prevista no edital do plano
  function dataDaProva(p) { const hoje=isoDia(dataApp());return [globalOu(()=>provaDoEdital(p.conteudoId),S.ajustes.prova),globalOu(()=>PROVAS_PREVISTAS[p.conteudoId],'')].find(d=>d&&d>hoje)||''; }
  const opcoesReplano = p => ({hoje:isoDia(dataApp()),prova:dataDaProva(p),feito:estudado(p)});
  const replanejavel = p => !!(p.ativo&&p.v===2&&p.conteudoId&&motor()&&unidades(p).length);
  const atrasadosDo = p => replanejavel(p)?motor().atrasados(p,isoDia(dataApp()),estudado(p)):[];
  const nAssuntos = n => `${n} ${n===1?'assunto':'assuntos'}`;
  const vagasDoPlano = p => JSON.stringify([p.horasSemana,p.dias,p.blocoMin,p.revisaoMin||0,p.subjects,p.pesos,p.topicosSelecionados||{}]);
  // horas, dias, matérias ou pesos mudaram num plano replanejado: a fila é refeita a partir de hoje
  function comReplano(p,salvo) {
    if(!p.replano||!salvo.replano||vagasDoPlano(p)===vagasDoPlano(salvo))return p;
    const r=motor().replanejar(p,{...opcoesReplano(p),anterior:salvo});if(r)return r.plano;
    const {replano,...resto}=p;return resto;
  }
  function foraHtml(p,refs) {
    const por=new Map();for(const ref of refs){const [d,t]=ref.split(':');if(!por.has(d))por.set(d,[]);por.get(d).push(t);}
    return `<details class="cr-fora"><summary>Ver os assuntos sem dia</summary>${[...por].map(([id,ts])=>{const d=disciplina(id,p);return `<p><b>${escLocal(d.nome)} · ${ts.length}</b></p><ul>${ts.map(t=>`<li data-cr-fora>${escLocal(d.topicos.find(x=>x.id===t)?.titulo||t)}</li>`).join('')}</ul>`;}).join('')}</details>`;
  }
  function replanoHtml(p) {
    if(!replanejavel(p))return '';
    const o=opcoesReplano(p),n=atrasadosDo(p).length,r=motor().replanejar(p,o),vespera=o.prova?dataCurta(r?.plano.replano.ate||o.prova):'';
    const semDia=p.replano?motor().semData(p,o.feito):[],refeito=p.replano&&o.hoje<=p.replano.ate;
    const partes=[`<div class="ph"><h3>Dias perdidos</h3><span class="count">${n?`${nAssuntos(n)} ${n===1?'atrasado':'atrasados'}`:'Nenhum assunto atrasado'}</span></div>`];
    if(refeito)partes.push(`<p class="hint">Plano refeito em ${dataCurta(p.replano.em)}: ${semDia.length?'os assuntos que cabem':'os assuntos pendentes'} estão distribuídos até ${dataCurta(p.replano.ate)}. O que você já estudou não mudou.</p>`);
    // depois de replanejar vale o plano em vigor; antes, a previsão do que vai acontecer
    const fora=refeito?semDia:r?r.fora:[];
    if(!r)partes.push(`<p class="hint">${o.prova?'Não há dia de estudo livre até a prova para redistribuir.':'Informe a data da prova em Ajustes para redistribuir os assuntos até ela.'}</p>`);
    else if(!refeito&&r.pendentes)partes.push(`<p class="hint">Ao replanejar, ${r.fora.length?`${r.pendentes-r.fora.length} dos ${r.pendentes} assuntos que faltam entram`:r.pendentes===1?'o assunto que falta entra':`os ${r.pendentes} assuntos que faltam entram`} nos dias de estudo até ${vespera}, conforme o peso de cada matéria. O que você já estudou não muda.</p>`);
    if(fora.length){const h=motor().horasParaCaber(p,o);partes.push(`<div class="cr-aviso"><b>${nAssuntos(fora.length)} não ${fora.length===1?'cabe':'cabem'} até ${vespera||dataCurta(p.replano.ate)}.</b><p>${h?`Para caber tudo, reserve cerca de ${String(h).replace('.',',')} h por semana (hoje são ${String(p.horasSemana).replace('.',',')} h).`:'Nem com mais horas nos dias marcados cabe tudo: acrescente dias de estudo ou desmarque assuntos.'} Dentro de cada matéria, entram primeiro os assuntos ${unidades(p).some(d=>d.topicos.some(t=>t.prioridade))?'de prioridade A, depois B e C':'que vêm antes no edital'}.</p>${foraHtml(p,fora)}</div>`);}
    const botoes=[r&&r.pendentes?`<button type="button" class="btn ${n?'primary':'small'}" id="crReplanejar">${refeito?'Replanejar de novo':'Replanejar até a prova'}</button>`:'',o.prova?'':'<button type="button" class="btn small" id="crDataProva">Informar a data da prova</button>',p.replano?'<button type="button" class="btn small ghost" id="crReplanoDesfazer">Voltar ao rodízio comum</button>':''].join('');
    return partes.join('')+(botoes?`<div class="row">${botoes}</div>`:'');
  }
  function renderCronograma() {
    const salvo=planoAtual();if(!S.cronogramaDraft)S.cronogramaDraft=prepararDraft(planoAtual());
    const draft=S.cronogramaDraft, source=programas()[draft.conteudoId], ds=unidades(draft);
    const offered=ds.length?ds.map(d=>d.id):DISCIPLINAS_EDITAIS.map(d=>d.id);
    const selected=draft.subjects.filter(id=>offered.includes(id));draft.subjects=selected;draft.topicosSelecionados=draft.topicosSelecionados||{};
    let w=semanaAtual(draft);
    const opcoes=selecionado=>EDITAIS_DPE.map(e=>`<option value="${e.id}" ${e.id===selecionado?'selected':''}>${escLocal(e.nome)}</option>`).join('');
    $('#main').innerHTML=`<button class="btn small ghost cr-back" id="crBack">← Hoje</button><section class="cr-hero"><span class="cr-eyebrow">Do edital ao estudo</span><h2>Seu cronograma por assuntos</h2><p>Escolha conteúdo, horas e dias. Estude um assunto de cada vez, com rodízio de disciplinas, lei e jurisprudência. Cartões ficam como revisão complementar.</p>${salvo.ativo?`<div class="cr-status"><b>Plano ativo</b><span>${resumoPlano(salvo)}</span></div>${salvo.v!==2?'<p class="hint">Seu plano anterior permanece salvo. Ative esta versão para trocar a prévia repetitiva por assuntos.</p>':''}`:''}</section>${replanejavel(salvo)?'<section class="panel cr-replano" id="crReplano" role="status"></section>':''}${planosHtml(salvo)}${duasHtml(salvo)}
    <form class="cr-form" id="crForm"><section class="panel"><div class="ph"><h3>1. Conteúdo de referência</h3><span class="count">${EDITAIS_DPE.length} editais</span></div><label class="field"><span>Referência para disciplinas e pesos</span><select id="crEdital"><option value="comum" ${draft.editalId==='comum'?'selected':''}>Núcleo comum dos editais</option>${opcoes(draft.editalId)}</select></label><label class="field"><span>Programa que fornece os assuntos</span><select id="crConteudo"><option value="">Escolha o edital de conteúdo</option>${opcoes(draft.conteudoId)}</select><small class="hint">Use o programa da sua prova. No núcleo comum, você escolhe de qual edital serão os assuntos; não misturamos conteúdos locais.</small></label>${source?`<p class="hint">${escLocal(source.fonte)} · ${ds.length} rubricas · ${ds.reduce((n,d)=>n+d.topicos.length,0)} assuntos${source.fonteUrl?` · <a href="${escLocal(source.fonteUrl)}" target="_blank" rel="noopener noreferrer">Fonte oficial complementar</a>`:''}${planoSeguro(source.plano)?` · <a class="cr-plano" href="${escLocal(source.plano)}" target="_blank" rel="noopener">Plano estratégico deste edital</a>`:''}</p>`:''}</section>
    <section class="panel"><div class="ph"><h3>2. Tempo que cabe na semana</h3></div><div class="cr-grid"><label class="field"><span>Horas por semana</span><input id="crHoras" type="number" min="1" max="60" step="0.5" required value="${draft.horasSemana}"></label><label class="field"><span>Bloco preferido (min)</span><input id="crBloco" type="number" min="15" max="180" step="5" required value="${draft.blocoMin}"><small class="hint">Restos pequenos são incorporados ao bloco, não viram sessões de 3 minutos.</small></label></div><fieldset class="field cr-days"><legend>Dias de estudo</legend><div>${dias.map(([id,n])=>`<label><input type="checkbox" data-cr-dia="${id}" ${draft.dias.includes(id)?'checked':''}> ${n}</label>`).join('')}</div></fieldset><label class="field"><span>Revisão complementar por dia (min)</span><input type="number" id="crRevisao" min="0" max="60" step="5" value="${draft.revisaoMin}"><small class="hint">Opcional. Este tempo sai do orçamento acima; não é uma carga extra. Zero mantém suas preferências atuais de cartões.</small></label></section>
    <section class="panel"><div class="ph"><h3>3. Disciplinas e assuntos</h3><span class="count" id="crSelecionadas">${selected.length} selecionadas</span></div><div class="row"><button type="button" class="btn small" id="crTodos">Selecionar todas do programa</button><button type="button" class="btn small" id="crComuns">Apenas núcleo comum</button></div><div class="cr-subjects">${offered.map(id=>{const d=disciplina(id,draft);return `<label class="cr-subject"><input type="checkbox" data-cr-subject="${escLocal(id)}" ${selected.includes(id)?'checked':''}><span><b>${escLocal(d.nome)}</b><small>${ds.length?d.topicos.length+' assuntos no programa':escLocal(d.cobertura)}</small></span></label>`;}).join('')}</div><p class="hint">Disciplinas sem cartões também entram. Títulos combinados mantêm os assuntos completos do edital.</p><label class="field"><span>Buscar assunto no programa</span><input id="crBuscaAssunto" type="search" placeholder="Ex.: alimentos, execução, português"></label><div id="crPrograma">${programaHtml(draft)}</div></section>
    <section class="panel"><div class="ph"><h3>4. Prioridade dos blocos</h3><div class="row"><button type="button" class="btn small primary" id="crSugerir">Sugerir pelo edital</button><button type="button" class="btn small" id="crIgual">Dividir igualmente</button></div></div><div id="crPesos">${distribuicaoHtml(selected,draft.pesos,draft)}</div><p id="crTotal" class="hint" role="status" aria-live="polite"></p><div id="crMetodo" class="hint">${metodoHtml(draft.editalId,selected,draft.pesosModo)}</div></section>
    <section class="panel"><div class="ph"><h3>Seu ciclo de estudo</h3><span class="count" id="crPrevResumo"></span></div><div class="row cr-semanas"><button type="button" class="btn small" id="crSemanaAnterior">← Semana</button><b id="crSemanaNumero"></b><button type="button" class="btn small" id="crSemanaProxima">Semana →</button></div><p id="crCicloInfo" class="hint" role="status"></p><div class="cr-week" id="crSemana">${semanaPreview(draft,w)}</div><p id="crFuturas" class="hint"></p><div class="cr-apply"><label><input type="checkbox" id="crAplicar" ${draft.aplicarMetas!==false?'checked':''}> Acompanhar os assuntos nas metas da tela Hoje</label><small>Concluir assuntos é uma meta diferente de responder cartões. Só a revisão complementar, se escolhida, ajusta tempo e meta de cartões; o FSRS não muda.</small></div><div class="row"><button class="btn primary" type="submit">Salvar e ativar cronograma</button>${salvo.ativo?'<button class="btn" type="button" id="crPausar">Pausar plano</button>':''}</div><p id="crMsg" class="count" role="status"></p></section></form><section class="cr-note"><b>Uma coisa de cada vez</b><p>Um assunto extenso pode ocupar mais de um bloco. Você pode escolher outro assunto na agenda e retomar o anterior. Registrar estudo não significa domínio; use recuperação ativa e revisões depois.</p>${source?.lacunas?.length?`<details><summary>Observações da fonte</summary>${source.lacunas.map(s=>`<p>${escLocal(s)}</p>`).join('')}</details>`:''}</section>`;
    const ids=()=>[...document.querySelectorAll('[data-cr-subject]:checked')].map(x=>x.dataset.crSubject);
    const capturar=()=>{draft.horasSemana=Number($('#crHoras').value);draft.blocoMin=Number($('#crBloco').value);draft.dias=[...document.querySelectorAll('[data-cr-dia]:checked')].map(x=>+x.dataset.crDia);draft.revisaoMin=Number($('#crRevisao').value)||0;draft.aplicarMetas=$('#crAplicar').checked;};
    const lerCampos=()=>{let valido=true;const pesos={};for(const f of document.querySelectorAll('[data-cr-peso]')){const n=lerPercentual(f.value),erro=!Number.isFinite(n);f.setCustomValidity(erro?'Digite de 0 a 100, até duas casas (ex.: 7,69).':'');f.setAttribute('aria-invalid',String(erro));valido=valido&&!erro;pesos[f.dataset.crPeso]=n;}return{pesos,valido};};
    const previa=()=>{capturar();const l=lerCampos();draft.subjects=ids();$('#crSelecionadas').textContent=`${draft.subjects.length} selecionadas`;$('#crTotal').textContent=!l.valido?'Confira os percentuais.':`Total: ${fmt(somaPesos(l.pesos))}%`;if(!l.valido)return;draft.pesos=l.pesos;
      const p=comReplano({...draft,pesos:normalizarPercentuais(draft.subjects,draft.pesos)},planoAtual()),a=motor()?.gerarAgenda(p,w);$('#crSemana').innerHTML=semanaPreview(p,w);bindBiblioteca($('#crSemana'));$('#crSemanaNumero').textContent=`Semana ${w+1}`;$('#crSemanaAnterior').disabled=w===0;$('#crSemanaProxima').disabled=w===51;$('#crPrevResumo').textContent=`${Math.round(p.horasSemana*60)} min na semana`;
      $('#crCicloInfo').textContent=!ds.length?'Escolha o edital de conteúdo.':a.naoAlocado?'Há tempo sem assunto selecionado. Confira disciplinas, percentuais e tópicos.':`${a.totalConteudoMin} min de conteúdo + ${a.totalRevisaoMin} min de revisão. Rodízio de aproximadamente ${a.cicloSemanas} semana(s). Percentuais são prioridade aproximada, ajustada a blocos úteis.`;
      $('#crFuturas').textContent=a?.proximas.length?'Outras matérias entram nas próximas semanas do ciclo: '+a.proximas.map(id=>disciplina(id,p).nome).join('; ')+'.':a?.fora.length?'Fora da agenda por 0% ou nenhum assunto marcado: '+a.fora.map(id=>disciplina(id,p).nome).join('; ')+'.':'';
    };
    const preencher=(pesos,modo)=>{draft.pesos=pesos;draft.pesosModo=modo;const campos=[...document.querySelectorAll('[data-cr-peso]')],s=ids();if(campos.length===s.length&&campos.every((f,i)=>f.dataset.crPeso===s[i]))campos.forEach(f=>f.value=fmt(pesos[f.dataset.crPeso]));else $('#crPesos').innerHTML=distribuicaoHtml(s,pesos,draft);$('#crMetodo').innerHTML=metodoHtml(draft.editalId,s,modo);previa();};
    const trocarConteudo=(id,pesoId)=>{capturar();draft.conteudoId=id;if(pesoId)draft.editalId=pesoId;const d=unidades(draft);draft.subjects=d.filter(x=>draft.editalId!=='comum'||x.canonicais.some(c=>CORE.includes(c))).map(x=>x.id);draft.pesos=sugerirPesos(draft.editalId,draft.subjects);draft.pesosModo='edital';draft.topicosSelecionados={};draft.escolhas={};delete draft.replano;draft.inicio=inicioSemana();renderCronograma();};
    // o replanejamento vale para o plano salvo; o que estiver em edição no formulário continua lá
    const gravarReplano=plano=>{S.ajustes.cronograma=JSON.parse(JSON.stringify({...plano,atualizadoEm:Date.now()}));queue('ajustes');capturar();draft.inicio=plano.inicio;draft.escolhas={...plano.escolhas};if(plano.replano)draft.replano=JSON.parse(JSON.stringify(plano.replano));else delete draft.replano;w=semanaAtual(draft);previa();pintarReplano();};
    const pintarReplano=()=>{const box=$('#crReplano');if(!box)return;const p=planoAtual();box.innerHTML=replanoHtml(p);
      $('#crReplanejar')?.addEventListener('click',()=>{const r=motor().replanejar(p,opcoesReplano(p));if(!r)return;gravarReplano(r.plano);if(typeof toast==='function')toast(`${nAssuntos(r.pendentes-r.fora.length)} ${r.pendentes-r.fora.length===1?'redistribuído':'redistribuídos'} até ${dataCurta(r.plano.replano.ate)}.`);});
      $('#crReplanoDesfazer')?.addEventListener('click',()=>{const {replano,...resto}=p;gravarReplano(resto);});
      $('#crDataProva')?.addEventListener('click',()=>go('ajustes'));};
    bindDuas();
    document.querySelectorAll('[data-cr-retomar]').forEach(b=>b.onclick=()=>{if(!retomarPlano(b.dataset.crRetomar))return;if(typeof toast==='function')toast('Plano trocado. O outro continua guardado.');renderCronograma();});
    $('#crBack').onclick=()=>{delete S.cronogramaDraft;go('hoje');};
    $('#crEdital').onchange=e=>trocarConteudo(e.target.value==='comum'?draft.conteudoId:e.target.value,e.target.value);
    $('#crConteudo').onchange=e=>trocarConteudo(e.target.value);
    const trocarSelecao=()=>{draft.subjects=ids();$('#crPrograma').innerHTML=programaHtml(draft);preencher(sugerirPesos(draft.editalId,draft.subjects),'edital');};
    document.querySelectorAll('[data-cr-subject]').forEach(f=>f.onchange=trocarSelecao);
    $('#crTodos').onclick=()=>{document.querySelectorAll('[data-cr-subject]').forEach(f=>f.checked=true);trocarSelecao();};
    $('#crComuns').onclick=()=>{document.querySelectorAll('[data-cr-subject]').forEach(f=>f.checked=(disciplina(f.dataset.crSubject,draft).canonicais||[f.dataset.crSubject]).some(id=>CORE.includes(id)));trocarSelecao();};
    $('#crSugerir').onclick=()=>preencher(sugerirPesos(draft.editalId,ids()),'edital');$('#crIgual').onclick=()=>preencher(pesosIguais(ids()),'igual');
    $('#crSemanaAnterior').onclick=()=>{w=Math.max(0,w-1);previa();};$('#crSemanaProxima').onclick=()=>{w=Math.min(51,w+1);previa();};
    $('#crBuscaAssunto').oninput=e=>{const q=normLocal(e.target.value);document.querySelectorAll('[data-cr-assunto-linha]').forEach(l=>l.hidden=!normLocal(l.textContent).includes(q));if(q)document.querySelectorAll('.cr-programa').forEach(d=>d.open=!!d.querySelector('[data-cr-assunto-linha]:not([hidden])'));};
    $('#crPrograma').addEventListener('click',e=>{const b=e.target.closest('[data-cr-pri]');if(!b)return;
      for(const d of ds)draft.topicosSelecionados[d.id]=d.topicos.filter(t=>b.dataset.crPri.includes(t.prioridade||'A')).map(t=>t.id);
      if(b.dataset.crPri==='ABC')draft.topicosSelecionados={};$('#crPrograma').innerHTML=programaHtml(draft);previa();});
    $('#crForm').addEventListener('input',e=>{if(e.target.id!=='crBuscaAssunto'&&!e.target.matches('[data-cr-trocar],[data-cr-concluir]'))previa();});
    $('#crForm').addEventListener('change',e=>{const f=e.target;
      if(f.matches('[data-cr-topico]')){const id=f.dataset.crDisc;draft.topicosSelecionados[id]=[...document.querySelectorAll('[data-cr-topico]')].filter(x=>x.dataset.crDisc===id&&x.checked).map(x=>x.dataset.crTopico);previa();return;}
      if(f.matches('[data-cr-trocar]')){draft.escolhas[f.dataset.crTrocar]=f.value;previa();return;}
      if(f.matches('[data-cr-concluir]')){registrarEstudo(f.dataset.crConcluir,f.checked);previa();pintarReplano();return;}
      if(!f.matches('[data-cr-peso]'))return previa();const l=lerCampos();if(!l.valido)return previa();const fixo=f.dataset.crPeso,cent=Math.round(l.pesos[fixo]*100),outros=ids().filter(id=>id!==fixo);const pesos=normalizarPercentuais(outros,l.pesos,10000-cent);pesos[fixo]=outros.length?cent/100:100;preencher(pesos,'manual');
    });
    $('#crPausar')?.addEventListener('click',()=>{S.ajustes.cronograma={...salvo,ativo:false,atualizadoEm:Date.now()};queue('ajustes');delete S.cronogramaDraft;renderCronograma();});
    $('#crForm').onsubmit=e=>{e.preventDefault();capturar();const l=lerCampos(),s=ids();const msg=t=>$('#crMsg').textContent=t;
      if(!programas()[draft.conteudoId])return msg('Escolha o edital que fornece os assuntos.');if(!s.length)return msg('Escolha ao menos uma disciplina.');if(!l.valido||somaPesos(l.pesos)<=0)return msg('Informe percentuais válidos e reserve tempo para uma disciplina.');if(!$('#crForm').reportValidity())return;if(!draft.dias.length)return msg('Escolha ao menos um dia.');if(draft.horasSemana*60/draft.dias.length>720)return msg('Distribua as horas em mais dias: limite de 12 horas por dia.');if(draft.horasSemana*60/draft.dias.length<15)return msg('Reduza os dias ou aumente o tempo: reserve pelo menos 15 minutos por dia de estudo.');
      const emVigor=planoAtual(),inicio=draft.inicio||inicioSemana(),continua=emVigor.ativo&&emVigor.conteudoId===draft.conteudoId&&emVigor.inicio===inicio;
      const next=comReplano({...draft,v:2,ativo:true,subjects:s,pesos:normalizarPercentuais(s,l.pesos),inicio,desdeDia:continua?emVigor.desdeDia:isoDia(dataApp()),atualizadoEm:Date.now()},emVigor);
      if(next.revisaoMin>Math.max(0,Math.floor(next.horasSemana*60/next.dias.length)-15))return msg('A revisão não cabe neste orçamento. Reduza a revisão ou aumente as horas, mantendo ao menos 15 minutos de conteúdo por dia.');
      const a=motor().gerarAgenda(next);if(!a.totalConteudoMin||a.naoAlocado)return msg('Marque assuntos e confira disciplinas com percentual positivo.');
      gravarPlano(next);
      if(next.aplicarMetas&&next.revisaoMin>0){const minRev=Math.min(...a.dias.filter(d=>d.minutos).map(d=>d.revisaoMin));S.ajustes.minutos=minRev;S.ajustes.metaDiaria=clamp(Math.round(minRev/4),5,50);const linked=disciplinasDoBaralho(s);if(linked.length)S.ajustes.disciplinas=linked.length===(DECK.disciplinas||[]).length?null:linked;}
      queue('ajustes');delete S.cronogramaDraft;msg('Cronograma por assuntos salvo. A revisão permanece separada.');setTimeout(()=>go('hoje'),550);
    };
    previa();pintarReplano();
  }
  function atrasoHtml(p) { const n=atrasadosDo(p).length;return n?`<div class="cr-atraso" id="crAtraso"><span><b>${nAssuntos(n)} ${n===1?'atrasado':'atrasados'}.</b> Redistribua até a prova sem perder o que já estudou.</span><button type="button" class="btn small" id="crIrReplano">Replanejar</button></div>`:''; }
  function hojeCard() {
    const p=planoAtual();if(!p.ativo)return '<section class="panel cr-today" id="cronogramaHoje"><div><b>Seu edital, por assuntos</b><p>Monte blocos de conteúdo com materiais e revisão opcional.</p></div><button class="btn primary small" id="goCronograma">Montar cronograma</button></section>';
    if(p.v!==2||!p.conteudoId||!motor())return '<section class="panel cr-today" id="cronogramaHoje"><div><b>Cronograma ativo · versão anterior preservada</b><p>Escolha o programa de conteúdo para passar a estudar por assuntos.</p></div><button class="btn small" id="goCronograma">Atualizar cronograma</button></section>';
    const a=motor().gerarAgenda(p,semanaAtual(p)),dia=a.dias[(dataApp().getDay()||7)-1],bs=[...new Map(dia.blocos.filter(b=>b.disciplinaId).map(b=>[chave(p,b),b])).values()],feitos=bs.filter(b=>registros()[chave(p,b)]?.concluido).length;
    return `<section class="panel cr-today cr-hoje-conteudo" id="cronogramaHoje"><div><span class="cr-eyebrow">Cronograma ativo · assuntos de hoje</span><b>${resumoPlano(p)}</b><p>${dia.minutos?`${feitos}/${bs.length} assuntos registrados · ${dia.conteudoMin} min de conteúdo · ${dia.revisaoMin} min de revisão`:'Dia livre. Seu ciclo continua no próximo dia escolhido, sem dívida de cartões.'}</p><small>Conclusão registrada não é medida de domínio.</small></div><button class="btn small" id="goCronograma">Editar cronograma</button>${atrasoHtml(p)}${p.aplicarMetas!==false?`<div class="cr-hoje-blocos">${dia.blocos.map(b=>blocoHtml(p,b,true)).join('')}</div>`:''}</section>`;
  }
  function bindHoje() { $('#goCronograma')?.addEventListener('click',()=>go('cronograma'));$('#crIrReplano')?.addEventListener('click',()=>go('cronograma'));bindBiblioteca($('#cronogramaHoje')||document);$('#cronogramaHoje')?.addEventListener('change',e=>{if(!e.target.matches('[data-cr-concluir]'))return;registrarEstudo(e.target.dataset.crConcluir,e.target.checked);renderHoje();}); }
  function instalar() {
    if(window.__cronogramaInstalado)return;window.__cronogramaInstalado=true;window.renderCronograma=renderCronograma;
    if(typeof mesclar==='function'){const anterior=mesclar;mesclar=function(L,R){const out=anterior.apply(this,arguments),l=L.ajustes?.cronogramaProgresso||{},r=R.ajustes?.cronogramaProgresso||{},merged={};for(const k of new Set([...Object.keys(l),...Object.keys(r)])){const a=l[k],b=r[k];merged[k]=!a?b:!b?a:(b.em||0)>(a.em||0)?b:a;}out.ajustes.cronogramaProgresso=merged;
      // planos guardados nos dois aparelhos: vale o mais recente de cada edital; o que está em uso não fica também guardado
      const lg=L.ajustes?.cronogramasGuardados||{},rg=R.ajustes?.cronogramasGuardados||{};
      if(Object.keys(lg).length||Object.keys(rg).length){const g={...lg};for(const k of Object.keys(rg))if(!g[k]||(rg[k].atualizadoEm||0)>(g[k].atualizadoEm||0))g[k]=rg[k];
        for(const c of [L.ajustes?.cronograma,R.ajustes?.cronograma])if(c?.v===2&&c.conteudoId&&c.conteudoId!==out.ajustes.cronograma?.conteudoId&&(!g[c.conteudoId]||(c.atualizadoEm||0)>(g[c.conteudoId].atualizadoEm||0)))g[c.conteudoId]=c;
        delete g[out.ajustes.cronograma?.conteudoId];out.ajustes.cronogramasGuardados=g;}
      return out;};}
    const antesHoje=renderHoje;renderHoje=function(){const r=antesHoje.apply(this,arguments),hero=$('#main .hero'),grade=$('#main .rd-dashboard');if(hero&&!$('#cronogramaHoje'))(grade||hero).insertAdjacentHTML(grade?'beforebegin':'afterend',hojeCard());bindHoje();return r;};
    const antesAjustes=renderAjustes;renderAjustes=function(){const r=antesAjustes.apply(this,arguments);if(!$('#ajCronograma')){{const crT=$('#main > h2');crT?crT.insertAdjacentHTML('afterend','<section class="panel cr-aj" id="ajCronograma"><div><b>Planejamento por assuntos do edital</b><p>Conteúdo, materiais e rodízio; revisão é complementar.</p></div><button class="btn small" id="ajCrGo">Abrir cronograma</button></section>'):$('#main').insertAdjacentHTML('afterbegin','<section class="panel cr-aj" id="ajCronograma"><div><b>Planejamento por assuntos do edital</b><p>Conteúdo, materiais e rodízio; revisão é complementar.</p></div><button class="btn small" id="ajCrGo">Abrir cronograma</button></section>');}$('#ajCrGo').onclick=()=>go('cronograma');}return r;};
  }
  // Plano em um toque (Hoje): edital, horas por semana e dias. Todos os assuntos, pesos sugeridos pelo edital e metas de
  // revisão como estão; o formulário do Cronograma continua valendo para quem quiser ajustar.
  // Mais de um concurso: ao ativar o plano de outro edital, o anterior fica guardado inteiro e volta com um toque.
  // O que foi marcado como estudado é por edital (cronogramaProgresso) e nunca muda na troca.
  const guardados = () => S.ajustes.cronogramasGuardados || {};
  function gravarPlano(novo) {
    const atual=S.ajustes.cronograma, out={...guardados()};
    if(atual&&atual.v===2&&atual.conteudoId&&atual.conteudoId!==novo.conteudoId)out[atual.conteudoId]=JSON.parse(JSON.stringify(atual));
    delete out[novo.conteudoId];S.ajustes.cronogramasGuardados=out;S.ajustes.cronograma=JSON.parse(JSON.stringify(novo));
  }
  function retomarPlano(id) {
    const p=guardados()[id];if(!p||!programas()[id])return false;
    gravarPlano({...p,ativo:true,atualizadoEm:Date.now()});queue('ajustes');delete S.cronogramaDraft;return true;
  }
  function planosHtml(salvo) {
    const outros=Object.entries(guardados()).filter(([id])=>programas()[id]&&id!==salvo.conteudoId);if(!outros.length)return '';
    const feitos=id=>Object.entries(registros()).filter(([k,v])=>k.startsWith(id+':')&&v?.concluido).length;
    return `<section class="panel cr-planos" id="crPlanos"><div class="ph"><h3>Seus outros planos</h3></div><p class="hint">Trocar de plano não apaga nada: horas, pesos e assuntos estudados de cada concurso ficam guardados.</p>${outros.map(([id,p])=>`<div class="cr-plano-guardado"><div><b>${escLocal(editalSelecionado({editalId:id})?.nome||id)}</b><small>${String(p.horasSemana).replace('.',',')} h/semana · ${nAssuntos(feitos(id))} ${feitos(id)===1?'estudado':'estudados'}</small></div><button type="button" class="btn small" data-cr-retomar="${escLocal(id)}">Estudar por este</button></div>`).join('')}</section>`;
  }
  // Duas provas ao mesmo tempo: o plano principal fica com a maior parte dos dias; o segundo, com os dias dele e só com os
  // assuntos que o principal não cobre (se o edital tem prioridade, só os A). Pesos e progresso de cada plano são mantidos.
  const DUAS = ['rn-2026','dpu-2026'];
  const provaFutura = id => { const d=globalOu(()=>provaDoEdital(id),'')||globalOu(()=>PROVAS_PREVISTAS[id],'');return !!d&&d>isoDia(dataApp()); };
  function assuntosProprios(id, principal) {
    const cobre=new Set((programas()[principal]?.disciplinas||[]).flatMap(d=>d.topicos.flatMap(t=>t.equiv||[]))),out={};
    for(const d of programas()[id]?.disciplinas||[])out[d.id]=d.topicos.filter(t=>(t.prioridade||'A')==='A'&&!cobre.has(`${id}:${d.id}:${t.id}`)&&!(t.equiv||[]).some(r=>r.startsWith(principal+':'))).map(t=>t.id);
    return out;
  }
  function planoDuplo({principal, segundo, horasDia=3, diasSegundo=[], revisaoMin=0}) {
    const horas=Number(horasDia),rev=Math.max(0,Number(revisaoMin)||0),ds=normalizarDias(diasSegundo),dp=[1,2,3,4,5,6,7].filter(d=>!ds.includes(d));
    if(!motor()||principal===segundo||![principal,segundo].every(id=>programas()[id]))return {ok:false,msg:'Escolha duas provas diferentes.'};
    if(!(diasSegundo||[]).length||!dp.length)return {ok:false,msg:'Deixe ao menos um dia para cada prova.'};
    if(!(horas>=1&&horas<=12)||rev>horas*60-15)return {ok:false,msg:'Confira as horas por dia e o tempo de revisão.'};
    const montar=(id,dias,selecao)=>{
      const atual=[S.ajustes.cronograma,guardados()[id]].find(p=>p?.v===2&&p.conteudoId===id),base=atual||prepararDraft({...novoPlano(id),pesosModo:'edital'});
      const p={...JSON.parse(JSON.stringify(base)),v:2,ativo:true,horasSemana:horas*dias.length,dias,revisaoMin:rev,inicio:base.inicio||inicioSemana(),desdeDia:atual?base.desdeDia:isoDia(dataApp()),atualizadoEm:Date.now()};
      if(selecao){p.topicosSelecionados=selecao;p.subjects=unidades(p).map(d=>d.id).filter(x=>selecao[x]?.length);if(!atual)p.pesos=base.pesos;}
      p.pesos=normalizarPercentuais(p.subjects,p.pesos);
      const r=motor().replanejar(p,{...opcoesReplano(p),...(atual?{anterior:atual}:{})});
      return {plano:r?r.plano:p,fora:r?r.fora.length:0,total:r?r.pendentes:0};
    };
    const b=montar(segundo,ds,assuntosProprios(segundo,principal)),a=montar(principal,dp);
    const segundoHoje=ds.includes(dataApp().getDay()||7);
    for(const x of segundoHoje?[a,b]:[b,a])gravarPlano(x.plano);
    queue('ajustes');delete S.cronogramaDraft;
    return {ok:true,principal:{total:a.total,fora:a.fora},segundo:{total:b.total,fora:b.fora}};
  }
  // o plano em uso não tem estudo hoje e outro plano guardado tem: o Hoje oferece a troca
  function planoDoDia() {
    const d=dataApp().getDay()||7,p=planoAtual();if(!p.ativo||p.dias.includes(d))return null;
    const id=Object.keys(guardados()).find(k=>programas()[k]&&guardados()[k].dias?.includes(d)&&provaFutura(k));
    return id?{id,nome:(editalSelecionado({editalId:id})?.nome||id).split(' · ')[0]}:null;
  }
  function duasHtml(salvo) {
    if(!DUAS.every(id=>programas()[id]&&provaFutura(id)))return '';
    const g=guardados(),tem=id=>salvo.conteudoId===id||!!g[id],aberto=tem('dpu-2026')&&!tem('rn-2026')||tem('rn-2026')&&!tem('dpu-2026');
    const nome=id=>escLocal((editalSelecionado({editalId:id})?.nome||id).split(' · ')[0]);
    return `<section class="panel cr-duas" id="crDuas"><details ${aberto&&salvo.conteudoId==='dpu-2026'?'open':''}><summary>Vai fazer a DPE/RN e a DPU? Dividir a semana</summary>
      <p class="hint">A prova principal fica com os outros dias da semana. Nos dias da segunda, entram só os assuntos que a principal não cobre (na DPU, só os de prioridade A). O que você já estudou e os pesos de cada matéria não mudam.</p>
      <div class="cr-grid"><label class="field"><span>Prova principal</span><select id="crDuasFoco">${DUAS.map(id=>`<option value="${id}">${nome(id)}</option>`).join('')}</select></label>
      <label class="field"><span>Horas por dia</span><input id="crDuasHoras" type="number" min="1" max="12" step="0.5" value="3"></label>
      <label class="field"><span>Desse tempo, revisão por dia (minutos)</span><input id="crDuasRev" type="number" min="0" max="120" step="5" value="20"></label></div>
      <div class="cr-duas-dias" role="group" aria-label="Dias da segunda prova"><span>Dias da segunda prova</span>${dias.map(([n,t])=>`<label><input type="checkbox" data-cr-duas-dia="${n}" ${n===2||n===6?'checked':''}> ${t}</label>`).join('')}</div>
      <button type="button" class="btn primary" id="crDuasMontar">Montar os dois planos</button><p class="hint" id="crDuasMsg" role="status"></p></details></section>`;
  }
  function bindDuas() {
    $('#crDuasMontar')?.addEventListener('click',()=>{
      const principal=$('#crDuasFoco').value,segundo=DUAS.find(x=>x!==principal);
      const r=planoDuplo({principal,segundo,horasDia:$('#crDuasHoras').value,revisaoMin:$('#crDuasRev').value,diasSegundo:[...document.querySelectorAll('[data-cr-duas-dia]:checked')].map(x=>Number(x.dataset.crDuasDia))});
      if(!r.ok){$('#crDuasMsg').textContent=r.msg;return;}
      renderCronograma();if(typeof toast==='function')toast('Dois planos montados. O Hoje avisa quando for dia da outra prova.');
    });
  }
  function planoRapido(editalId, o={}) {
    if(!programas()[editalId]||!motor())return {ok:false,msg:'Este edital não tem o programa no catálogo.'};
    const d=prepararDraft({...novoPlano(editalId),horasSemana:clamp(Number(o.horasSemana)||15,1,60),dias:normalizarDias(o.dias),pesosModo:'edital'});
    const next={...d,v:2,ativo:true,pesos:normalizarPercentuais(d.subjects,d.pesos),inicio:inicioSemana(),desdeDia:isoDia(dataApp()),atualizadoEm:Date.now()};
    if(next.horasSemana*60/next.dias.length<15)return {ok:false,msg:'Reserve pelo menos 15 minutos por dia de estudo.'};
    if(next.horasSemana*60/next.dias.length>720)return {ok:false,msg:'Distribua as horas em mais dias: o limite é de 12 horas por dia.'};
    const a=motor().gerarAgenda(next);if(!a.totalConteudoMin||a.naoAlocado)return {ok:false,msg:'Não foi possível distribuir os assuntos neste tempo.'};
    gravarPlano(next);queue('ajustes');delete S.cronogramaDraft;return {ok:true};
  }
  // Assuntos de hoje do plano ativo, para o roteiro do Hoje e para as questões da matéria do dia
  function agendaHoje() {
    const p=planoAtual();if(!p.ativo||p.v!==2||!p.conteudoId||!motor())return {ativo:false,blocos:[]};
    const a=motor().gerarAgenda(p,semanaAtual(p)),dia=a.dias[(dataApp().getDay()||7)-1];
    const bs=[...new Map(dia.blocos.filter(b=>b.disciplinaId).map(b=>[chave(p,b),b])).values()];
    return {ativo:true,edital:p.conteudoId,minutos:dia.minutos,conteudoMin:dia.conteudoMin,revisaoMin:dia.revisaoMin,
      blocos:bs.map(b=>({chave:chave(p,b),disciplinaId:b.disciplinaId,canonicais:disciplina(b.disciplinaId,p).canonicais||[],nome:b.nome,topico:b.topico,minutos:b.minutos,feito:!!registros()[chave(p,b)]?.concluido}))};
  }
  window.DPE_PLANO_RAPIDO=planoRapido;window.DPE_RETOMAR_PLANO=retomarPlano;window.DPE_AGENDA_HOJE=agendaHoje;window.DPE_PLANO_DUPLO=planoDuplo;window.DPE_PLANO_DO_DIA=planoDoDia;
  window.__cronogramaCatalogo={CORE,DISC_MAP,EDITAIS_DPE,novoPlano,minutosPorDia,metaCartoesPorDia,disciplinasDoBaralho,normalizarPercentuais,sugerirPesos,lerPercentual};
  (function esperar(){try{if(typeof S==='object'&&typeof renderHoje==='function'&&typeof renderAjustes==='function'&&typeof go==='function')instalar();else setTimeout(esperar,150);}catch(_){setTimeout(esperar,150);}})();
})();
