// Biblioteca, Entrada, Organizar e Configurações.
(() => {
const CC = window.CC;
const {api, esc} = CC;
const $ = s => document.querySelector(s);
const el = $('#largo');

const T = (k, v) => window.t(k, v);  // textos do idioma do app (web/i18n)
const LOC = window.LOC;
const ROTULO = {}, SELO = {}, PENDENTE = {};
for (const s of ['ok', 'verificar', 'traduzir', 'sem_legenda', 'nacional', 'ignorado']){ ROTULO[s] = T('bst.' + s); SELO[s] = T('selo.' + s); }
for (const s of ['verificar', 'traduzir', 'sem_legenda']) PENDENTE[s] = ROTULO[s];  // o que o pôster avisa
const ORDEM_STATUS = ['sem_legenda', 'traduzir', 'verificar', 'ok', 'nacional', 'ignorado'];
const NO_MENU = ['sem_legenda', 'traduzir', 'verificar', 'ignorado'];  // Legendados e Nacionais saíram do menu (dez/2026): ficam em Todos

// países (código ISO -> nome em inglês, o das pastas); o nome na tela vem no idioma do app
let PAISES = {};
const nomesPais = (() => { try{ return new Intl.DisplayNames([LOC], {type: 'region'}); }catch(_){ return null; } })();
// países que não existem mais: nome próprio (o Intl chama a Iugoslávia de "Sérvia" e a URSS de "Rússia")
const HISTORICOS = ['SU', 'YU', 'XC', 'XG', 'DD', 'ZR', 'CS', 'AN', 'BU', 'TP'];
const nomePais = c => { if (!c) return ''; if (HISTORICOS.includes(c)) return T('pais.h_' + (c === 'DD' ? 'XG' : c));
  let n = ''; try{ n = nomesPais && nomesPais.of(c); }catch(_){} return n && n !== c ? n : (PAISES[c] || c); };
const listaPaises = () => Object.keys(PAISES).map(c => [c, nomePais(c)]).sort((a, b) => a[1].localeCompare(b[1], LOC));
// lista suspensa com todos os países, em ordem alfabética no idioma do app, "Nenhum" no topo
function campoPais(atual, attrs){
  const lista = listaPaises();
  if (atual && !lista.some(([c]) => c === atual)) lista.unshift([atual, nomePais(atual)]);
  return `<select ${attrs}><option value="" ${atual ? '' : 'selected'}>${esc(T('pais.nenhum'))}</option>${lista.map(([c, n]) =>
    `<option value="${esc(c)}" ${c === atual ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}
// valor escolhido (ou nome digitado) -> código ("" = nenhum; null = não achou)
function codigoPais(nome){
  if (/^[A-Z]{2}$/.test(nome || '')) return nome;  // valor da lista suspensa
  nome = String(nome || '').trim().toLowerCase();
  if (!nome || nome === 'nenhum' || nome === T('pais.nenhum').toLowerCase()) return '';
  const a = listaPaises().find(([c, n]) => n.toLowerCase() === nome || c.toLowerCase() === nome || (PAISES[c] || '').toLowerCase() === nome);
  return a ? a[0] : null;
}
const paisesProntos = fetch('/web/paises.json').then(r => r.json()).then(d => { PAISES = d; }).catch(() => {});
window.CCPaises = {nome: nomePais, campo: campoPais, codigo: codigoPais, pronto: paisesProntos, lista: listaPaises};
const TIPOS_BIB = ['ler_biblioteca', 'verificar', 'traduzir_filme', 'transcrever_filme', 'buscar_auto', 'identificar', 'organizar', 'desfazer_organizar'];

let bib = null, cfg = null, filtro = {status: '', diretor: '', pais: '', decada: '', genero: '', idioma: '', qualidade: '', imagem: ''},
  busca = '', ordem = 'titulo', visaoAtiva = '', filtrosMais = false, jobsVistos = {}, rodandoPor = {}, leitura = null, fichaAberta = null;

// ------------------------------------------------------------ dados
async function carregarBib(){
  bib = await api('/api/biblioteca');
  const pend = bib.filmes.filter(f => ['verificar', 'traduzir', 'sem_legenda'].includes(f.status)).length;
  $('#badgeBib').textContent = pend; $('#badgeBib').classList.toggle('hide', !pend);
  return bib;
}
async function carregarCfg(){ cfg = await api('/api/config'); return cfg; }
const nomeIdioma = c => (bib && bib.nomes_idiomas[c]) || (cfg && cfg.nomes_idiomas[c]) || c || '?';

// acompanha a fila para atualizar a biblioteca quando uma tarefa dela termina
async function vigiarFila(){
  let e; try{ e = await api('/api/estado'); } catch(_){ return; }
  let mudou = false;
  rodandoPor = {}; leitura = null;
  for (const j of e.jobs.concat(e.fila_oculta || [])){
    if (!TIPOS_BIB.includes(j.tipo)) continue;
    const ativo = j.status === 'fila' || j.status === 'rodando';
    if (ativo && j.arquivo) rodandoPor[j.arquivo] = j;
    if (j.tipo === 'ler_biblioteca' && ativo) leitura = j;
    const antes = jobsVistos[j.id];
    if (antes !== undefined && antes !== j.status && !ativo) mudou = true;
    jobsVistos[j.id] = j.status;
  }
  if (mudou){ await carregarBib(); if (CC.vista === 'biblioteca') desenharBib(); if (fichaAberta) abrirFicha(fichaAberta, true);
    if (CC.vista === 'organizar'){ await carregarOrg(); desenharOrg(); } else org = null; }
  else if (CC.vista === 'biblioteca'){ marcarRodando(); mostrarLeitura(); }
}

// ------------------------------------------------------------ Biblioteca
function decada(a){ return a ? Math.floor(+a / 10) * 10 + 's' : ''; }
function opcoes(lista){ return [...new Set(lista.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), LOC)); }

// ignorar: o filtro que não entra na conta (para montar as opções da própria lista)
function filtrados(ignorar){
  const q = busca.trim().toLowerCase();
  const usa = k => filtro[k] && k !== ignorar;
  let fs = bib.filmes.filter(f =>
    (!usa('status') || f.status === filtro.status) &&
    (!usa('diretor') || (f.diretores || []).includes(filtro.diretor)) &&
    (!usa('pais') || f.pais_nome === filtro.pais) &&
    (!usa('decada') || decada(f.ano) === filtro.decada) &&
    (!usa('genero') || (f.generos || []).includes(filtro.genero)) &&
    (!usa('idioma') || f.idioma_original === filtro.idioma) &&
    (!usa('qualidade') || f.qualidade === filtro.qualidade) &&
    (!q || [f.titulo, f.titulo_exibir, f.titulo_pt, f.titulo_original, ...Object.values(f.titulos || {}), ...(f.diretores || [])].some(x => (x || '').toLowerCase().includes(q))));
  const cmp = {
    titulo: (a, b) => a.titulo_exibir.localeCompare(b.titulo_exibir, LOC),
    ano: (a, b) => (a.ano || '').localeCompare(b.ano || '') || a.titulo.localeCompare(b.titulo, LOC),
    recentes: (a, b) => b.adicionado - a.adicionado,
    pais: (a, b) => (a.pais_nome || '').localeCompare(b.pais_nome || '') || a.titulo.localeCompare(b.titulo, LOC),
    status: (a, b) => ORDEM_STATUS.indexOf(a.status) - ORDEM_STATUS.indexOf(b.status) || a.titulo.localeCompare(b.titulo, LOC),
  }[ordem];
  return ignorar ? fs : fs.sort(cmp);
}

function sel(id, rotulo, todos, valores, atual, nome = v => v){
  return `<label class="campo-f"><span>${esc(rotulo)}</span><select data-f="${id}" class="${atual ? 'em-uso' : ''}"><option value="">${todos}</option>${valores.map(v =>
    `<option value="${esc(v)}" ${v === atual ? 'selected' : ''}>${esc(nome(v))}</option>`).join('')}</select></label>`;
}

function blocoPend(){
  const cont = {}; for (const s of ORDEM_STATUS) cont[s] = 0;
  for (const f of bib.filmes) cont[f.status] = (cont[f.status] || 0) + 1;
  const n = filtrados().length;
  const atual = filtro.status;
  const lote = [];
  if (atual === 'verificar') lote.push(`<button class="btn2" data-lote="verificar">${T('bib.lote_verificar', {n})}</button>`);
  if (atual === 'sem_legenda' || atual === 'traduzir') lote.push(`<button class="btn2" data-lote="buscar_auto" ${bib.tem_os ? '' : `disabled title="${T('bib.sem_os')}"`}>${T('bib.lote_buscar', {n})}</button>`);
  if (atual === 'traduzir') lote.push(`<button class="btn2" data-lote="traduzir">${T('bib.lote_traduzir', {n})}</button>`);
  if (atual === 'sem_legenda') lote.push(`<button class="btn2" data-lote="transcrever">${T('bib.lote_transcrever', {n})}</button>`);
  return `<div class="bloco" data-bloco="pendencias"><div class="abas"><div class="seg" data-seg="status" role="tablist"><button class="todos ${atual ? '' : 'on'}" data-st="">${T('bib.todos')} <b>${bib.filmes.length}</b></button>${ORDEM_STATUS.filter(s => (NO_MENU.includes(s) && cont[s]) || atual === s).map(s =>
    `<button class="s-${s} ${atual === s ? 'on' : ''}" data-st="${s}"><span data-txt="aba.${s}">${esc(ROTULO[s])}</span> <b>${cont[s]}</b></button>`).join('')}</div>${pendOkHtml()}</div>
    ${lote.length ? `<div class="lote">${lote.join('')}</div>` : ''}</div>`;
}

function blocoFiltros(){
  // cada lista só mostra o que existe nos filmes que passam pelos outros filtros (País = Alemanha → diretores com filme alemão)
  const de = (k, pega) => { const v = opcoes(filtrados(k).flatMap(f => [].concat(pega(f) || []))); if (filtro[k] && !v.includes(filtro[k])) v.unshift(filtro[k]); return v; };
  const extras = ['diretor', 'pais', 'decada', 'genero', 'idioma', 'qualidade'].filter(k => filtro[k]).length;
  const algum = extras || busca || filtro.status;
  return `<div class="bloco" data-bloco="filtros"><div class="filtros">
    <input type="search" id="bBusca" aria-label="${T('bib.busca_rot')}" placeholder="${T('bib.busca')}" value="${esc(busca)}">
    <select id="bOrdem" aria-label="${T('bib.ordem_rot')}">${['titulo', 'ano', 'recentes', 'pais', 'status'].map(v =>
      `<option value="${v}" ${v === ordem ? 'selected' : ''}>${T('bib.ord_' + v)}</option>`).join('')}</select>
    <button class="mini ${filtrosMais ? 'on' : ''}" id="bMais" aria-expanded="${filtrosMais}">${T('bib.filtros')}${extras ? ` (${extras})` : ''}</button></div>
    ${filtrosMais ? `<div class="mais-filtros">
    ${sel('diretor', T('bib.f_diretor'), T('bib.todos'), de('diretor', f => f.diretores), filtro.diretor)}
    ${sel('pais', T('bib.f_pais'), T('bib.todos'), de('pais', f => f.pais_nome), filtro.pais)}
    ${sel('decada', T('bib.f_decada'), T('bib.todas'), de('decada', f => decada(f.ano)), filtro.decada)}
    ${sel('genero', T('bib.f_genero'), T('bib.todos'), de('genero', f => f.generos), filtro.genero)}
    ${sel('idioma', T('bib.f_idioma'), T('bib.todos'), de('idioma', f => f.idioma_original), filtro.idioma, nomeIdioma)}
    ${sel('qualidade', T('bib.f_qualidade'), T('bib.todas'), de('qualidade', f => f.qualidade), filtro.qualidade)}
    <div class="acoes-f"><button class="mini" id="bLimpar" ${algum ? '' : 'disabled'}>${T('comum.limpar')}</button><button class="mini" id="bSalvarVisao" title="${T('bib.salvar_visao_dica')}" ${algum ? '' : 'disabled'}>${T('bib.salvar_visao')}</button></div></div>` : ''}</div>`;
}

function blocoVisoes(){
  const vs = (cfg && cfg.visoes) || [];
  if (!vs.length && !editando()) return '';
  return `<div class="bloco" data-bloco="visoes"><div class="chips">
    ${vs.map((v, i) => `<span class="chip ${visaoAtiva === v.nome ? 'on' : ''}" data-vi="${i}">${esc(v.nome)}<i data-del="${i}" title="${T('bib.apagar')}">×</i></span>`).join('') || `<span class="sub">${T('bib.visoes_vazio')}</span>`}</div></div>`;
}

function cartao(f){
  const cap = f.poster_url ? `<img loading="lazy" src="${esc(f.poster_url)}" alt="">` :
    `<div class="ph">${esc(f.titulo_exibir)}<small>${esc(f.ano)}</small></div>`;
  const orig = original(f);
  return `<div class="card" data-id="${esc(f.id)}" tabindex="0" role="button" title="${esc([f.titulo_exibir, (f.diretores || [])[0], f.qualidade].filter(Boolean).join(', '))}">
    <div class="cap">${cap}${rodandoPor[f.video] ? '<span class="rodando-mini"></span>' : ''}</div>
    <div class="nm">${esc(f.titulo_exibir)}</div>
    ${orig ? `<div class="or" dir="auto">${esc(orig)}</div>` : ''}
    <div class="mt">${esc(anoPais(f))}</div>
    ${PENDENTE[f.status] ? `<div class="av">${PENDENTE[f.status]}</div>` : f.status === 'ignorado' ? `<div class="av ig">${T('bib.pend_ignorada')}</div>` : ''}</div>`;
}
const original = f => f.titulo_original && f.titulo_original !== f.titulo_exibir ? f.titulo_original : '';
const anoPais = f => [f.ano, f.pais_nome].filter(Boolean).join(', ');

// ------------------------------------------------------------ carrossel: os filmes que precisam de você
const ACEITA = () => nomeIdioma(bib.aceitos[0]).toLowerCase();
let carId = null, carIdx = 0, carAberto = false, carVistos = '', cenaAviso = null;
// pendentes que ainda não estão na fila de tarefas, na ordem: sem legenda, traduzir, conferir sincronia
const pendentes = () => ['sem_legenda', 'traduzir', 'verificar'].flatMap(s => bib.filmes.filter(f => f.status === s && !rodandoPor[f.video]));
const pendentesNaFila = () => bib.filmes.some(f => PENDENTE[f.status] && rodandoPor[f.video]);
// o filme do meio; se ele saiu (foi para a fila), o seguinte assume o lugar
function carMeio(ps){
  let i = ps.findIndex(x => x.id === carId);
  if (i < 0) i = Math.min(carIdx, ps.length - 1);
  carIdx = Math.max(0, i); carId = ps.length ? ps[carIdx].id : null;
  return carIdx;
}
function capa(f){
  return f.poster_url ? `<img src="${esc(f.poster_url)}" alt="" draggable="false">` : `<span class="ph">${esc(f.titulo_exibir)}<small>${esc(f.ano)}</small></span>`;
}
function faixaHtml(){
  const ps = pendentes();
  const aviso = cenaAviso ? `<div class="cena-aviso" role="status"><span>${esc(cenaAviso.texto)}</span>${cenaAviso.desfazer ? '<button class="mini" data-cena="desfazer">' + T('car.desfazer') + '</button>' : ''}</div>` : '';
  carVistos = ps.map(f => f.id).join() + '|' + (cenaAviso ? cenaAviso.texto : '');
  if (!ps.length) return aviso ? `<section class="faixa so-aviso">${aviso}</section>` : '';
  const i = carMeio(ps), n = ps.length;
  return `<section class="faixa" aria-label="${T('car.rotulo')}">
    <div class="fx-tit"><h2>${n === 1 ? T('car.tit_1') : T('car.tit_n', {n})}</h2><p>${T('car.dica')}</p></div>
    <div class="palco" tabindex="0" aria-roledescription="${T('car.carrossel')}">
      ${ps.map((f, k) => `<button class="pc" data-pc="${k}" aria-label="${esc(f.titulo_exibir)}: ${esc(PENDENTE[f.status])}"><span class="cap">${capa(f)}</span>
        <span class="pc-tag">${esc(PENDENTE[f.status])}</span><span class="nm" dir="auto">${esc(f.titulo_exibir)}</span></button>`).join('')}
      <button class="seta esq" data-car="-1" aria-label="${T('car.anterior')}">‹</button><button class="seta dir" data-car="1" aria-label="${T('car.proximo')}">›</button>
    </div>
    <div class="car-painel-lugar">${carAberto ? painelCarHtml(ps[i]) : ''}</div>
    ${aviso}</section>`;
}
// o painel embaixo do carrossel: o que falta no filme do meio e os botões que resolvem
function painelCarHtml(f){
  const sub = [original(f) ? `<bdi>${esc(original(f))}</bdi>` : '', esc(f.ano)].filter(Boolean).join(' | ');
  const sub2 = [f.pais_nome, (f.diretores || [])[0]].filter(Boolean).map(esc).join(' | ');
  const b = (a, t, forte, dica) => `<button class="btn2 ${forte ? 'forte' : ''}" data-cena="${a}" ${dica ? `disabled title="${dica}"` : ''}>${t}</button>`;
  const semOs = bib.tem_os ? '' : T('bib.sem_os');
  let fala, bts = [];
  if (f.status === 'sem_legenda'){
    fala = T('car.fala_sem', {idioma: esc(ACEITA())});
    bts = [b('buscar_auto', T('car.buscar'), !semOs, semOs), b('transcrever', T('car.transcrever'), !!semOs), b('queimada', T('car.queimada'))];
  } else if (f.status === 'traduzir'){
    fala = T('car.fala_traduzir', {idioma: esc(ACEITA())});
    bts = [b('traduzir', T('car.traduzir'), true), b('buscar_auto', T('car.buscar'), false, semOs)];
  } else {
    fala = T('car.fala_verificar');
    bts = [b('verificar', T('car.verificar'), true)];
  }
  bts.push(b('ignorar', T('car.ignorar')), b('ficha', T('car.ficha')));
  return `<div class="car-painel" role="region" aria-label="${esc(f.titulo_exibir)}"><button class="mini fx-fechar" data-cena="fechar">${T('car.fechar')}</button>
    <span class="cp-cap">${capa(f)}</span>
    <div class="cp-tx"><h3 dir="auto">${esc(f.titulo_exibir)}</h3>${sub ? `<p class="cp-sub">${sub}</p>` : ''}${sub2 ? `<p class="cp-sub">${sub2}</p>` : ''}
      <p class="fala">${fala}</p><div class="cp-bts">${bts.join('')}</div></div></div>`;
}
// posição de cada pôster (coverflow): o do meio de frente, os outros recuados e virados para ele
function posicionar(){
  const palco = el.querySelector('.palco'); if (!palco) return;
  const ps = pendentes(), ini = carMeio(ps);
  const W = palco.clientWidth, passo = Math.max(70, Math.min(150, W / 2 / 4));
  palco.querySelectorAll('.pc').forEach(b => {
    const o = +b.dataset.pc - ini, d = Math.abs(o), lado = Math.sign(o);
    const x = d ? lado * (150 + (d - 1) * passo) : 0, s = d ? .86 - (d - 1) * .1 : 1;
    b.style.transform = `translateX(${x}px) translateZ(${-d * 60}px) rotateY(${-lado * 24}deg) scale(${s})`;
    b.style.zIndex = 60 - d;
    const some = d > 4 || Math.abs(x) > W / 2 + 60;
    b.classList.toggle('meio', !d); b.classList.toggle('ao-lado', !!d); b.classList.toggle('some', some);
    b.tabIndex = some ? -1 : 0;
    b.setAttribute('aria-current', d ? 'false' : 'true');
  });
  const esq = palco.querySelector('.seta.esq'), dir = palco.querySelector('.seta.dir');
  if (esq) esq.hidden = ini <= 0;
  if (dir) dir.hidden = ini >= ps.length - 1;
}
function carIr(i){
  const ps = pendentes(); if (!ps.length) return;
  i = Math.max(0, Math.min(ps.length - 1, i));
  if (i === carIdx && ps[i].id === carId) return;
  carIdx = i; carId = ps[i].id; cenaAviso = null;
  const av = el.querySelector('.faixa .cena-aviso'); if (av) av.remove();
  posicionar();
  if (carAberto){ const l = el.querySelector('.car-painel-lugar'); if (l) l.innerHTML = painelCarHtml(ps[i]); }
}
function redesenharFaixa(){
  if (CC.vista !== 'biblioteca' || CC.subBib === 'quero') return;
  const velho = el.querySelector('.faixa'), html = faixaHtml();
  const foco = velho && velho.contains(document.activeElement);
  if (velho && html) velho.outerHTML = html;
  else if (velho) velho.remove();
  else if (html){ const abas = el.querySelector('.abas-bib'); abas ? abas.insertAdjacentHTML('afterend', html) : el.insertAdjacentHTML('afterbegin', html); }
  ligarFaixa();
  if (foco){ const p = el.querySelector('.palco'); if (p) p.focus(); }
  const ok = el.querySelector('.abas .pend-ok'); if (ok) ok.outerHTML = pendOkHtml();
}
// sem pendências não há faixa: só um aviso discreto na linha das abas
function pendOkHtml(){
  if (!bib.filmes.length || pendentes().length) return '<span class="pend-ok" hidden></span>';
  return `<span class="pend-ok">${T(pendentesNaFila() ? 'car.ok_fila' : 'car.ok_nada')}</span>`;
}
let carObs = null, carArrasto = null, carRoda = 0, carArrastou = false;
function ligarFaixa(){
  if (carObs) carObs.disconnect();
  const palco = el.querySelector('.palco'); if (!palco) return;
  posicionar();
  carObs = new ResizeObserver(() => posicionar()); carObs.observe(palco);
}
// rodinha do mouse: um filme por vez
el.addEventListener('wheel', e => {
  if (!e.target.closest || !e.target.closest('.palco')) return;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (!d) return;
  e.preventDefault();
  const agora = Date.now(); if (agora - carRoda < 260) return;
  carRoda = agora; carIr(carIdx + Math.sign(d));
}, {passive: false});
el.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.target.closest('.palco') || e.target.closest('.seta')) return;
  carArrasto = {x: e.clientX}; carArrastou = false;
});
// arrastar: ~120 px por filme
addEventListener('pointermove', e => {
  if (!carArrasto) return;
  const dx = e.clientX - carArrasto.x;
  if (Math.abs(dx) >= 120){ carIr(carIdx - Math.sign(dx)); carArrasto.x = e.clientX; carArrastou = true; }
});
addEventListener('pointerup', () => { carArrasto = null; setTimeout(() => { carArrastou = false; }, 0); });
el.addEventListener('keydown', e => {
  if (!e.target.closest || !e.target.closest('.palco') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault(); carIr(carIdx + (e.key === 'ArrowRight' ? 1 : -1));
  const b = el.querySelector('.pc.meio'); if (b && e.target.classList.contains('pc')) b.focus();
});
function cliqueCarrossel(t){
  const seta = t.closest('[data-car]');
  if (seta){ carIr(carIdx + +seta.dataset.car); return true; }
  const pc = t.closest('.pc');
  if (!pc) return false;
  if (carArrastou) return true;
  if (pc.classList.contains('ao-lado')){ carIr(+pc.dataset.pc); return true; }
  carAberto = !carAberto;
  const l = el.querySelector('.car-painel-lugar'), ps = pendentes();
  if (l) l.innerHTML = carAberto ? painelCarHtml(ps[carMeio(ps)]) : '';
  return true;
}
async function acaoCena(a){
  const ps = pendentes(), f = ps[carMeio(ps)];
  if (a === 'fechar'){ carAberto = false; const l = el.querySelector('.car-painel-lugar'); if (l) l.innerHTML = ''; return; }
  if (a === 'desfazer'){ const id = cenaAviso.desfazer; const rota = cenaAviso.rota; cenaAviso = null; await (rota === 'ignorar' ? api('/api/filme/ignorar', {id, ignorar: false}) : api('/api/filme/queimada', {id, idioma: ''})); await carregarBib(); carId = id; return desenharBib(); }
  if (!f) return;
  if (a === 'ficha') return abrirFicha(f.id);
  if (a === 'ignorar'){
    const r = await api('/api/filme/ignorar', {id: f.id, ignorar: true});
    if (r.ok === false) return avisar(r.erro || T('comum.nao_deu'));
    cenaAviso = {texto: T('car.ignorado', {titulo: f.titulo_exibir}), desfazer: f.id, rota: 'ignorar'};
    await carregarBib(); return desenharBib();
  }
  if (a === 'queimada'){
    const r = await api('/api/filme/queimada', {id: f.id, idioma: bib.aceitos[0]});
    if (r.ok === false) return avisar(r.erro || T('comum.nao_deu'));
    cenaAviso = {texto: T('car.queimada_ok', {titulo: f.titulo_exibir, idioma: ACEITA()}), desfazer: f.id};
    await carregarBib(); return desenharBib();
  }
  if (a === 'transcrever' && !await perguntar(T('car.transcrever_perg', {titulo: f.titulo_exibir, idioma: f.idioma_original ? nomeIdioma(f.idioma_original) : T('car.detectado')}))) return;
  const r = await api('/api/biblioteca/acao', {acao: a, ids: [f.id]});
  const erro = r.erro || (r.erros || [])[0];
  if (erro) return avisar(erro);
  cenaAviso = {texto: T('car.na_fila', {nome: T('car.nome_' + a), titulo: f.titulo_exibir})};
  CC.atualizar(); await vigiarFila(); redesenharFaixa();
}

function blocoGrade(){
  const fs = filtrados();
  return `<div data-bloco="grade" style="position:relative"><div class="grade">${fs.map(cartao).join('') ||
    `<div class="vazio2">${T('bib.nenhum_filtro')}</div>`}</div></div>`;
}

function avisoChaves(){
  if (!bib.filmes.length) return `<div class="bloco aviso-chave">${T('bib.nao_lida')}</div>`;
  const falta = [];
  if (!bib.tem_tmdb) falta.push(T('bib.falta_tmdb'));
  if (!bib.tem_os) falta.push(T('bib.falta_os'));
  return falta.length ? `<div class="bloco aviso-chave">${T('bib.falta', {coisas: falta.join(T('bib.e'))})} <button class="mini" data-ir="config">${T('bib.abrir_cfg')}</button></div>` : '';
}

const BLOCOS = {pendencias: blocoPend, filtros: blocoFiltros, visoes: blocoVisoes, grade: blocoGrade};
// subabas da Biblioteca: Meus filmes e Quero ver (Letterboxd, em letterboxd.js)
const abasBib = () => `<div class="abas-bib"><div class="seg" data-seg="subbib" role="tablist">${[['meus', 'lb.meus'], ['quero', 'lb.aba']].map(([v, k]) =>
  `<button role="tab" data-subbib="${v}" aria-selected="${(CC.subBib || 'meus') === v}" class="${(CC.subBib || 'meus') === v ? 'on' : ''}">${T(k)}</button>`).join('')}</div></div>`;
window.CCAbasBib = abasBib;
// redesenha a aba sem trocar o seletor Meus filmes / Letterboxd: o seletor antigo fica (só muda o botão ligado),
// e a pílula segue deslizando mesmo enquanto a tela de baixo é montada
function porComAbas(alvo, html){
  const velha = alvo.querySelector(':scope > .abas-bib');
  alvo.innerHTML = html;
  const nova = alvo.querySelector(':scope > .abas-bib');
  if (!velha || !nova) return;
  nova.replaceWith(velha);
  velha.querySelectorAll('[data-subbib]').forEach(b => { const on = b.dataset.subbib === (CC.subBib || 'meus');
    if (b.classList.contains('on') !== on){ b.classList.toggle('on', on); b.setAttribute('aria-selected', on); } });
}
window.CCPorComAbas = porComAbas;
window.CCCfg = () => cfg;
window.CCOrg = () => org;
window.CCAbrirFicha = id => abrirFicha(id);
try{ CC.subBib = localStorage.getItem('kg-subbib') || 'meus'; }catch(_){}
el.addEventListener('click', e => {
  const b = e.target.closest('[data-subbib]'); if (!b || CC.vista !== 'biblioteca') return;
  if (CC.subBib === b.dataset.subbib) return;
  CC.subBib = b.dataset.subbib; try{ localStorage.setItem('kg-subbib', CC.subBib); }catch(_){}
  // primeiro a pílula começa a andar; a tela nova (pesada no Letterboxd) é montada no quadro seguinte
  b.closest('.seg').querySelectorAll('[data-subbib]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
  requestAnimationFrame(() => setTimeout(desenharBib, 0));
});
function desenharBib(){
  if (CC.vista === 'biblioteca' && CC.subBib === 'quero' && window.CCLb) return window.CCLb.desenhar();
  if (!bib) return;
  const ordemBlocos = ['pendencias', 'filtros', 'visoes', 'grade'];
  const lido = bib.lido_em ? new Date(bib.lido_em * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : T('bib.nunca');
  const n = filtrados().length;
  const foco = document.activeElement && document.activeElement.id === 'bBusca' ? document.activeElement.selectionStart : null;
  // a faixa do carrossel só é refeita quando muda a lista de pendências (filtrar e buscar não mexem nela)
  const faixaAntes = el.querySelector('.faixa'), sigAntes = carVistos, faixa = faixaHtml(), manter = faixaAntes && sigAntes === carVistos;
  porComAbas(el, `${abasBib()}${manter ? '' : faixa}<div class="corpo-bib">${avisoChaves()}${ordemBlocos.map(b => BLOCOS[b]()).join('')}
    <div class="rodape-bib"><p class="sub">${n !== bib.filmes.length ? T('bib.n_de', {n}) : ''}${T('bib.rodape', {total: bib.filmes.length, raiz: esc(bib.raiz), quando: esc(lido)})} <span id="bLendo"></span></p>
      <button class="btn2" id="bLer">${T('bib.ler')}</button></div></div>`);
  if (manter) el.querySelector('.abas-bib').after(faixaAntes);
  ligarFaixa();
  aplicarOrdens();
  mostrarLeitura();
  if (foco !== null){ const i = $('#bBusca'); i.focus(); i.setSelectionRange(foco, foco); }
}

function marcarRodando(){
  if (pendentes().map(f => f.id).join() + '|' + (cenaAviso ? cenaAviso.texto : '') !== carVistos) redesenharFaixa();
  document.querySelectorAll('.card').forEach(c => {
    const f = bib.filmes.find(x => x.id === c.dataset.id);
    const tem = f && rodandoPor[f.video];
    const m = c.querySelector('.rodando-mini');
    if (tem && !m) c.querySelector('.cap').insertAdjacentHTML('beforeend', '<span class="rodando-mini"></span>');
    if (!tem && m) m.remove();
  });
}
function mostrarLeitura(){
  const s = $('#bLendo'); if (!s) return;
  s.textContent = leitura ? (leitura.status === 'fila' ? T('bib.na_fila_ler') : leitura.detalhe) : '';
  const b = $('#bLer'); if (b) b.disabled = !!leitura;
}

el.addEventListener('input', e => {
  if (e.target.id === 'bBusca'){ busca = e.target.value; visaoAtiva = ''; clearTimeout(el._t); el._t = setTimeout(desenharBib, 180); }
});
el.addEventListener('change', e => {
  const s = e.target;
  if (s.dataset.f){ filtro[s.dataset.f] = s.value; visaoAtiva = ''; desenharBib(); }
  if (s.id === 'bOrdem'){ ordem = s.value; desenharBib(); }
});
el.addEventListener('click', async e => {
  if (document.body.classList.contains('editando') && e.target.closest('[data-txt]')) return;
  const t = e.target;
  if (CC.vista === 'biblioteca'){
    const st = t.closest('[data-st]');
    if (st){ filtro.status = filtro.status === st.dataset.st ? '' : st.dataset.st; visaoAtiva = ''; return desenharBib(); }
    const ac = t.closest('[data-cena]');
    if (ac) return acaoCena(ac.dataset.cena);
    if (cliqueCarrossel(t)) return;
    if (t.closest('#bLer')){ await api('/api/biblioteca/ler', {}); CC.atualizar(); vigiarFila(); return; }
    if (t.closest('#bMais')){ filtrosMais = !filtrosMais; return desenharBib(); }
    if (t.closest('#bLimpar')){ for (const k in filtro) filtro[k] = ''; busca = ''; visaoAtiva = ''; return desenharBib(); }
    const lote = t.closest('[data-lote]');
    if (lote) return emLote(lote.dataset.lote);
    const del = t.closest('[data-del]');
    if (del){ e.stopPropagation(); const v = cfg.visoes[+del.dataset.del];
      if (await perguntar(T('bib.apagar_visao', {nome: v.nome}))){ cfg.visoes.splice(+del.dataset.del, 1); await api('/api/config', {visoes: cfg.visoes}); desenharBib(); } return; }
    const vi = t.closest('[data-vi]');
    if (vi){ const v = cfg.visoes[+vi.dataset.vi]; filtro = Object.assign({status: '', diretor: '', pais: '', decada: '', genero: '', idioma: '', qualidade: '', imagem: ''}, v.filtro);
      if (filtro.status === 'brasileiro') filtro.status = 'nacional';
      busca = v.busca || ''; ordem = v.ordem || 'titulo'; visaoAtiva = v.nome; return desenharBib(); }
    if (t.closest('#bSalvarVisao')){
      const nome = await perguntarTexto(T('bib.nome_visao')); if (!nome) return;
      cfg.visoes = (cfg.visoes || []).filter(v => v.nome !== nome).concat([{nome, filtro: {...filtro}, busca, ordem}]);
      await api('/api/config', {visoes: cfg.visoes}); visaoAtiva = nome; return desenharBib();
    }
    const card = t.closest('.card[data-id]');
    if (card && CC.subBib !== 'quero') return abrirFicha(card.dataset.id);
  }
  const ir = t.closest('[data-ir]'); if (ir) CC.mostrar(ir.dataset.ir);
});
el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')){ e.preventDefault(); abrirFicha(e.target.dataset.id); } });

async function emLote(acao){
  const fs = filtrados();
  const ids = fs.map(f => f.id);
  let extra = '';
  if (acao === 'transcrever') extra = '\n\n' + T('lote.extra_transcrever');
  if (acao === 'buscar_auto') extra = '\n\n' + T('lote.extra_buscar');
  if (!await perguntar(T('lote.pergunta', {acao: T('lote.' + acao), n: ids.length}) + extra + '\n\n' + T('lote.continuar'))) return;
  const r = await api('/api/biblioteca/acao', {acao, ids});
  if (r.erro) avisar(r.erro);
  else if ((r.erros || []).length) avisar(T('lote.na_fila', {n: (r.ids || []).length}) + '\n\n' + T('lote.nao_deu') + '\n' + r.erros.slice(0, 12).join('\n'));
  CC.atualizar(); vigiarFila();
}

// ------------------------------------------------------------ ficha do filme
let osResultados = null;
function abrirFicha(id, manter){
  const f = bib.filmes.find(x => x.id === id); if (!f) return;
  fichaAberta = id;
  if (!manter) osResultados = null;
  let fundo = $('#fichaFundo');
  const nova = !fundo;
  if (!fundo){ fundo = document.createElement('div'); fundo.id = 'fichaFundo'; fundo.className = 'fundo'; document.body.appendChild(fundo);
    fundo.addEventListener('click', e => { if (e.target === fundo) fecharFicha(); acaoFicha(e); }); }
  const aceitos = bib.aceitos;
  const legs = f.legendas.map(s => {
    let est = '', cls = '';
    if (s.tipo === 'queimada'){ est = T('ficha.queimada'); cls = 'ok'; }
    else if (s.tipo === 'embutida'){ est = T('ficha.embutida'); cls = 'ok'; }
    else if (s.sync === 'ok'){ est = T('ficha.sincronizada') + (s.sync_info && s.sync_info !== 'sincronizada' && s.sync_info !== T('ficha.sincronizada') ? ' | ' + s.sync_info : ''); cls = 'ok'; }
    else if (s.sync === 'fora'){ est = T('ficha.fora') + ' | ' + (s.sync_info || ''); cls = 'fora'; }
    else { est = ['srt', 'ass', 'ssa'].includes(s.formato) ? T('ficha.nao_verificada') : T('ficha.formato', {f: s.formato}); cls = 'nv'; }
    const bts = [];
    if (s.tipo === 'arquivo' && ['srt', 'ass', 'ssa'].includes(s.formato)) bts.push(`<button data-fa="verificar" data-l="${esc(s.caminho)}">${T(s.sync ? 'ficha.verificar_de_novo' : 'ficha.verificar')}</button>`);
    if (s.sync === 'fora' && s.corrigida) bts.push(`<button data-fa="corrigida" data-l="${esc(s.caminho)}">${T('ficha.usar_corrigida')}</button>`);
    if (!aceitos.includes(s.idioma) && (s.formato === 'srt' || ['subrip', 'ass', 'mov_text'].includes(s.formato))) bts.push(`<button data-fa="traduzir" data-l="${esc(s.caminho)}">${T('ficha.traduzir_para', {idioma: esc(nomeIdioma(aceitos[0]))})}</button>`);
    if (s.tipo === 'queimada') bts.push(`<button data-fa="qtirar">${T('ficha.desmarcar')}</button>`);
    if (s.tipo === 'arquivo' && ['srt', 'ass', 'ssa'].includes(s.formato)) bts.push(`<button data-fa="editor" data-l="${esc(s.caminho)}">${T('ficha.abrir_se')}</button>`);
    return `<div class="leg"><div class="n" title="${esc(s.caminho)}"><b>${esc(nomeIdioma(s.idioma))}</b> | ${esc(s.nome)}</div><div class="e ${cls}">${esc(est)}</div>
      ${bts.length ? `<div class="bts">${bts.join('')}</div>` : ''}</div>`;
  }).join('') || `<div class="e" style="color:var(--mute);font-size:15px">${T('ficha.sem_legendas')}</div>`;
  const info = [
    [T('ficha.diretor'), (f.diretores || []).join(', ')], [T('ficha.pais'), f.pais_nome], [T('ficha.idioma'), f.idioma_original ? nomeIdioma(f.idioma_original) + (f.idioma_estimado ? T('ficha.pelo_pais') : '') : ''],
    [T('ficha.genero'), (f.generos || []).join(', ')], [T('ficha.qualidade'), f.qualidade + ' | ' + f.ext.toUpperCase()],
    [T('ficha.duracao'), f.duracao ? T('ficha.min', {n: Math.round(f.duracao / 60)}) : ''], [T('ficha.tamanho'), T('ficha.gb', {n: (f.tamanho / 1073741824).toLocaleString(LOC, {minimumFractionDigits: 1, maximumFractionDigits: 1})})],
  ].filter(x => x[1]).map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join('');
  const rod = rodandoPor[f.video];
  fundo.innerHTML = `<div class="ficha ficha2" ${f.poster_url ? `style="--pst:url('${esc(f.poster_url)}')"` : ''}><button class="fechar" data-fa="fechar" title="${T('ficha.fechar_esc')}">×</button>
    <div><div class="pst">${f.poster_url ? `<img src="${esc(f.poster_url)}" alt="">` : ''}</div>
      <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">
        <button class="btn2" data-fa="letterboxd" ${f.tmdb ? '' : 'disabled'} title="${T('ficha.letterboxd_dica')}">${T('ficha.letterboxd')}</button>
        ${cfg && cfg.letterboxd_usuario ? `<button class="btn2" data-fa="atividade" ${f.tmdb ? '' : 'disabled'} title="${T('lb.atividade_dica')}">${T('lb.atividade')}</button>` : ''}
        <button class="btn2" data-fa="corrigir">${T('ficha.corrigir')}</button>
        <button class="btn2" data-fa="posters" ${f.tmdb ? '' : 'disabled'}>${T('ficha.trocar_poster')}</button>
        <button class="btn2" data-fa="pasta">${T('ficha.pasta')}</button></div></div>
    <div><h2>${esc(f.titulo_exibir)} <span style="color:var(--mute);font-weight:400">(${esc(f.ano)})</span></h2>
      <div class="orig" dir="auto">${[esc([f.titulo_original, f.titulos && f.titulos.pt].filter((x, i, a) => x && x !== f.titulo_exibir && a.indexOf(x) === i).join(' | ')),
        f.status === 'nacional' ? T('ficha.nacional', {pais: esc(nomePais(cfg && cfg.pais_nacional))}) : '',
        f.tmdb ? `<span style="color:var(--dim)">TMDB ${esc(f.tmdb)}${f.corrigido ? T('ficha.corrigido') : ''}</span>` : ''].filter(Boolean).join(' | ')}</div>
      <div id="fPainel">${painelHtml(f)}</div>
      <div class="info">${info}</div>
      ${f.sinopse ? `<div class="sinopse">${esc(f.sinopse)}</div>` : ''}
      <h3 style="font-size:14px;margin:0">${T('ficha.legendas')} <span class="selo ${f.status}" style="position:static;margin-left:6px">${esc(SELO[f.status])}</span></h3>
      ${rod ? `<div class="msg ok">${T('ficha.tarefa', {titulo: esc(rod.titulo), estado: esc(rod.status === 'fila' ? T('ficha.na_fila') : rod.detalhe)})}</div>` : ''}
      <div class="legs">${legs}</div>
      <div class="leg-acoes">
        <button class="btn2 forte" data-fa="buscar" ${bib.tem_os ? '' : `disabled title="${T('bib.sem_os')}"`}>${T('ficha.buscar_os')}</button>
        <button class="btn2" data-fa="transcrever">${T('ficha.transcrever')}</button></div>
      ${f.queimada ? '' : `<div class="leg-op"><span>${T('ficha.na_imagem')}</span><div><select id="fQIdioma" aria-label="${T('ficha.idioma_imagem')}">${[...new Set([...aceitos, f.idioma_original].filter(Boolean))].map(c => `<option value="${esc(c)}">${esc(nomeIdioma(c))}</option>`).join('')}</select><button class="btn2" data-fa="queimada" title="${T('ficha.marcar_dica')}">${T('ficha.marcar')}</button></div></div>`}
      ${PENDENTE[f.status] ? `<div class="leg-op"><span>${T('ficha.nao_precisa')}</span><div><button class="btn2" data-fa="ignorar" title="${T('ficha.ignorar_dica')}">${T('car.ignorar')}</button></div></div>` : ''}
      ${f.status === 'ignorado' ? `<div class="leg-op"><span>${T('ficha.ignorada', {o_que: esc(SELO[f.pendencia])})}</span><div><button class="btn2" data-fa="voltar">${T('ficha.voltar')}</button></div></div>` : ''}
      <div class="msg" id="fMsg"></div>
      <div class="os" id="fOs">${osHtml(f)}</div></div></div>`;
  if (nova && window.CCVoo) window.CCVoo.abrir(fundo);  // o pôster sai do cartão clicado e cresce até a ficha
}
function fecharFicha(){
  const f = $('#fichaFundo'); fichaAberta = null; painel = null;
  if (!f) return;
  f.removeAttribute('id');  // uma ficha nova pode abrir enquanto esta some
  window.CCVoo ? window.CCVoo.fechar(f, () => f.remove()) : f.remove();
}

// painéis da ficha: corrigir correspondência (como no Plex) e trocar pôster
let painel = null;
function painelHtml(f){
  if (!painel) return '';
  if (painel.tipo === 'corrigir'){
    const rs = painel.resultados;
    return `<div class="bloco" style="margin:6px 0 14px"><h3>${T('ficha.corrigir')}</h3>
      <div class="filtros"><input type="search" id="cBusca" value="${esc(painel.texto)}" placeholder="${T('ficha.c_busca')}" style="flex:1;min-width:220px">
        <input type="text" id="cAno" value="${esc(painel.ano || '')}" placeholder="${T('ficha.ano')}" style="width:70px"><button class="mini" data-fa="cbuscar">${T('ficha.buscar')}</button>
        ${f.corrigido ? `<button class="mini" data-fa="cdesfazer">${T('ficha.voltar_pasta')}</button>` : ''}<button class="mini" data-fa="pfechar">${T('ficha.fechar')}</button></div>
      <div class="cands">${rs == null ? '' : rs === 'carregando' ? `<div class="e">${T('ficha.buscando')}</div>` : rs.erro ? `<div class="msg err">${esc(rs.erro)}</div>` :
        rs.length ? rs.map(r => `<div class="cand ${String(r.id) === String(f.tmdb) ? 'atual' : ''}">${r.poster ? `<img src="${esc(r.poster)}" alt="">` : '<div class="semimg"></div>'}
          <div><b>${esc(r.titulo)}</b> <span style="color:var(--mute)">(${esc(r.ano || '?')})</span>${r.original && r.original !== r.titulo ? `<div class="d">${esc(r.original)}</div>` : ''}
          <div class="d">${esc(r.sinopse || '')}</div></div>
          ${String(r.id) === String(f.tmdb) ? `<span class="d">${T('ficha.atual')}</span>` : `<button class="mini" data-fa="cescolher" data-t="${r.id}">${T('ficha.e_este')}</button>`}</div>`).join('') :
        `<div class="e">${T('ficha.nada')}</div>`}</div></div>`;
  }
  if (painel.tipo === 'posters'){
    const ps = painel.posters;
    return `<div class="bloco" style="margin:6px 0 14px"><h3>${T('ficha.trocar_poster')}</h3>
      <div class="filtros"><button class="mini" data-fa="penviar">${T('ficha.enviar_img')}</button>
        <button class="mini" data-fa="ppadrao">${T('ficha.poster_padrao')}</button><button class="mini" data-fa="pfechar">${T('ficha.fechar')}</button></div>
      <div class="psts">${ps == null || ps === 'carregando' ? `<div class="e">${T('ficha.carregando_posters')}</div>` : ps.erro ? `<div class="msg err">${esc(ps.erro)}</div>` :
        ps.map(p => `<button class="pop" data-fa="pescolher" data-c="${esc(p.caminho)}" title="${esc(p.idioma ? T('ficha.poster_idioma', {idioma: p.idioma}) : T('ficha.sem_texto'))}">
          <img loading="lazy" src="${esc(p.miniatura)}" alt=""><span>${esc(p.idioma || '—')}</span></button>`).join('') || `<div class="e">${T('ficha.sem_posters')}</div>`}</div></div>`;
  }
  return '';
}
function redesenharPainel(f){ const p = $('#fPainel'); if (p) p.innerHTML = painelHtml(f); }
async function recarregarFicha(fid){ await carregarBib(); if (CC.vista === 'biblioteca') desenharBib(); abrirFicha(fid, true); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharFicha(); });

function osHtml(f){
  if (!osResultados) return '';
  if (osResultados.carregando) return `<div class="e" style="color:var(--mute)">${T('os.buscando')}</div>`;
  if (osResultados.erro) return `<div class="msg err">${esc(osResultados.erro)}</div>`;
  const rs = osResultados.lista;
  if (!rs.length) return `<div class="e" style="color:var(--mute)">${T('os.nada')}</div>`;
  return `<div style="font-size:14px;color:var(--mute);margin-bottom:4px">${T('os.resultados', {n: rs.length})}</div>` +
    rs.slice(0, 40).map(r => `<div class="linha"><div><div class="n">${esc(r.release || r.nome)}</div>
      <div class="d"><span class="tag">${esc(nomeIdioma(r.idioma))}</span>${r.hash ? `<span class="tag bom">${T('os.bate')}</span>` : ''}${r.ia ? `<span class="tag ruim">${T('os.ia')}</span>` : ''}${r.deficientes ? `<span class="tag">${T('os.surdos')}</span>` : ''}
      ${T('os.downloads', {n: r.downloads.toLocaleString(LOC)})}${r.fps ? ' | ' + r.fps + ' fps' : ''}${r.enviado ? ' | ' + esc(r.enviado) : ''}</div></div>
      <button class="mini" data-fa="baixar" data-file="${esc(r.file_id)}" data-lang="${esc(r.idioma)}">${T('os.baixar')}</button></div>`).join('');
}

async function acaoFicha(e){
  const b = e.target.closest('[data-fa]'); if (!b) return;
  const f = bib.filmes.find(x => x.id === fichaAberta); if (!f) return;
  const a = b.dataset.fa, msg = t => { const m = $('#fMsg'); if (m){ m.textContent = t; m.className = 'msg ok'; } };
  if (a === 'fechar') return fecharFicha();
  if (a === 'queimada' || a === 'qtirar'){ await api('/api/filme/queimada', {id: f.id, idioma: a === 'queimada' ? $('#fQIdioma').value : ''}); return recarregarFicha(f.id); }
  if (a === 'ignorar' || a === 'voltar'){ cenaAviso = null; await api('/api/filme/ignorar', {id: f.id, ignorar: a === 'ignorar'}); return recarregarFicha(f.id); }
  if (a === 'pfechar'){ painel = null; return redesenharPainel(f); }
  if (a === 'corrigir' || a === 'cbuscar'){
    const texto = a === 'cbuscar' ? $('#cBusca').value : f.titulo;
    const ano = a === 'cbuscar' ? $('#cAno').value : f.ano;
    painel = {tipo: 'corrigir', texto, ano, resultados: 'carregando'}; redesenharPainel(f);
    const r = await api('/api/filme/buscar', {texto, ano});
    painel.resultados = r.erro ? {erro: r.erro} : (r.resultados || []); redesenharPainel(f); return;
  }
  if (a === 'cescolher'){
    b.disabled = true; b.textContent = T('ficha.aplicando');
    const r = await api('/api/filme/corrigir', {id: f.id, tmdb: b.dataset.t});
    if (!r.ok) return avisar(r.erro || T('comum.nao_deu'));
    painel = null; return recarregarFicha(f.id);
  }
  if (a === 'cdesfazer'){ await api('/api/filme/desfazer', {id: f.id}); painel = null; return recarregarFicha(f.id); }
  if (a === 'posters'){
    painel = {tipo: 'posters', posters: 'carregando'}; redesenharPainel(f);
    const r = await api('/api/filme/posters', {id: f.id});
    painel.posters = r.erro ? {erro: r.erro} : r.posters; redesenharPainel(f); return;
  }
  if (a === 'pescolher'){
    b.classList.add('on');
    const r = await api('/api/filme/poster', {id: f.id, caminho: b.dataset.c});
    if (!r.ok) return avisar(r.erro || T('comum.nao_deu'));
    return recarregarFicha(f.id);
  }
  if (a === 'ppadrao'){ await api('/api/filme/poster_padrao', {id: f.id}); return recarregarFicha(f.id); }
  if (a === 'penviar'){
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp';
    i.onchange = () => {
      const fr = new FileReader();
      fr.onload = async () => { const r = await api('/api/filme/enviar_poster', {id: f.id, dados: fr.result});
        if (!r.ok) return avisar(r.erro || T('comum.nao_deu')); recarregarFicha(f.id); };
      fr.readAsDataURL(i.files[0]);
    };
    i.click(); return;
  }
  if (a === 'letterboxd'){ await api('/api/abrir', {app: 'letterboxd', tmdb: f.tmdb}); return; }
  if (a === 'atividade'){ const r = await api('/api/letterboxd', {acao: 'atividade', filme: {tmdb: f.tmdb}}); if (r && r.url) await api('/api/abrir', {letterboxd_uri: r.url}); return; }
  if (a === 'pasta') return api('/api/abrir', {caminho: f.video});
  if (a === 'editor'){ const r = await api('/api/abrir', {caminho: b.dataset.l, editor: true}); if (!r.ok) avisar(T('ficha.erro_se')); return; }
  if (a === 'verificar'){ await api('/api/biblioteca/acao', {acao: 'verificar', id: f.id, legenda: b.dataset.l}); msg(T('ficha.verif_fila')); }
  if (a === 'traduzir'){ const r = await api('/api/biblioteca/acao', {acao: 'traduzir', id: f.id, legenda: b.dataset.l}); msg((r.erros || [])[0] || T('ficha.trad_fila')); }
  if (a === 'transcrever'){
    if (!await perguntar(T('car.transcrever_perg', {titulo: f.titulo_exibir, idioma: f.idioma_original ? nomeIdioma(f.idioma_original) : T('car.detectado')}))) return;
    await api('/api/biblioteca/acao', {acao: 'transcrever', id: f.id}); msg(T('ficha.transc_fila'));
  }
  if (a === 'corrigida'){
    if (!await perguntar(T('ficha.trocar_corrigida'))) return;
    const r = await api('/api/sync_corrigida', {legenda: b.dataset.l, video: f.video});
    if (!r.ok) return avisar(r.erro || T('comum.nao_deu'));
    await carregarBib(); desenharBib(); return abrirFicha(f.id, true);
  }
  if (a === 'buscar'){
    const idiomas = [...bib.aceitos]; if (f.idioma_original && !idiomas.includes(f.idioma_original)) idiomas.push(f.idioma_original);
    osResultados = {carregando: true}; $('#fOs').innerHTML = osHtml(f);
    const r = await api('/api/legendas/buscar', {id: f.id, idiomas});
    osResultados = r.erro ? {erro: r.erro} : {lista: r.resultados};
    if ($('#fOs')) $('#fOs').innerHTML = osHtml(f);
    return;
  }
  if (a === 'baixar'){
    b.disabled = true; b.textContent = T('os.baixando');
    const r = await api('/api/legendas/baixar', {id: f.id, file_id: b.dataset.file, idioma: b.dataset.lang});
    if (r.erro){ b.textContent = T('os.erro'); return avisar(r.erro); }
    b.textContent = T('os.baixada');
    msg(T(r.bak ? 'os.salva_bak' : 'os.salva', {nome: r.alvo.split(/[\\/]/).pop()}) + T('os.verificando') +
      (r.restantes != null ? T('os.restam', {n: r.restantes}) : ''));
    await carregarBib();
  }
  CC.atualizar(); vigiarFila();
}

// ------------------------------------------------------------ Entrada
let entAntigos = [];
function janelaAntigos(){
  const fmt = n => n > 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : n > 1048576 ? Math.round(n / 1048576) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ic = {Vídeos: '🎬', Legendas: '💬', Torrents: '🧲'};
  const f = document.createElement('div'); f.className = 'fundo'; f.id = 'antigosFundo';
  f.innerHTML = `<div class="ficha" style="display:block;max-width:760px"><button class="fechar" data-x>×</button>
    <h2 style="margin:0 0 4px">${T('ant.titulo')}</h2>
    <p style="color:var(--mute);font-size:15px;margin:0 0 12px">${T('ant.texto')}</p>
    <div class="lin" style="margin-bottom:8px"><label class="chk" style="margin:0"><input type="checkbox" id="aTodos" checked><span>${T('ant.todos')}</span></label></div>
    <div class="antigos">${entAntigos.map((p, i) => `<label class="ant"><input type="checkbox" data-ai="${i}" checked>
      <span class="ic">${ic[p.destino] || '📄'}</span><span class="nm" title="${esc(p.nome)}">${esc(p.nome)}</span>
      <span class="d">${esc(p.destino)} | ${fmt(p.tamanho)}${p.quando ? ' | ' + new Date(p.quando * 1000).toLocaleDateString(LOC) : ''}</span></label>`).join('')}</div>
    <div class="lin" style="margin-top:12px"><button class="btn2 forte" data-mover>${T('ant.mover')}</button><button class="mini" data-abrirdl>${T('ant.abrir')}</button></div></div>`;
  document.body.appendChild(f);
  f.addEventListener('click', async e => {
    if (e.target === f || e.target.closest('[data-x]')) return f.remove();
    if (e.target.id === 'aTodos') f.querySelectorAll('[data-ai]').forEach(c => c.checked = e.target.checked);
    if (e.target.closest('[data-abrirdl]')) return api('/api/abrir', {caminho: (cfg || await carregarCfg()).vigiar});
    if (e.target.closest('[data-mover]')){
      const nomes = [...f.querySelectorAll('[data-ai]:checked')].map(c => entAntigos[+c.dataset.ai].nome);
      if (!nomes.length) return;
      const r = await api('/api/entrada/arrumar', {nomes});
      f.remove(); avisar(T('ant.movidos', {n: r.movidos}) + (r.falhas ? T('ant.falhas', {n: r.falhas}) : '') + '.'); await carregarOrg(); desenharOrg();
    }
  });
}
el.addEventListener('change', async e => {
  if (CC.vista !== 'config') return;
  if (e.target.id === 'eLiga'){ await api('/api/config', {vigia_ativo: e.target.checked}); desenharVigia(); }
  if (e.target.id === 'eSempre'){ await api('/api/config', {vigia_sempre: e.target.checked}); setTimeout(desenharVigia, 4000); desenharVigia(); }
});
// Configurações > Vigia da pasta Downloads (vinha da aba Entrada)
async function desenharVigia(){
  const c = $('#cVigia'); if (!c || CC.vista !== 'config') return;
  const e = await api('/api/entrada');
  c.innerHTML = `<h3>${T('cfg.vigia')}</h3><p style="color:var(--mute);font-size:15px;margin:0 0 8px">${T('ent.sub', {vigiar: esc(e.vigiar), entrada: esc(e.entrada)})}</p>
    <label class="liga"><input type="checkbox" id="eLiga" ${e.ativo ? 'checked' : ''}>
      <span><b>${T(e.ativo ? 'ent.ligada' : 'ent.desligada')}</b>. ${e.ativo ? T('ent.ligada_txt') + (e.windows ? '' : ' ' + T('ent.ligada_mac')) : T('ent.desligada_txt')}</span></label>
    ${e.ativo && e.windows ? `<label class="liga" style="margin-top:8px"><input type="checkbox" id="eSempre" ${e.sempre ? 'checked' : ''}>
      <span><b>${T('ent.sempre')}</b>, ${T('ent.sempre_txt')} ${e.sempre ? T(e.externa ? 'ent.sempre_rodando' : 'ent.sempre_parada') : T('ent.sempre_off')}</span></label>` : ''}
    <p style="color:var(--dim);font-size:14px;margin:10px 0 0">${T('ent.vao')} ${T('cfg.vigia_org')}</p>`;
}
el.addEventListener('click', async e => {
  if (CC.vista !== 'organizar') return;
  const b = e.target.closest('[data-ea]'); if (!b) return;
  const desenharEntrada = async () => { await carregarOrg(); desenharOrg(); };
  if (b.dataset.ea === 'abrir'){ const c = cfg || await carregarCfg(); api('/api/abrir', {caminho: c.entrada}); }
  if (b.dataset.ea === 'lista') return janelaAntigos();
  if (b.dataset.ea === 'arrumar'){ const r = await api('/api/entrada/arrumar', {}); avisar(T('ant.movidos', {n: r.movidos}) + (r.falhas ? T('ent.falhas', {n: r.falhas}) : '') + '.'); desenharEntrada(); }
  if (b.dataset.ea === 'desfazer'){ const r = await api('/api/entrada/desfazer', {para: b.dataset.p}); if (!r.ok) avisar(r.erro); desenharEntrada(); }
});

// ------------------------------------------------------------ Organizar (o substituto do FileBot)
let org = null, orgMarcados = null, orgPlano = null, orgCorrigir = null, orgPrevia = null, orgParear = null, orgAvancado = false;
const ST_ORG = {certo: [T('org.st_certo'), 'bom'], provavel: [T('org.st_provavel'), 'bom'], conferir: [T('org.st_conferir'), 'ruim'], serie: [T('org.st_serie'), ''],
  duplicado: [T('org.st_duplicado'), '']};
async function carregarOrg(){ [org, ent] = await Promise.all([api('/api/organizar'), api('/api/entrada').catch(() => null)]); if (ent) entAntigos = ent.pendentes_antigos; return org; }
let ent = null, entAberta = false;
el.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('[data-bloco="org-entrada"]')) entAberta = e.target.open; }, true);
// a antiga aba Entrada, agora dentro do Organizar: a pasta, os arquivos antigos de Downloads e os últimos movimentos da vigia
function blocoEntrada(){
  if (!ent) return '';
  const quando = t => new Date(t * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'});
  const tot = Object.values(ent.pastas || {}).reduce((n, l) => n + l.length, 0);
  return `<details class="bloco" data-bloco="org-entrada" ${entAberta ? 'open' : ''}><summary>${T('org.entrada', {n: tot})} <span class="d" style="font-weight:400">| ${T(ent.ativo ? 'org.vigia_ligada' : 'org.vigia_desligada')}</span></summary>
    <p style="color:var(--mute);font-size:15px;margin:8px 0">${T('ent.sub', {vigiar: esc(ent.vigiar), entrada: esc(ent.entrada)})} ${T('org.vigia_onde')}</p>
    <div class="lin" style="gap:8px;flex-wrap:wrap"><button class="btn2" data-ea="abrir">${T('ent.abrir')}</button>
      ${ent.pendentes_antigos.length ? `<span class="aviso-chave" style="padding:6px 10px">${T('ent.antigos', {n: ent.pendentes_antigos.length})}</span><button class="mini" data-ea="lista">${T('ent.ver_lista')}</button>` : ''}</div>
    <div class="pastas3" style="margin-top:12px">${Object.entries(ent.pastas).map(([n, l]) => `<div class="bloco"><h3>${esc(n)} (${l.length})</h3>
      ${l.length ? `<ul>${l.slice(0, 50).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<span style="color:var(--dim);font-size:14px">${T('ent.vazia')}</span>`}</div>`).join('')}</div>
    <h3 style="margin:14px 0 6px">${T('ent.movs')}</h3><div class="movs" data-bloco="ent-movs">${ent.movimentos.map(m => `<div class="linha">
      <div><div>${esc(m.para.split(/[\\/]/).pop())}</div><div class="d">${esc(quando(m.quando))} | ${T('ent.para', {pasta: esc(m.para.split(/[\\/]/).slice(-2, -1)[0])})}</div></div>
      ${m.existe ? `<button class="mini" data-ea="desfazer" data-p="${esc(m.para)}">${T('ent.devolver')}</button>` : `<span class="d">${T('ent.saiu')}</span>`}</div>`).join('') ||
      `<div class="d">${T('ent.nada')}</div>`}</div></details>`;
}
const ORG_MODELOS = [['{pais}', 'org.mod_pais'], ['{decada}/{pais}', 'org.mod_decada'], ['{diretor}', 'org.mod_diretor']];
function marcadoPadrao(it){ return ['certo', 'provavel'].includes(it.status) && !it.na_biblioteca && !it.ja_existe && !!it.destino; }
function curto(c){ const raiz = (cfg && cfg.biblioteca) || ''; return raiz && c && c.toLowerCase().startsWith(raiz.toLowerCase()) ? c.slice(raiz.length).replace(/^[\\/]/, '') : c; }

function itemOrg(it){
  const [rot, cls] = ST_ORG[it.status] || [it.status, ''];
  const marc = orgMarcados.has(it.video);
  const leg = (it.legendas || []).map(l => `<span class="tag">${esc(nomeIdioma(l.idioma))}</span>`).join('');
  const corr = orgCorrigir && orgCorrigir.video === it.video;
  return `<div class="oitem ${marc ? 'on' : ''}" data-ov="${esc(it.video)}">
    <label class="ock"><input type="checkbox" data-om ${marc ? 'checked' : ''} ${it.destino && it.status !== 'serie' ? '' : 'disabled'}></label>
    ${it.poster_url ? `<img src="${esc(it.poster_url)}" alt="">` : '<div class="semimg"></div>'}
    <div class="otx"><div class="n">${it.tipo === 'legenda' ? T('org.legenda') : ''}<b>${esc(it.titulo || it.lido.titulo || it.nome)}</b> ${it.ano ? `<span style="color:var(--mute)">(${esc(it.ano)})</span>` : ''}
        <span class="tag ${cls}">${esc(rot)}</span>${it.na_biblioteca ? `<span class="tag">${T('org.na_bib')}</span>` : ''}${it.ja_existe ? `<span class="tag">${T('org.ja_existe')}</span>` : ''}</div>
      <div class="d" title="${esc(it.video)}">${T('org.arquivo', {nome: esc(it.nome)})}${it.diretor ? ' | ' + esc(it.diretor) : ''} | ${esc(it.como || '')}</div>
      ${it.destino ? `<div class="d dest">${T(it.tipo === 'legenda' ? 'org.vai' : 'org.move')}${esc(curto(it.destino))}</div>` : ''}
      ${leg ? `<div class="d">${T('org.leva', {legs: leg})}</div>` : ''}
      ${corr ? corrigirOrgHtml() : ''}${orgParear && orgParear.video === it.video ? parearOrgHtml() : ''}</div>
    <div class="obts">${it.tipo === 'legenda' ? `<button class="mini" data-oa="parear">${T('org.escolher_filme')}</button>` :
        it.status === 'serie' ? '' : `<button class="mini" data-oa="corrigir">${T(it.tmdb ? 'org.nao_e' : 'org.identificar')}</button>`}
      ${it.tipo !== 'legenda' && (it.status === 'conferir' || !it.tmdb) ? `<button class="mini" data-oa="google" title="${esc(T('org.google_dica'))}">${T('org.google')}</button>` : ''}
      <button class="mini" data-oa="pasta">${T('org.ver_arquivo')}</button>
      <button class="mini" data-oa="excluir" title="${esc(T('org.excluir_dica'))}">${T('org.excluir')}</button></div></div>`;
}
function parearOrgHtml(){
  const p = orgParear, q = (p.texto || '').trim().toLowerCase();
  const sa = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = p.filmes == null ? null : p.filmes.filter(f => !q || sa(f.titulo + ' ' + (f.outros || '') + ' ' + f.ano).includes(sa(q))).slice(0, 30);
  return `<div class="bloco" style="margin:8px 0 0"><div class="filtros"><input type="search" id="oParBusca" value="${esc(p.texto || '')}" placeholder="${esc(T('org.par_busca'))}" style="flex:1;min-width:220px">
    <button class="mini" data-oa="pfechar">${T('ficha.fechar')}</button></div>
    <div class="cands" id="oParLista">${lista == null ? `<div class="e">${T('ficha.buscando')}</div>` : lista.length ? lista.map(f => `<div class="cand"><div><b>${esc(f.titulo)}</b> <span style="color:var(--mute)">${f.ano ? '(' + esc(f.ano) + ')' : ''}</span>
      <div class="d">${T(f.onde === 'entrada' ? 'org.par_entrada' : 'org.par_bib')}</div></div><button class="mini" data-oa="pescolher" data-pv="${esc(f.video)}">${T('org.par_usar')}</button></div>`).join('') :
      `<div class="e">${T('org.par_nada')}</div>`}</div></div>`;
}
function corrigirOrgHtml(){
  const c = orgCorrigir, rs = c.resultados;
  return `<div class="bloco" style="margin:8px 0 0"><div class="filtros"><input type="search" id="oBusca" value="${esc(c.texto)}" placeholder="${T('ficha.c_busca')}" style="flex:1;min-width:200px">
    <input type="text" id="oAno" value="${esc(c.ano || '')}" placeholder="${T('ficha.ano')}" style="width:70px"><button class="mini" data-oa="cbuscar">${T('ficha.buscar')}</button><button class="mini" data-oa="cfechar">${T('ficha.fechar')}</button></div>
    <div class="cands">${rs == null ? '' : rs === 'carregando' ? `<div class="e">${T('ficha.buscando')}</div>` : rs.length ? rs.map(r => `<div class="cand">${r.poster ? `<img src="${esc(r.poster)}" alt="">` : '<div class="semimg"></div>'}
      <div><b>${esc(r.titulo)}</b> <span style="color:var(--mute)">(${esc(r.ano || '?')})</span>${r.original && r.original !== r.titulo ? `<div class="d">${esc(r.original)}</div>` : ''}<div class="d">${esc(r.sinopse || '')}</div></div>
      <button class="mini" data-oa="cescolher" data-t="${r.id}">${T('ficha.e_este')}</button></div>`).join('') : `<div class="e">${T('org.nada_cir')}</div>`}</div></div>`;
}

function desenharOrg(){
  if (!org) return;
  if (!orgMarcados) orgMarcados = new Set(org.itens.filter(marcadoPadrao).map(x => x.video));
  const mostrarLeg = org.mostrar_legendas !== false, nLeg = org.itens.filter(x => x.tipo === 'legenda').length;
  const vis = org.itens.filter(x => mostrarLeg || x.tipo !== 'legenda');
  const novos = vis.filter(x => !x.na_biblioteca && !['serie', 'duplicado'].includes(x.status));
  const outros = vis.filter(x => x.na_biblioteca || ['serie', 'duplicado'].includes(x.status));
  const marcaveis = novos.filter(x => x.destino && x.status !== 'serie');
  // só conta o que está na tela: marcados de uma lista antiga (ou de legendas ocultas) não entram
  for (const v of [...orgMarcados]) if (!marcaveis.some(x => x.video === v)) orgMarcados.delete(v);
  const n = orgMarcados.size;
  const quando = t => new Date(t * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'});
  el.innerHTML = `<div class="cab"><div class="tit"><h2 data-txt="org.titulo">${T('org.titulo')}</h2>
      <p class="sub">${T('org.sub')}</p></div>
    <div class="acoes"><button class="btn2" data-ea="abrir">${T('ent.abrir')}</button><button class="btn2 forte" data-oa="identificar">${T('org.procurar')}</button></div></div>
    <div class="bloco" data-bloco="org-novos"><div class="lin" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">${T('org.novos', {n: novos.length})}</h3>
      <div class="lin" style="gap:6px">${marcaveis.length ? `<button class="mini" data-oa="marcarTodos">${T('org.marcar_todos')}</button><button class="mini" data-oa="desmarcarTodos" ${n ? '' : 'disabled'}>${T('org.desmarcar_todos')}</button>` : ''}
        ${nLeg ? `<button class="mini" data-oa="alternarLeg">${mostrarLeg ? T('org.ocultar_legendas') : T('org.mostrar_legendas', {n: nLeg})}</button>` : ''}</div></div>
      ${novos.length ? `<div class="olista" style="margin-top:10px">${novos.map(itemOrg).join('')}</div>
        <div class="lin" style="margin-top:10px"><button class="btn2 forte" data-oa="organizar" ${n ? '' : 'disabled'}>${T('org.organizar_n', {n})}</button>
        <span style="color:var(--mute);font-size:14px">${T('org.conferir_dica')}</span></div>` :
        `<p class="vazio2">${T('org.nada_novo', {pastas: org.origens.filter(o => o.ativo !== false).map(o => esc(o.pasta)).join(T('org.e'))})}</p>`}</div>
    ${blocoEntrada()}
    ${outros.length ? `<details class="bloco" data-bloco="org-outros"><summary>${T('org.ignorados', {n: outros.length})}</summary>
      <div class="olista" style="margin-top:8px">${outros.map(itemOrg).join('')}</div></details>` : ''}
    <div class="bloco" data-bloco="org-estrutura"><h3>${T('org.estrutura')}</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 8px">${T('org.estrutura_txt')}</p>
      <div class="lin"><input type="text" id="oEstr" value="${esc(org.estrutura)}"><button class="btn2" data-oa="salvarEstr">${T('cfg.salvar')}</button></div>
      <div class="lin" style="margin-top:8px;gap:10px;flex-wrap:wrap">
        <label class="campo-mini">${T('org.modelo')} <select id="oModelo">${ORG_MODELOS.map(([v, k]) => `<option value="${esc(v)}" ${org.estrutura === v ? 'selected' : ''}>${T(k)}</option>`).join('')}
          <option value="*" ${ORG_MODELOS.some(([v]) => v === org.estrutura) ? '' : 'selected'}>${T('org.mod_pers')}</option></select></label>
        <label class="campo-mini">${T('org.add_nivel')} <select id="oNivel"><option value="">${T('org.escolha')}</option>${Object.entries(org.tokens).map(([k, v]) => `<option value="${k}">${esc(v)} | {${k}}</option>`).join('')}</select></label></div>
      <div class="previa" id="oPrev">${(orgPrevia || []).map(x => `<div>${esc(x)}</div>`).join('')}</div></div>
    <div class="bloco" data-bloco="org-reorg"><h3>${T('org.reorg')}</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 8px">${T('org.reorg_txt')}</p>
      ${orgPlano ? (orgPlano.mudancas.length ? `<div class="lin"><b>${T('org.mudariam', {n: orgPlano.mudancas.length})}</b>
          <button class="btn2 forte" data-oa="aplicarReorg">${T('org.mover_n', {n: orgPlano.mudancas.filter(m => !m.existe).length})}</button><button class="mini" data-oa="fecharReorg">${T('ficha.fechar')}</button></div>
          <div class="reorg">${orgPlano.mudancas.map(m => `<div class="${m.existe ? 'conflito' : ''}"><span>${esc(curto(m.de))}</span><span>→ ${esc(curto(m.para))}${m.existe ? T('org.ja_existe_fora') : ''}</span></div>`).join('')}</div>` :
          `<p class="vazio2">${T('org.ja_estrutura')}</p>`) :
        `<button class="btn2" data-oa="verReorg">${T('org.ver_reorg')}</button>`}</div>
    <details class="bloco" data-bloco="org-origens" ${orgAvancado ? 'open' : ''}><summary>${T('org.avancado')}</summary>
      <p style="color:var(--mute);font-size:15px;margin:8px 0">${T('org.avancado_txt')}</p>
      ${org.origens.map((o, i) => `<div class="lin" style="margin-bottom:8px"><label class="liga" style="margin:0"><input type="checkbox" data-oativo="${i}" ${o.ativo !== false ? 'checked' : ''}> ${T('org.ativa')}</label><input type="text" data-oorig="${i}" value="${esc(o.pasta)}">
        <button class="mini" data-oa="tirarOrig" data-i="${i}">${T('org.tirar')}</button></div>`).join('')}
      <div class="lin" style="margin:12px 0"><button class="btn2" data-oa="addOrig">${T('org.add')}</button><button class="btn2 forte" data-oa="salvarOrig">${T('cfg.salvar')}</button></div>
      <small style="color:var(--dim)">${T('org.soltas')}</small></details>
    ${org.historico.length ? `<div class="bloco" data-bloco="org-hist"><h3>${T('org.historico')}</h3><div class="movs">${org.historico.map(h => `<div class="linha">
      <div><div>${esc(h.titulo)}</div><div class="d">${esc(quando(h.quando))} | ${T('org.operacoes', {n: h.n})}</div></div>
      ${h.desfeito ? `<span class="d">${T('org.desfeito')}</span>` : `<button class="mini" data-oa="desfazer" data-l="${esc(h.id)}">${T('car.desfazer')}</button>`}</div>`).join('')}</div></div>` : ''}`;
  aplicarOrdens();
  if (!orgPrevia) atualizarPrevia();
}
let previaT = null;
async function atualizarPrevia(){
  const i = $('#oEstr'); if (!i) return;
  const r = await api('/api/organizar/previa', {estrutura: i.value});
  orgPrevia = r.exemplos;
  const p = $('#oPrev'); if (p) p.innerHTML = `<div style="color:var(--mute)">${T('org.exemplos')}</div>` + orgPrevia.map(x => `<div>${esc(x)}</div>`).join('');
}
el.addEventListener('input', e => {
  if (CC.vista === 'organizar' && e.target.id === 'oParBusca' && orgParear){
    orgParear.texto = e.target.value;
    const tmp = document.createElement('div'); tmp.innerHTML = parearOrgHtml();
    const l = $('#oParLista'); if (l) l.replaceWith(tmp.querySelector('#oParLista')); return;
  }
  if (CC.vista !== 'organizar' || e.target.id !== 'oEstr') return;
  const m = $('#oModelo'); if (m) m.value = ORG_MODELOS.some(([x]) => x === e.target.value) ? e.target.value : '*';
  clearTimeout(previaT); previaT = setTimeout(atualizarPrevia, 250);
});
el.addEventListener('change', e => {
  if (CC.vista === 'organizar' && (e.target.id === 'oModelo' || e.target.id === 'oNivel')){
    const i = $('#oEstr'), v = e.target.value;
    if (e.target.id === 'oModelo'){ if (v !== '*') i.value = v; }
    else if (v){ i.value = (i.value ? i.value.replace(/\/?$/, '/') : '') + '{' + v + '}'; e.target.value = ''; }
    const m = $('#oModelo'); if (m) m.value = ORG_MODELOS.some(([x]) => x === i.value) ? i.value : '*';
    atualizarPrevia(); return;
  }
  if (CC.vista !== 'organizar' || !e.target.hasAttribute('data-om')) return;
  const v = e.target.closest('[data-ov]').dataset.ov;
  if (e.target.checked) orgMarcados.add(v); else orgMarcados.delete(v);
  desenharOrg();
});
el.addEventListener('click', async e => {
  if (CC.vista !== 'organizar') return;
  const b = e.target.closest('[data-oa]'); if (!b) return;
  const a = b.dataset.oa, item = b.closest('[data-ov]'), video = item && item.dataset.ov;
  const it = video && org.itens.find(x => x.video === video);
  if (a === 'identificar'){ await api('/api/organizar', {acao: 'identificar'}); CC.aviso && b.replaceWith(Object.assign(document.createElement('span'), {className: 'd', textContent: T('org.procurando')})); vigiarFila(); return; }
  if (a === 'pasta') return api('/api/abrir', {caminho: video});
  if (a === 'corrigir' || a === 'cbuscar'){
    const texto = a === 'cbuscar' ? $('#oBusca').value : (it.lido.titulo || it.nome), ano = a === 'cbuscar' ? $('#oAno').value : it.lido.ano;
    orgCorrigir = {video, texto, ano, resultados: 'carregando'}; desenharOrg();
    const r = await api('/api/filme/buscar', {texto, ano}); orgCorrigir.resultados = r.resultados || []; return desenharOrg();
  }
  if (a === 'cfechar'){ orgCorrigir = null; return desenharOrg(); }
  if (a === 'cescolher'){
    b.disabled = true; b.textContent = T('ficha.aplicando');
    const r = await api('/api/organizar/corrigir', {video, tmdb: b.dataset.t});
    if (!r.ok) return avisar(r.erro || T('comum.nao_deu'));
    orgCorrigir = null; await carregarOrg(); orgMarcados.add(video); return desenharOrg();
  }
  if (a === 'organizar'){
    const its = org.itens.filter(x => orgMarcados.has(x.video));
    if (!await perguntar(T('org.perg', {n: its.length}) + '\n' + T('org.perg_desfazer'))) return;
    const r = await api('/api/organizar', {acao: 'organizar', videos: its.map(x => x.video)});
    if (r.erro) return avisar(r.erro);
    orgMarcados = null; vigiarFila(); return;
  }
  if (a === 'salvarEstr'){ await api('/api/organizar', {acao: 'estrutura', estrutura: $('#oEstr').value}); await carregarOrg(); orgPlano = null; orgPrevia = null; return desenharOrg(); }
  if (a === 'verReorg'){ b.disabled = true; b.textContent = T('org.calculando'); orgPlano = await api('/api/organizar/reorganizar', {}); return desenharOrg(); }
  if (a === 'fecharReorg'){ orgPlano = null; return desenharOrg(); }
  if (a === 'aplicarReorg'){
    const n = orgPlano.mudancas.filter(m => !m.existe).length;
    if (!await perguntar(T('org.perg_reorg', {n}))) return;
    const r = await api('/api/organizar', {acao: 'reorganizar'}); if (r.erro) return avisar(r.erro);
    orgPlano = null; vigiarFila(); return;
  }
  if (a === 'desfazer'){ if (!await perguntar(T('org.perg_lote'))) return; await api('/api/organizar', {acao: 'desfazer', lote: b.dataset.l}); vigiarFila(); return; }
  if (a === 'addOrig'){ guardarOrigensTela(); org.origens.push({pasta: '', modo: 'mover', ativo: true}); orgAvancado = true; return desenharOrg(); }
  if (a === 'marcarTodos'){ org.itens.filter(x => !x.na_biblioteca && x.destino && !['serie', 'duplicado'].includes(x.status)).forEach(x => orgMarcados.add(x.video)); return desenharOrg(); }
  if (a === 'desmarcarTodos'){ orgMarcados.clear(); return desenharOrg(); }
  if (a === 'alternarLeg'){ org.mostrar_legendas = org.mostrar_legendas === false; await api('/api/organizar', {acao: 'mostrar_legendas', valor: org.mostrar_legendas}); return desenharOrg(); }
  if (a === 'google'){ const q = [it.lido.titulo || it.nome, it.lido.ano].filter(Boolean).join(' '); return api('/api/abrir', {google: T('org.google_q', {titulo: q})}); }
  if (a === 'excluir'){
    const pasta = it.video.slice(it.origem.length).replace(/^[\\/]/, '').split(/[\\/]/).length > 1;
    const msg = T('org.excluir_perg', {nome: it.nome}) + (pasta ? '\n' + T('org.excluir_pasta') : '');
    if (!await perguntar(msg)) return;
    const r = await api('/api/organizar', {acao: 'excluir', videos: [it.video]});
    if (r.erros && r.erros.length) avisar(r.erros.join('\n'));
    orgMarcados.delete(it.video); await carregarOrg(); return desenharOrg();
  }
  if (a === 'parear'){
    orgParear = {video, texto: it.lido.titulo || '', filmes: null}; desenharOrg();
    const r = await api('/api/organizar', {acao: 'filmes'}); if (!orgParear) return;
    orgParear.filmes = (r.filmes || []).filter(f => f.video !== video); return desenharOrg();
  }
  if (a === 'pfechar'){ orgParear = null; return desenharOrg(); }
  if (a === 'pescolher'){
    b.disabled = true; b.textContent = T('ficha.aplicando');
    const r = await api('/api/organizar', {acao: 'parear', legenda: video, video: b.dataset.pv});
    if (!r.ok) return avisar(r.erro || T('comum.nao_deu'));
    orgParear = null; await carregarOrg(); return desenharOrg();
  }
  if (a === 'tirarOrig'){ guardarOrigensTela(); org.origens.splice(+b.dataset.i, 1); return desenharOrg(); }
  if (a === 'salvarOrig'){ guardarOrigensTela(); await api('/api/organizar', {acao: 'origens', origens: org.origens}); await carregarOrg(); return desenharOrg(); }
});
function guardarOrigensTela(){
  el.querySelectorAll('[data-oativo]').forEach(i => { org.origens[+i.dataset.oativo].ativo = i.checked; });
  el.querySelectorAll('[data-oorig]').forEach(i => { org.origens[+i.dataset.oorig].pasta = i.value; });
}

// ------------------------------------------------------------ Configurações
const MOTORES = ['claude_cli', 'codex_cli', 'azure', 'claude_api', 'openai_api'].map(v => [v, T('motor.' + v)]);
function campoChave(id, rotulo, ajuda, servico){
  const tem = cfg.tem[id];
  return `<div class="campo"><label>${rotulo} ${tem ? `<span class="guardada">${T('cfg.guardada')}</span>` : ''}</label>
    <div class="lin"><input type="password" data-seg="${id}" class="${tem ? 'tem' : ''}" placeholder="${tem ? '••••••••••••••••' : T('cfg.cole')}" title="${tem ? T('cfg.guardada_dica') : ''}" autocomplete="off">
    ${servico ? `<button class="mini" data-testar="${servico}">${T('cfg.testar')}</button>` : ''}${tem ? `<button class="mini" data-apagar="${id}">${T('cfg.apagar')}</button>` : ''}</div>
    <small>${ajuda}</small></div>`;
}
async function desenharConfig(){
  await Promise.all([carregarCfg(), paisesProntos]);
  const aceitos = cfg.idiomas_aceitos;
  const todos = Object.entries(cfg.nomes_idiomas).sort((a, b) => a[1].localeCompare(b[1], LOC));
  el.innerHTML = `<div class="cab"><div class="tit"><h2 data-txt="cfg.titulo">${T('cfg.titulo')}</h2>
    <p class="sub">${T('cfg.sub')}</p></div>
    <div class="acoes"><button class="btn2" id="cAssist">${T('cfg.assistente')}</button></div></div>
    <div class="cfg-indice" role="navigation" data-bloco="cfg-indice"><div class="seg" data-seg="cfg">${[['tema', 'cfg.tema'], ['pastas', 'cfg.pastas'], ['vigia', 'cfg.vigia'], ['idiomas', 'cfg.idiomas_curto'], ['chaves', 'cfg.chaves'],
      ['titulos', 'cfg.titulos'], ['tradutor', 'cfg.tradutor']].map(([b, k]) => `<button data-irbloco="cfg-${b}" class="${b === 'tema' ? 'on' : ''}">${T(k)}</button>`).join('')}</div></div>
    <div class="bloco" data-bloco="cfg-tema"><h3>${T('cfg.tema')}</h3><div class="temas">${TEMAS.map(([v, n]) =>
      `<button class="tema ${(layout.tema || '') === v ? 'on' : ''}" data-escolher-tema="${v}">${miniTema(v)}<span>${n}</span></button>`).join('')}</div>
</div>
    ${window.Ingrid ? window.Ingrid.blocoConfig() : ''}
    <div class="bloco" data-bloco="cfg-pastas"><h3>${T('cfg.pastas')}</h3>
      ${['biblioteca', 'entrada', 'vigiar', 'legendas'].map(k => [k, T('cfg.p_' + k)]).map(([k, r]) =>
        `<div class="campo"><label>${r}</label><div class="lin"><input type="text" data-cfg="${k}" value="${esc(cfg[k])}"><button class="mini" data-pasta="${k}">${T('cfg.escolher')}</button></div></div>`).join('')}
      ${cfg.windows ? '' : `<label class="liga" style="margin-top:6px"><input type="checkbox" id="cInicio" ${cfg.atalho_inicio ? 'checked' : ''}> ${T('cfg.inicio')}</label>`}
      <label class="liga" style="margin-top:6px"><input type="checkbox" id="cOrgLeg" ${cfg.organizar_legendas !== false ? 'checked' : ''}> ${T('cfg.org_legendas')}</label></div>
    <div class="bloco" data-bloco="cfg-vigia" id="cVigia"></div>
    <div class="bloco hide" data-bloco="cfg-modelo" id="cModelo"></div>
    <div class="bloco" data-bloco="cfg-idiomas"><div class="campo" style="margin-bottom:16px"><label>${T('cfg.idioma_app')}</label><div class="lin"><select id="cIdiomaApp">${['pt', 'en'].map(v => `<option value="${v}" ${(cfg.idioma_app || 'pt') === v ? 'selected' : ''}>${T('app_idioma.' + v)}</option>`).join('')}</select></div>
      <small>${T('cfg.idioma_app_txt')}</small></div>
      <h3>${T('cfg.idiomas')}</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 6px">${T('cfg.idiomas_txt')}</p>
      <div class="idiomas" id="cAceitos">${aceitos.map((c, i) => `<span class="chip on" data-tira="${c}"><b>${i + 1}</b>${esc(cfg.nomes_idiomas[c] || c)}<i>×</i></span>`).join('')}</div>
      <select id="cAdd"><option value="">${T('cfg.add_idioma')}</option>${todos.filter(([c]) => !aceitos.includes(c)).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select>
      <div class="campo" style="margin-top:16px"><label>${T('cfg.pais')}</label><div class="lin">${campoPais(cfg.pais_nacional, 'id="cPais"')}</div>
        <small>${T('cfg.pais_txt')}</small></div></div>
    <div class="bloco" data-bloco="cfg-chaves"><h3>${T('cfg.chaves')}</h3>
      ${campoChave('tmdb', T('cfg.tmdb'), T('cfg.tmdb_txt'), 'tmdb')}${window.CCGuia ? CCGuia('tmdb') : ''}
      ${campoChave('os_chave', T('cfg.os'), T('cfg.os_txt'), 'os')}${window.CCGuia ? CCGuia('os') : ''}
      <div class="campo"><label>${T('cfg.os_usuario')}</label><div class="lin"><input type="text" data-cfg="os_usuario" value="${esc(cfg.os_usuario || '')}" autocomplete="off"></div>
        <small>${T('cfg.os_usuario_txt')}</small></div>
      ${campoChave('os_senha', T('cfg.os_senha'), T('cfg.os_senha_txt'), '')}
      <div class="msg" id="cTeste"></div></div>
    <div class="bloco" data-bloco="cfg-titulos"><h3>${T('cfg.titulos')}</h3>
      <div class="campo"><label>${T('cfg.idioma_titulos')}</label><div class="lin">
        <select data-cfg="idioma_titulos" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${[['en', T('cfg.ingles')], ['pt', T('cfg.portugues')], ['original', T('cfg.titulo_original')]].map(([v, n]) => `<option value="${v}" ${(cfg.idioma_titulos || 'en') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>${T('cfg.titulos_txt')}</small></div>
      <div class="campo"><label>${T('cfg.idioma_posters')}</label><div class="lin">
        <select data-cfg="idioma_posters" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${[['original', T('cfg.idioma_original')], ['en', T('cfg.ingles')], ['pt', T('cfg.portugues')]].map(([v, n]) => `<option value="${v}" ${(cfg.idioma_posters || 'original') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>${T('cfg.posters_txt')}</small></div></div>
    <div class="bloco" data-bloco="cfg-tradutor"><h3>${T('cfg.tradutor')}</h3>
      <div class="campo"><label>${T('cfg.tradutor_padrao')}</label><div class="lin">
        <select data-cfg="tradutor" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${MOTORES.map(([v, n]) => `<option value="${v}" ${cfg.tradutor === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>${T('cfg.tradutor_txt')}</small></div>
      <div class="campo"><label>${T('cfg.claude_cli')}</label><div class="lin"><button class="mini" data-testar="claude_cli">${T('cfg.testar')}</button></div>
        <small>${T('cfg.claude_cli_txt')}</small></div>
      <div class="campo"><label>${T('cfg.codex_cli')}</label><div class="lin"><button class="mini" data-testar="codex_cli">${T('cfg.testar')}</button></div>
        <small>${T('cfg.codex_cli_txt')}</small></div>
      ${campoChave('azure', T('cfg.azure'), T('cfg.azure_txt'), 'azure')}${window.CCGuia ? CCGuia('azure') : ''}
      <div class="campo"><label>${T('cfg.azure_regiao')}</label><div class="lin"><input type="text" data-cfg="azure_regiao" value="${esc(cfg.azure_regiao || '')}" placeholder="${T('cfg.azure_regiao_ex')}"></div>
        <small>${T('cfg.azure_regiao_txt')}</small></div>
      ${campoChave('anthropic', T('cfg.anthropic'), T('cfg.anthropic_txt'), 'claude_api')}
      ${campoChave('openai', T('cfg.openai'), T('cfg.openai_txt'), 'openai_api')}
      <details class="mais" open><summary>${T('cfg.modelos')}</summary>
        ${MOTORES.filter(([v]) => v !== 'azure').map(([v, n]) => { const atual = (cfg.modelos || {})[v] || '', lista = (cfg.modelos_disponiveis || {})[v] || [];
          return `<div class="campo"><label>${n}</label><div class="lin">
          <select data-modelo="${v}"><option value="">${T(v.endsWith('_cli') ? 'cfg.padrao_conta' : 'cfg.padrao_app')}</option>${lista.map(([id, nome]) => `<option value="${esc(id)}" ${id === atual ? 'selected' : ''}>${esc(nome)}</option>`).join('')}
          ${atual && !lista.some(([id]) => id === atual) ? `<option value="${esc(atual)}" selected>${esc(atual)}</option>` : ''}</select></div></div>`; }).join('')}
      </details>
      <div class="msg" id="cTeste2"></div></div>
    <div style="display:flex;gap:8px;align-items:center"><button class="btn2 forte" id="cSalvar">${T('cfg.salvar')}</button><span class="msg" id="cMsg"></span></div>`;
  desenharModelo(); desenharVigia();
}
// App instalado: o modelo de transcrição é baixado na primeira vez que for usado, ou por aqui
let modeloT = null;
async function desenharModelo(){
  clearTimeout(modeloT);
  const c = $('#cModelo');
  if (!c || CC.vista !== 'config') return;
  let m; try{ m = await api('/api/complementos'); } catch(_){ return; }
  if (!m || !m.instalado) return;
  const gb = mb => T('ficha.gb', {n: (mb / 1000).toLocaleString(LOC, {minimumFractionDigits: 1, maximumFractionDigits: 1})}), tf = m.tarefa;
  c.classList.remove('hide');
  c.innerHTML = `<h3>${T('mod.titulo')}</h3>` + (m.pronto
    ? `<div class="modelo"><div><b>${T('mod.pronto')}</b><small>${T('mod.ocupa', {gb: gb(m.ocupado_mb)})}</small></div></div>`
    : tf ? `<div class="modelo"><div><b>${esc(tf.detalhe)}</b><small>${T('mod.continuar')}</small></div>
        <button class="btn2" data-modelo-cancelar="${esc(tf.id)}">${T('mod.cancelar')}</button></div>
        <div class="modelo-barra" role="progressbar" aria-valuenow="${Math.round(tf.pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${tf.pct.toFixed(1)}%"></i></div>`
    : `<div class="modelo"><div><b>${T('mod.falta', {gb: gb(m.falta_mb)})}</b><small>${T('mod.falta_txt')}${m.nvidia ? T('mod.nvidia') : ''}</small></div>
        <button class="btn2 forte" data-modelo-baixar>${T('mod.baixar')}</button></div>`);
  if (tf) modeloT = setTimeout(desenharModelo, 1000);
}
// índice de Configurações: a pílula acompanha a seção que está na tela (e vai direto para a clicada)
let indiceFixo = 0;
function marcarIndice(bloco, segurar){
  if (segurar) indiceFixo = Date.now() + segurar;
  el.querySelectorAll('.cfg-indice [data-irbloco]').forEach(b => b.classList.toggle('on', b.dataset.irbloco === bloco));
}
document.addEventListener('scroll', e => {
  if (CC.vista !== 'config' || !e.target.querySelector) return;
  const ind = el.querySelector('.cfg-indice'); if (!ind || !e.target.contains(ind)) return;
  ind.classList.toggle('preso', ind.getBoundingClientRect().top - e.target.getBoundingClientRect().top < 2);  // grudou em cima
  if (Date.now() < indiceFixo) return;
  const linha = ind.getBoundingClientRect().bottom + 40;
  let atual = 'cfg-tema';
  ind.querySelectorAll('[data-irbloco]').forEach(b => { const n = el.querySelector(`[data-bloco="${b.dataset.irbloco}"]`); if (n && n.getBoundingClientRect().top <= linha) atual = b.dataset.irbloco; });
  if (e.target.scrollTop + e.target.clientHeight >= e.target.scrollHeight - 4){ const ult = [...ind.querySelectorAll('[data-irbloco]')].pop(); if (ult) atual = ult.dataset.irbloco; }
  const on = ind.querySelector('.on'); if (!on || on.dataset.irbloco !== atual) marcarIndice(atual);
}, true);
el.addEventListener('click', async e => {
  if (CC.vista !== 'config') return;
  const t = e.target;
  const ir = t.closest('[data-irbloco]');
  if (ir){ const n = el.querySelector(`[data-bloco="${ir.dataset.irbloco}"]`); marcarIndice(ir.dataset.irbloco, 900);
    if (n) n.scrollIntoView({block: 'start', behavior: 'smooth'}); return; }
  if (t.closest('[data-modelo-baixar]')){ await api('/api/complementos', {}); return desenharModelo(); }
  const mc = t.closest('[data-modelo-cancelar]');
  if (mc){ await api('/api/cancelar', {id: mc.dataset.modeloCancelar}); modeloT = setTimeout(desenharModelo, 800); return; }
  const tira = t.closest('[data-tira]');
  if (tira){ if (cfg.idiomas_aceitos.length <= 1) return; await api('/api/config', {idiomas_aceitos: cfg.idiomas_aceitos.filter(c => c !== tira.dataset.tira)}); carregarBib(); return desenharConfig(); }
  const p = t.closest('[data-pasta]');
  if (p){ const r = await api('/api/escolher', {tipo: 'pasta', inicial: cfg[p.dataset.pasta]}); if ((r.arquivos || r.caminhos || [])[0]) el.querySelector(`[data-cfg="${p.dataset.pasta}"]`).value = (r.arquivos || r.caminhos)[0]; return; }
  const ap = t.closest('[data-apagar]');
  if (ap){ if (!await perguntar(T('cfg.apagar_chave'))) return; await api('/api/config', {segredos: {[ap.dataset.apagar]: ''}}); carregarBib(); return desenharConfig(); }
  const ts = t.closest('[data-testar]');
  if (ts){ await salvarConfig(true); const m = ts.closest('[data-bloco]').querySelector('.msg'); m.textContent = T('cfg.testando'); m.className = 'msg';
    const r = await api('/api/testar', {servico: ts.dataset.testar}); m.textContent = r.msg; m.className = 'msg ' + (r.ok ? 'ok' : 'err'); return; }
  if (t.closest('#cSalvar')) return salvarConfig();
  if (t.closest('#cAssist') && window.CCAssistente) return window.CCAssistente();
  const bt = t.closest('[data-escolher-tema]');
  if (bt){ window.CCTema.trocar(bt.dataset.escolherTema); return; }
});
el.addEventListener('change', async e => {
  if (CC.vista !== 'config') return;
  if (e.target.id === 'cAdd' && e.target.value){ await api('/api/config', {idiomas_aceitos: cfg.idiomas_aceitos.concat([e.target.value])}); carregarBib(); desenharConfig(); }
  if (e.target.dataset.cfg === 'idioma_titulos'){ await api('/api/config', {idioma_titulos: e.target.value}); await carregarBib(); }
  if (e.target.dataset.cfg === 'idioma_posters'){ await api('/api/config', {idioma_posters: e.target.value}); await carregarBib(); await api('/api/biblioteca/ler', {}); CC.atualizar(); }
  if (e.target.id === 'cIdiomaApp'){ await api('/api/config', {idioma_app: e.target.value}); const u = new URL(location.href); u.searchParams.delete('assistente'); u.searchParams.set('vista', 'config'); location.href = u.href; return; }
  if (e.target.id === 'cPais'){
    const c = codigoPais(e.target.value);
    if (c === null){ e.target.value = cfg.pais_nacional || ''; return; }
    await api('/api/config', {pais_nacional: c}); await carregarCfg(); await carregarBib(); return;
  }
  if (e.target.id === 'cInicio'){ await api('/api/config', {iniciar_com_windows: e.target.checked}); }
  if (e.target.id === 'cOrgLeg'){ cfg = await api('/api/config', {organizar_legendas: e.target.checked}); }
});
async function salvarConfig(quieto){
  const d = {segredos: {}};
  el.querySelectorAll('[data-cfg]').forEach(i => d[i.dataset.cfg] = i.value);
  el.querySelectorAll('[data-seg]').forEach(i => { if (i.value.trim()) d.segredos[i.dataset.seg] = i.value.trim(); });
  d.modelos = {}; el.querySelectorAll('[data-modelo]').forEach(i => d.modelos[i.dataset.modelo] = i.value.trim());
  cfg = await api('/api/config', d);
  await carregarBib();
  if (!quieto){ await desenharConfig(); const m = $('#cMsg'); m.textContent = T('cfg.salvo'); m.className = 'msg ok'; }
  else el.querySelectorAll('[data-seg]').forEach(i => i.value = '');
}

// ------------------------------------------------------------ tema
// Até a 1.3.8 havia um editor de layout (cores, fontes, textos e ordem dos blocos). Na 1.4.0 os temas ficaram
// fechados: do layout.json só vale o tema escolhido.
let layout = {};
let salvarT = null;
function salvarLayout(){ clearTimeout(salvarT); salvarT = setTimeout(() => api('/api/layout', {tema: layout.tema || ''}), 400); }
const editando = () => false;
function migrarLayout(){ layout = {tema: layout.tema || ''}; }

const TEMAS = [['', T('tema.cinema')], ['cinemateca', T('tema.cinemateca')], ['escuro', T('tema.escuro')], ['papel', T('tema.papel')],
  ['mosfilm', 'Mosfilm'], ['technicolor', 'Technicolor'], ['noir', 'Noir'], ['giallo', 'Giallo'], ['neon', 'Neon'],
  ['budapeste', 'Wes Anderson'], ['twinpeaks', 'The Black Lodge'], ['swan', 'The Swan']];
// miniatura do tema: uma janelinha do app nas cores dele (menu, título, cartão e botão); os temas com imagem
// ganham um pedaço dela (temas-imagens.css). A paleta vem de [data-mini="<tema>"], a mesma do tema de verdade.
const miniTema = v => `<span class="mini-tema" data-mini="${v || 'cinema'}" aria-hidden="true"><i class="m-lado"></i><i class="m-tit"></i><i class="m-txt"></i><i class="m-card"></i><i class="m-bt"></i></span>`;
window.CCMiniTema = miniTema;
function aplicarLayout(){
  const tema = new URLSearchParams(location.search).get('tema') ?? layout.tema;  // ?tema=... só para ver, sem salvar
  const raiz = document.documentElement;
  if (tema && TEMAS.some(([v]) => v === tema)) raiz.dataset.tema = tema; else delete raiz.dataset.tema;
  // barra de título da janela (Edge/Chrome em modo app) na mesma cor do fundo do tema
  const fundo = getComputedStyle(raiz).getPropertyValue('--bg').trim();
  if (fundo){ let m = document.querySelector('meta[name="theme-color"]'); if (!m){ m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); } m.content = fundo;
    // janela própria (pywebview): pinta a barra de título do Windows
    const pinta = () => window.pywebview && window.pywebview.api && window.pywebview.api.cor_barra(fundo);
    if (window.pywebview && window.pywebview.api) pinta(); else window.addEventListener('pywebviewready', pinta, {once: true}); }
}
function aplicarOrdens(){}

// ------------------------------------------------------------ início
// caixinha do The Swan: digitar os números para entrar no tema (easter egg: a caixinha não diz o que digitar).
// Errou: a caixinha some, o placar de plaquinhas (como o da estação) gira e para nos hieróglifos,
// e a tela se enche de "System Failure". Acertou: "Executado." e o tema muda. Esc ou clique fora pula.
const portaSwan = (() => {
  const G = {
    passaro:'<path d="M9 44 L14 30 Q16 20 24 18 Q29 17 31 21 L36 22 L31 25 Q30 34 26 40 L33 50 M22 41 L20 50 M14 30 L6 34" />',
    pena:'<path d="M20 52 L20 46 Q11 34 15 18 Q18 8 20 6 Q24 14 25 24 Q26 38 20 46" /><path d="M20 46 L21 16" />',
    cajado:'<path d="M17 54 L23 12 Q24 6 30 8 Q34 10 31 15" /><path d="M14 54 L20 54" />',
    agua:'<path d="M4 26 L9 21 L14 26 L19 21 L24 26 L29 21 L34 26 L39 21" /><path d="M4 36 L9 31 L14 36 L19 31 L24 36 L29 31 L34 36 L39 31" />',
    olho:'<path d="M5 28 Q21 14 37 28 Q21 38 5 28 Z" /><circle cx="21" cy="27" r="4" /><path d="M16 35 L12 48 M24 35 Q30 44 34 42" />',
    ankh:'<ellipse cx="21" cy="17" rx="7" ry="9" /><path d="M21 26 L21 54 M9 30 L33 30" />',
    junco:'<path d="M21 54 L21 12 M21 12 Q12 10 13 4 M21 12 Q30 10 29 4 M21 20 Q14 18 14 14" />',
    cesto:'<path d="M6 36 Q21 50 36 36 Z" /><path d="M10 30 L32 30" />'
  };
  const NOMES = Object.keys(G);
  const svg = k => `<svg viewBox="0 0 42 60" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${G[k]}</svg>`;
  const FINAL = ['pena', 'olho', 'cajado', 'passaro', 'junco'];  // onde cada plaquinha para
  const NUM = '4 8 15 16 23 42';
  const semMov = matchMedia('(prefers-reduced-motion: reduce)');
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const digito = () => ({d: String(Math.floor(Math.random() * 10))});
  const glifo = () => ({g: NOMES[Math.floor(Math.random() * NOMES.length)]});

  // letras de terminal antigo: fonte de pixels 5x7 desenhada aqui (sem arquivo de fonte)
  const PX = {
    '0':['01110','10001','10011','10101','11001','10001','01110'], '1':['00100','01100','00100','00100','00100','00100','01110'],
    '2':['01110','10001','00001','00010','00100','01000','11111'], '3':['11111','00010','00100','00010','00001','10001','01110'],
    '4':['00010','00110','01010','10010','11111','00010','00010'], '5':['11111','10000','11110','00001','00001','10001','01110'],
    '6':['00110','01000','10000','11110','10001','10001','01110'], '7':['11111','00001','00010','00100','01000','01000','01000'],
    '8':['01110','10001','10001','01110','10001','10001','01110'], '9':['01110','10001','10001','01111','00001','00010','01100'],
    '>':['01000','00100','00010','00001','00010','00100','01000'], ':':['00000','01100','01100','00000','01100','01100','00000'],
    ' ':['00000','00000','00000','00000','00000','00000','00000'], '-':['00000','00000','00000','11111','00000','00000','00000'],
    '?':['01110','10001','00001','00010','00100','00000','00100']
  };
  const pixels = txt => [...txt].map(c => { const m = PX[c] || PX['?'];
    return `<svg class="px${c === ' ' ? ' esp' : ''}" viewBox="0 0 6 7" aria-hidden="true">${m.map((l, y) => [...l].map((b, x) => b === '1' ? `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>` : '').join('')).join('')}</svg>`; }).join('');

  // som: um "clac" curto de ruído filtrado, gerado na hora
  let ac = null, ultimo = 0;
  function clac(forte){
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime; if (t - ultimo < .022) return; ultimo = t;
      const n = Math.floor(ac.sampleRate * .03), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * .12));
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = forte ? 1600 : 2600 + Math.random() * 900; f.Q.value = 1.3;
      g.gain.value = forte ? .5 : .18;
      s.connect(f).connect(g).connect(ac.destination); s.start();
    } catch (e) {}
  }

  // uma plaquinha split-flap
  function criaFlap(tipo){
    const el = document.createElement('div');
    el.className = 'flap ' + tipo;
    el.innerHTML = ['half top', 'half bot', 'leaf top', 'leaf bot'].map(c => `<div class="${c}"><div class="face"></div></div>`).join('');
    const [hT, hB, lT, lB] = [...el.children].map(c => c.firstChild);
    const pinta = (f, v) => { if (v.g){ f.className = 'face g'; f.innerHTML = svg(v.g); } else { f.className = 'face d'; f.textContent = v.d; } };
    let atual = {d: '0'};
    [hT, hB].forEach(f => pinta(f, atual));
    const folhaT = el.children[2], folhaB = el.children[3];
    return {
      el,
      set(v){ atual = v; [hT, hB].forEach(f => pinta(f, v)); },
      async vira(novo, ms){
        pinta(lT, atual); pinta(hT, novo); pinta(lB, novo);
        folhaT.style.visibility = 'visible';
        await folhaT.animate([{transform: 'rotateX(0)', filter: 'brightness(1)'}, {transform: 'rotateX(-90deg)', filter: 'brightness(.5)'}], {duration: ms / 2, easing: 'ease-in'}).finished.catch(() => {});
        folhaT.style.visibility = 'hidden'; folhaB.style.visibility = 'visible';
        await folhaB.animate([{transform: 'rotateX(90deg)', filter: 'brightness(.5)'}, {transform: 'rotateX(0)', filter: 'brightness(1)'}], {duration: ms / 2, easing: 'ease-out'}).finished.catch(() => {});
        pinta(hB, novo); folhaB.style.visibility = 'hidden';
        atual = novo;
      }
    };
  }

  // gira rápido até "paraEm", desacelera e cai no valor final
  async function gira(f, {viraGlifoEm, paraEm, final, ctl}){
    const t0 = performance.now(), freio = [70, 100, 140, 200], tFreio = freio.reduce((a, b) => a + b, 0);
    while (!ctl.parar && performance.now() - t0 < paraEm - tFreio){
      await f.vira(performance.now() - t0 > viraGlifoEm ? glifo() : digito(), 44); clac();
    }
    for (let i = 0; i < freio.length && !ctl.parar; i++){
      const ult = i === freio.length - 1;
      await f.vira(ult ? final : (final.g ? glifo() : digito()), freio[i]); clac(ult);
    }
    f.set(final);
  }

  return function portaSwan(fim){
    const f = document.createElement('div'); f.id = 'swanPorta';
    f.innerHTML = `<div class="flood" aria-hidden="true"></div><div class="sp-caixa" role="dialog" aria-label="Terminal">
      <label class="sp-lin"><span class="sp-tela" aria-hidden="true"><span class="sp-prompt">${pixels('>:')}</span><span class="sp-txt"></span></span><input id="spNum" autocomplete="off" spellcheck="false" inputmode="numeric" aria-label="&gt;:"></label>
      <div class="sp-msg" id="spMsg"></div>
      </div><div class="placar"><div class="janela"></div><div class="janela"></div></div>`;
    document.body.appendChild(f);
    const [jM, jS] = f.querySelectorAll('.janela');
    const flaps = ['min', 'min', 'min', 'seg', 'seg'].map(criaFlap);
    flaps.forEach((x, k) => (k < 3 ? jM : jS).appendChild(x.el));
    const i = f.querySelector('#spNum'); i.focus();
    // o que se digita aparece em pixels, com o cursor de bloco sempre no fim (como no terminal da série)
    const tela = f.querySelector('.sp-txt');
    // tudo numa linha só: as letras diminuem quando o texto não cabe na caixa
    const mostra = () => {
      const v = i.value.replace(/\s+/g, ' ').slice(-60), esp = (v.match(/ /g) || []).length, n = v.length - esp;
      tela.style.setProperty('--pw', Math.max(6, Math.min(26, tela.clientWidth / (n * 1.2 + esp * .65 + 1.2))) + 'px');
      tela.innerHTML = pixels(v) + '<span class="sp-cursor"></span>'; i.setSelectionRange(i.value.length, i.value.length);
    };
    mostra(); i.addEventListener('input', mostra); addEventListener('resize', () => f.isConnected && mostra()); i.addEventListener('keyup', mostra); i.addEventListener('blur', () => { if (!i.disabled) setTimeout(() => i.focus(), 0); });
    const ctl = {parar: false};
    let feito = false;
    const sair = ok => { if (feito) return; feito = true; ctl.parar = true; f.remove(); fim(ok); };

    async function falha(){
      f.classList.add('erro', 'mostra'); i.disabled = true; f.tabIndex = -1; f.focus();
      if (semMov.matches){ flaps.forEach((x, k) => x.set({g: FINAL[k]})); await espera(1400); return sair(false); }
      flaps.forEach((x, k) => x.set({d: '10800'[k]}));  // o relógio mostra 108:00 parado, só o tempo de ler
      await espera(900);
      if (ctl.parar) return;
      await Promise.all(flaps.map((x, k) => gira(x, {
        ctl, final: {g: FINAL[k]},
        viraGlifoEm: k >= 3 ? 280 : 560 + (2 - k) * 90,   // os segundos ficam vermelhos primeiro
        paraEm: 1100 + (4 - k) * 280                       // param da direita para a esquerda
      })));
      if (ctl.parar) return;
      const fl = f.querySelector('.flood'); f.classList.add('falha');
      for (let n = 0; n < 400 && !ctl.parar && fl.scrollHeight <= innerHeight + 40; n++){ fl.textContent += 'System Failure'.repeat(4); await espera(22); }
      await espera(1300);
      sair(false);
    }
    async function acerto(){
      f.classList.add('ok'); i.disabled = true; f.querySelector('#spMsg').textContent = T('swan.executado');
      await espera(700); sair(true);
    }

    i.addEventListener('keydown', e => {
      if (e.key === 'Escape') return sair(false);
      if (e.key !== 'Enter' || i.disabled) return;
      i.value.replace(/[^0-9]+/g, ' ').trim() === NUM ? acerto() : falha();
    });
    f.addEventListener('keydown', e => { if (e.key === 'Escape') sair(false); });
    f.addEventListener('mousedown', e => { if (e.target === f) sair(false); });
  };
})();
window.CCTema = {lista: TEMAS, atual: () => layout.tema || '',
  trocar(v){
    // The Swan só abre com os números certos; errou, fica no tema de antes
    if (v === 'swan' && layout.tema !== 'swan' && !this.liberado) return portaSwan(ok => { if (ok){ this.liberado = true; this.trocar(v); this.liberado = false; } });
    layout.tema = v; layout.cores = {}; aplicarLayout(); salvarLayout();
    document.querySelectorAll('[data-escolher-tema]').forEach(x => x.classList.toggle('on', x.dataset.escolherTema === v));
    document.dispatchEvent(new CustomEvent('cc-tema')); }};
window.CCX = {mostrar(v){
  if (v === 'biblioteca'){ if (bib) desenharBib(); else carregarBib().then(desenharBib); if (!cfg) carregarCfg().then(() => CC.vista === 'biblioteca' && desenharBib()); }
  if (v === 'organizar'){ if (org) desenharOrg(); Promise.all([carregarOrg(), cfg || carregarCfg()]).then(() => CC.vista === 'organizar' && desenharOrg()); }
  if (v === 'plex' && window.CCPlex) window.CCPlex.mostrar();
  if (v === 'config') desenharConfig().then(() => CC.vista === 'config' && aplicarOrdens());
}};
(async () => {
  layout = await api('/api/layout').catch(() => ({})) || {};
  migrarLayout();
  aplicarLayout();
  await Promise.all([carregarCfg(), carregarBib(), paisesProntos]);
  if (['biblioteca', 'config', 'organizar', 'plex'].includes(CC.vista)) CC.mostrar(CC.vista);
  vigiarFila();
  setInterval(vigiarFila, 3000);
})();
})();
