// Biblioteca, Entrada, Configurações e modo de edição do layout.
(() => {
const CC = window.CC;
const {api, esc} = CC;
const $ = s => document.querySelector(s);
const el = $('#largo');

const ROTULO = {ok: 'Legendados', verificar: 'Conferir sincronia', traduzir: 'Traduzir',
  sem_legenda: 'Sem legenda', nacional: 'Nacionais', ignorado: 'Ignorados'};
const SELO = {ok: 'legendado', verificar: 'conferir sincronia', traduzir: 'traduzir', sem_legenda: 'sem legenda', nacional: 'nacional', ignorado: 'pendência ignorada'};
const PENDENTE = {verificar: 'Conferir sincronia', traduzir: 'Traduzir', sem_legenda: 'Sem legenda'};  // o que o pôster avisa
const ORDEM_STATUS = ['sem_legenda', 'traduzir', 'verificar', 'ok', 'nacional', 'ignorado'];

// países (código ISO -> nome em inglês, o das pastas); o nome na tela vem no idioma do app
let PAISES = {};
const nomesPais = (() => { try{ return new Intl.DisplayNames([document.documentElement.lang || 'pt-BR'], {type: 'region'}); }catch(_){ return null; } })();
const nomePais = c => { if (!c) return ''; let n = ''; try{ n = nomesPais && nomesPais.of(c); }catch(_){} return n && n !== c ? n : (PAISES[c] || c); };
const listaPaises = () => Object.keys(PAISES).map(c => [c, nomePais(c)]).sort((a, b) => a[1].localeCompare(b[1], document.documentElement.lang || 'pt-BR'));
// campo com busca: escreve parte do nome e escolhe na lista
function campoPais(atual, attrs){
  return `<input type="search" ${attrs} list="lPaises" value="${esc(atual ? nomePais(atual) : 'Nenhum')}" placeholder="Digite para buscar" autocomplete="off">
    <datalist id="lPaises"><option value="Nenhum">${listaPaises().map(([, n]) => `<option value="${esc(n)}">`).join('')}</datalist>`;
}
// nome digitado -> código ("" = nenhum; null = não achou)
function codigoPais(nome){
  nome = String(nome || '').trim().toLowerCase();
  if (!nome || nome === 'nenhum') return '';
  const a = listaPaises().find(([c, n]) => n.toLowerCase() === nome || c.toLowerCase() === nome || (PAISES[c] || '').toLowerCase() === nome);
  return a ? a[0] : null;
}
const paisesProntos = fetch('/web/paises.json').then(r => r.json()).then(d => { PAISES = d; }).catch(() => {});
window.CCPaises = {nome: nomePais, campo: campoPais, codigo: codigoPais};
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
function opcoes(lista){ return [...new Set(lista.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR')); }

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
    (!usa('imagem') || (filtro.imagem === 'sim') === !!f.queimada) &&
    (!q || [f.titulo, f.titulo_exibir, f.titulo_pt, f.titulo_original, ...Object.values(f.titulos || {}), ...(f.diretores || [])].some(x => (x || '').toLowerCase().includes(q))));
  const cmp = {
    titulo: (a, b) => a.titulo_exibir.localeCompare(b.titulo_exibir, 'pt-BR'),
    ano: (a, b) => (a.ano || '').localeCompare(b.ano || '') || a.titulo.localeCompare(b.titulo, 'pt-BR'),
    recentes: (a, b) => b.adicionado - a.adicionado,
    pais: (a, b) => (a.pais_nome || '').localeCompare(b.pais_nome || '') || a.titulo.localeCompare(b.titulo, 'pt-BR'),
    status: (a, b) => ORDEM_STATUS.indexOf(a.status) - ORDEM_STATUS.indexOf(b.status) || a.titulo.localeCompare(b.titulo, 'pt-BR'),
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
  if (atual === 'verificar') lote.push(`<button class="btn2" data-lote="verificar">Verificar e corrigir a sincronia dos ${n}</button>`);
  if (atual === 'sem_legenda' || atual === 'traduzir') lote.push(`<button class="btn2" data-lote="buscar_auto" ${bib.tem_os ? '' : 'disabled title="Coloque a chave do OpenSubtitles em Configurações"'}>Buscar legendas para os ${n}</button>`);
  if (atual === 'traduzir') lote.push(`<button class="btn2" data-lote="traduzir">Traduzir os ${n}</button>`);
  if (atual === 'sem_legenda') lote.push(`<button class="btn2" data-lote="transcrever">Transcrever os ${n} com o Whisper</button>`);
  return `<div class="bloco" data-bloco="pendencias"><div class="abas"><button class="todos ${atual ? '' : 'on'}" data-st="">Todos <b>${bib.filmes.length}</b></button><div class="pend">${ORDEM_STATUS.filter(s => cont[s] || atual === s || editando()).map(s =>
    `<button class="s-${s} ${atual === s ? 'on' : ''}" data-st="${s}"><span data-txt="aba.${s}">${esc(ROTULO[s])}</span> <b>${cont[s]}</b></button>`).join('')}</div>${pendOkHtml()}</div>
    ${lote.length ? `<div class="lote">${lote.join('')}</div>` : ''}</div>`;
}

function blocoFiltros(){
  // cada lista só mostra o que existe nos filmes que passam pelos outros filtros (País = Alemanha → diretores com filme alemão)
  const de = (k, pega) => { const v = opcoes(filtrados(k).flatMap(f => [].concat(pega(f) || []))); if (filtro[k] && !v.includes(filtro[k])) v.unshift(filtro[k]); return v; };
  const extras = ['diretor', 'pais', 'decada', 'genero', 'idioma', 'qualidade', 'imagem'].filter(k => filtro[k]).length;
  const algum = extras || busca || filtro.status;
  return `<div class="bloco" data-bloco="filtros"><div class="filtros">
    <input type="search" id="bBusca" aria-label="Buscar título ou diretor" placeholder="Título ou diretor" value="${esc(busca)}">
    <select id="bOrdem" aria-label="Ordem dos filmes">${[['titulo', 'Por título'], ['ano', 'Por ano'], ['recentes', 'Mais recentes'], ['pais', 'Por país'], ['status', 'Pendências primeiro']].map(([v, t]) =>
      `<option value="${v}" ${v === ordem ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <button class="mini ${filtrosMais ? 'on' : ''}" id="bMais" aria-expanded="${filtrosMais}">Filtros${extras ? ` (${extras})` : ''}</button></div>
    ${filtrosMais ? `<div class="mais-filtros">
    ${sel('diretor', 'Diretor', 'Todos', de('diretor', f => f.diretores), filtro.diretor)}
    ${sel('pais', 'País', 'Todos', de('pais', f => f.pais_nome), filtro.pais)}
    ${sel('decada', 'Década', 'Todas', de('decada', f => decada(f.ano)), filtro.decada)}
    ${sel('genero', 'Gênero', 'Todos', de('genero', f => f.generos), filtro.genero)}
    ${sel('idioma', 'Idioma original', 'Todos', de('idioma', f => f.idioma_original), filtro.idioma, nomeIdioma)}
    ${sel('qualidade', 'Qualidade', 'Todas', de('qualidade', f => f.qualidade), filtro.qualidade)}
    ${sel('imagem', 'Legenda na imagem', 'Tanto faz', ['sim', 'nao'], filtro.imagem, v => v === 'sim' ? 'Com' : 'Sem')}
    <div class="acoes-f"><button class="mini" id="bLimpar" ${algum ? '' : 'disabled'}>Limpar</button><button class="mini" id="bSalvarVisao" title="Guarda estes filtros com um nome, para voltar a eles com um clique" ${algum ? '' : 'disabled'}>Salvar visão</button></div></div>` : ''}</div>`;
}

function blocoVisoes(){
  const vs = (cfg && cfg.visoes) || [];
  if (!vs.length && !editando()) return '';
  return `<div class="bloco" data-bloco="visoes"><div class="chips">
    ${vs.map((v, i) => `<span class="chip ${visaoAtiva === v.nome ? 'on' : ''}" data-vi="${i}">${esc(v.nome)}<i data-del="${i}" title="Apagar">×</i></span>`).join('') || '<span class="sub">As visões salvas aparecem aqui.</span>'}</div></div>`;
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
    ${PENDENTE[f.status] ? `<div class="av">${PENDENTE[f.status]}</div>` : f.status === 'ignorado' ? '<div class="av ig">Pendência ignorada</div>' : ''}</div>`;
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
  const aviso = cenaAviso ? `<div class="cena-aviso" role="status"><span>${esc(cenaAviso.texto)}</span>${cenaAviso.desfazer ? '<button class="mini" data-cena="desfazer">Desfazer</button>' : ''}</div>` : '';
  carVistos = ps.map(f => f.id).join() + '|' + (cenaAviso ? cenaAviso.texto : '');
  if (!ps.length) return aviso ? `<section class="faixa so-aviso">${aviso}</section>` : '';
  const i = carMeio(ps), n = ps.length;
  return `<section class="faixa" aria-label="Filmes que precisam de você">
    <div class="fx-tit"><h2>${n === 1 ? '1 filme precisa de você' : `${n} filmes precisam de você`}</h2><p>Clique no pôster do meio para ver o que falta.</p></div>
    <div class="palco" tabindex="0" aria-roledescription="carrossel">
      ${ps.map((f, k) => `<button class="pc" data-pc="${k}" aria-label="${esc(f.titulo_exibir)}: ${esc(PENDENTE[f.status])}"><span class="cap">${capa(f)}</span>
        <span class="pc-tag">${esc(PENDENTE[f.status])}</span><span class="nm" dir="auto">${esc(f.titulo_exibir)}</span></button>`).join('')}
      <button class="seta esq" data-car="-1" aria-label="Filme anterior">‹</button><button class="seta dir" data-car="1" aria-label="Próximo filme">›</button>
    </div>
    <div class="car-painel-lugar">${carAberto ? painelCarHtml(ps[i]) : ''}</div>
    ${aviso}</section>`;
}
// o painel embaixo do carrossel: o que falta no filme do meio e os botões que resolvem
function painelCarHtml(f){
  const sub = [original(f) ? `<bdi>${esc(original(f))}</bdi>` : '', esc(f.ano)].filter(Boolean).join(' · ');
  const sub2 = [f.pais_nome, (f.diretores || [])[0]].filter(Boolean).map(esc).join(' · ');
  const b = (a, t, forte, dica) => `<button class="btn2 ${forte ? 'forte' : ''}" data-cena="${a}" ${dica ? `disabled title="${dica}"` : ''}>${t}</button>`;
  const semOs = bib.tem_os ? '' : 'Coloque a chave do OpenSubtitles em Configurações';
  let fala, bts = [];
  if (f.status === 'sem_legenda'){
    fala = `Não achei legenda em ${esc(ACEITA())} para este filme.<br>O que você quer fazer?`;
    bts = [b('buscar_auto', 'Buscar legenda', !semOs, semOs), b('transcrever', 'Transcrever o áudio', !!semOs), b('queimada', 'Já tem na imagem')];
  } else if (f.status === 'traduzir'){
    fala = `Este filme ainda não tem legenda em ${esc(ACEITA())}.<br>Traduzo a que ele tem?`;
    bts = [b('traduzir', 'Traduzir', true), b('buscar_auto', 'Buscar legenda', false, semOs)];
  } else {
    fala = 'A legenda deste filme não foi conferida.<br>Vejo se está no tempo certo?';
    bts = [b('verificar', 'Conferir sincronia', true)];
  }
  bts.push(b('ignorar', 'Ignorar pendência'), b('ficha', 'Abrir ficha'));
  return `<div class="car-painel" role="region" aria-label="${esc(f.titulo_exibir)}"><button class="mini fx-fechar" data-cena="fechar">Fechar ✕</button>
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
    b.classList.toggle('meio', !d); b.classList.toggle('lado', !!d); b.classList.toggle('some', some);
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
  if (CC.vista !== 'biblioteca') return;
  const velho = el.querySelector('.faixa'), html = faixaHtml();
  const foco = velho && velho.contains(document.activeElement);
  if (velho && html) velho.outerHTML = html;
  else if (velho) velho.remove();
  else if (html) el.insertAdjacentHTML('afterbegin', html);
  ligarFaixa();
  if (foco){ const p = el.querySelector('.palco'); if (p) p.focus(); }
  const ok = el.querySelector('.abas .pend-ok'); if (ok) ok.outerHTML = pendOkHtml();
}
// sem pendências não há faixa: só um aviso discreto na linha das abas
function pendOkHtml(){
  if (!bib.filmes.length || pendentes().length) return '<span class="pend-ok" hidden></span>';
  return `<span class="pend-ok">${pendentesNaFila() ? 'Está tudo na fila. Aviso quando terminar.' : 'Nenhum filme esperando por você'}</span>`;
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
  if (pc.classList.contains('lado')){ carIr(+pc.dataset.pc); return true; }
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
    if (r.ok === false) return avisar(r.erro || 'Não deu certo.');
    cenaAviso = {texto: `“${f.titulo_exibir}” saiu das pendências. Ele fica em Ignorados.`, desfazer: f.id, rota: 'ignorar'};
    await carregarBib(); return desenharBib();
  }
  if (a === 'queimada'){
    const r = await api('/api/filme/queimada', {id: f.id, idioma: bib.aceitos[0]});
    if (r.ok === false) return avisar(r.erro || 'Não deu certo.');
    cenaAviso = {texto: `“${f.titulo_exibir}” agora conta como legendado em ${ACEITA()}.`, desfazer: f.id};
    await carregarBib(); return desenharBib();
  }
  if (a === 'transcrever' && !await perguntar(`Transcrever “${f.titulo_exibir}” com o Whisper no idioma ${f.idioma_original ? nomeIdioma(f.idioma_original) : 'detectado'}? Leva alguns minutos.`)) return;
  const r = await api('/api/biblioteca/acao', {acao: a, ids: [f.id]});
  const erro = r.erro || (r.erros || [])[0];
  if (erro) return avisar(erro);
  const nome = {buscar_auto: 'Busca de legenda', transcrever: 'Transcrição', traduzir: 'Tradução', verificar: 'Conferência da sincronia'}[a];
  cenaAviso = {texto: `${nome} de “${f.titulo_exibir}” na fila.`};
  CC.atualizar(); await vigiarFila(); redesenharFaixa();
}

function blocoGrade(){
  const fs = filtrados();
  return `<div data-bloco="grade" style="position:relative"><div class="grade">${fs.map(cartao).join('') ||
    '<div class="vazio2">Nenhum filme com esses filtros.</div>'}</div></div>`;
}

function avisoChaves(){
  if (!bib.filmes.length) return `<div class="bloco aviso-chave">A biblioteca ainda não foi lida. Clique em <b>Ler biblioteca</b> (leva alguns minutos na primeira vez).</div>`;
  const falta = [];
  if (!bib.tem_tmdb) falta.push('a chave do <b>TMDB</b> (pôsteres, diretor, gênero e idioma original)');
  if (!bib.tem_os) falta.push('a chave do <b>OpenSubtitles</b> (buscar legendas)');
  return falta.length ? `<div class="bloco aviso-chave">Falta ${falta.join(' e ')}. <button class="mini" data-ir="config">Abrir Configurações</button></div>` : '';
}

const BLOCOS = {pendencias: blocoPend, filtros: blocoFiltros, visoes: blocoVisoes, grade: blocoGrade};
function desenharBib(){
  if (!bib) return;
  const ordemBlocos = ['pendencias', 'filtros', 'visoes', 'grade'];
  const lido = bib.lido_em ? new Date(bib.lido_em * 1000).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'}) : 'nunca';
  const n = filtrados().length;
  const foco = document.activeElement && document.activeElement.id === 'bBusca' ? document.activeElement.selectionStart : null;
  // a faixa do carrossel só é refeita quando muda a lista de pendências (filtrar e buscar não mexem nela)
  const faixaAntes = el.querySelector('.faixa'), sigAntes = carVistos, faixa = faixaHtml(), manter = faixaAntes && sigAntes === carVistos;
  el.innerHTML = `${manter ? '' : faixa}<div class="corpo-bib">${avisoChaves()}${ordemBlocos.map(b => BLOCOS[b]()).join('')}
    <div class="rodape-bib"><p class="sub">${n !== bib.filmes.length ? `${n} de ` : ''}${bib.filmes.length} filmes em ${esc(bib.raiz)}, lida em ${esc(lido)} <span id="bLendo"></span></p>
      <button class="btn2" id="bLer">Ler biblioteca</button></div></div>`;
  if (manter) el.prepend(faixaAntes);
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
  s.textContent = leitura ? (leitura.status === 'fila' ? 'na fila para ler' : leitura.detalhe) : '';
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
      if (await perguntar(`Apagar a visão “${v.nome}”?`)){ cfg.visoes.splice(+del.dataset.del, 1); await api('/api/config', {visoes: cfg.visoes}); desenharBib(); } return; }
    const vi = t.closest('[data-vi]');
    if (vi){ const v = cfg.visoes[+vi.dataset.vi]; filtro = Object.assign({status: '', diretor: '', pais: '', decada: '', genero: '', idioma: '', qualidade: '', imagem: ''}, v.filtro);
      if (filtro.status === 'brasileiro') filtro.status = 'nacional';
      busca = v.busca || ''; ordem = v.ordem || 'titulo'; visaoAtiva = v.nome; return desenharBib(); }
    if (t.closest('#bSalvarVisao')){
      const nome = await perguntarTexto('Nome da visão (ex.: Soviéticos sem legenda):'); if (!nome) return;
      cfg.visoes = (cfg.visoes || []).filter(v => v.nome !== nome).concat([{nome, filtro: {...filtro}, busca, ordem}]);
      await api('/api/config', {visoes: cfg.visoes}); visaoAtiva = nome; return desenharBib();
    }
    const card = t.closest('.card');
    if (card && !document.body.classList.contains('editando')) return abrirFicha(card.dataset.id);
  }
  const ir = t.closest('[data-ir]'); if (ir) CC.mostrar(ir.dataset.ir);
});
el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')){ e.preventDefault(); abrirFicha(e.target.dataset.id); } });

async function emLote(acao){
  const fs = filtrados();
  const ids = fs.map(f => f.id);
  const nomes = {verificar: 'verificar a sincronia de', buscar_auto: 'buscar legendas no OpenSubtitles para', traduzir: 'traduzir as legendas de', transcrever: 'transcrever com o Whisper'};
  let extra = '';
  if (acao === 'transcrever') extra = `\n\nO Whisper leva uns minutos por filme, um de cada vez.`;
  if (acao === 'buscar_auto') extra = `\n\nBaixa a melhor legenda de cada um (a que bate com o arquivo vem primeiro) e já verifica a sincronia. Conta no seu limite diário do OpenSubtitles.`;
  if (!await perguntar(`Vou ${nomes[acao]} ${ids.length} filme(s).${extra}\n\nContinuar?`)) return;
  const r = await api('/api/biblioteca/acao', {acao, ids});
  if (r.erro) avisar(r.erro);
  else if ((r.erros || []).length) avisar(`${(r.ids || []).length} tarefa(s) na fila.\n\nNão deu para:\n` + r.erros.slice(0, 12).join('\n'));
  CC.atualizar(); vigiarFila();
}

// ------------------------------------------------------------ ficha do filme
let osResultados = null;
function abrirFicha(id, manter){
  const f = bib.filmes.find(x => x.id === id); if (!f) return;
  fichaAberta = id;
  if (!manter) osResultados = null;
  let fundo = $('#fichaFundo');
  if (!fundo){ fundo = document.createElement('div'); fundo.id = 'fichaFundo'; fundo.className = 'fundo'; document.body.appendChild(fundo);
    fundo.addEventListener('click', e => { if (e.target === fundo) fecharFicha(); acaoFicha(e); }); }
  const aceitos = bib.aceitos;
  const legs = f.legendas.map(s => {
    let est = '', cls = '';
    if (s.tipo === 'queimada'){ est = 'gravada na imagem (marcada por você)'; cls = 'ok'; }
    else if (s.tipo === 'embutida'){ est = 'embutida no vídeo'; cls = 'ok'; }
    else if (s.sync === 'ok'){ est = 'sincronizada' + (s.sync_info && s.sync_info !== 'sincronizada' ? ' · ' + s.sync_info : ''); cls = 'ok'; }
    else if (s.sync === 'fora'){ est = 'fora de sincronia · ' + (s.sync_info || ''); cls = 'fora'; }
    else { est = ['srt', 'ass', 'ssa'].includes(s.formato) ? 'sincronia não verificada' : 'formato ' + s.formato; cls = 'nv'; }
    const bts = [];
    if (s.tipo === 'arquivo' && ['srt', 'ass', 'ssa'].includes(s.formato)) bts.push(`<button data-fa="verificar" data-l="${esc(s.caminho)}">${s.sync ? 'Verificar de novo' : 'Verificar sincronia'}</button>`);
    if (s.sync === 'fora' && s.corrigida) bts.push(`<button data-fa="corrigida" data-l="${esc(s.caminho)}">Usar a versão corrigida</button>`);
    if (!aceitos.includes(s.idioma) && (s.formato === 'srt' || ['subrip', 'ass', 'mov_text'].includes(s.formato))) bts.push(`<button data-fa="traduzir" data-l="${esc(s.caminho)}">Traduzir para ${esc(nomeIdioma(aceitos[0]))}</button>`);
    if (s.tipo === 'queimada') bts.push('<button data-fa="qtirar">Desmarcar</button>');
    if (s.tipo === 'arquivo' && ['srt', 'ass', 'ssa'].includes(s.formato)) bts.push(`<button data-fa="editor" data-l="${esc(s.caminho)}">Abrir no Subtitle Edit</button>`);
    return `<div class="leg"><div class="n" title="${esc(s.caminho)}"><b>${esc(nomeIdioma(s.idioma))}</b> · ${esc(s.nome)}</div><div class="e ${cls}">${esc(est)}</div>
      ${bts.length ? `<div class="bts">${bts.join('')}</div>` : ''}</div>`;
  }).join('') || '<div class="e" style="color:var(--mute);font-size:15px">Nenhuma legenda ainda.</div>';
  const info = [
    ['Diretor', (f.diretores || []).join(', ')], ['País', f.pais_nome], ['Idioma original', f.idioma_original ? nomeIdioma(f.idioma_original) + (f.idioma_estimado ? ' (pelo país)' : '') : ''],
    ['Gênero', (f.generos || []).join(', ')], ['Qualidade', f.qualidade + ' · ' + f.ext.toUpperCase()],
    ['Duração', f.duracao ? Math.round(f.duracao / 60) + ' min' : ''], ['Tamanho', (f.tamanho / 1073741824).toFixed(1).replace('.', ',') + ' GB'],
  ].filter(x => x[1]).map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join('');
  const rod = rodandoPor[f.video];
  fundo.innerHTML = `<div class="ficha ficha2" ${f.poster_url ? `style="--pst:url('${esc(f.poster_url)}')"` : ''}><button class="fechar" data-fa="fechar" title="Fechar (Esc)">×</button>
    <div><div class="pst">${f.poster_url ? `<img src="${esc(f.poster_url)}" alt="">` : ''}</div>
      <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">
        <button class="btn2" data-fa="posters" ${f.tmdb ? '' : 'disabled'}>Trocar pôster</button>
        <button class="btn2" data-fa="corrigir">Corrigir correspondência</button>
        <button class="btn2" data-fa="letterboxd" ${f.tmdb ? '' : 'disabled'} title="Abre a página deste filme no navegador">Ver no Letterboxd</button>
        <button class="btn2" data-fa="pasta">Abrir pasta do filme</button></div></div>
    <div><h2>${esc(f.titulo_exibir)} <span style="color:var(--mute);font-weight:400">(${esc(f.ano)})</span></h2>
      <div class="orig" dir="auto">${esc([f.titulo_original, f.titulos && f.titulos.pt].filter((x, i, a) => x && x !== f.titulo_exibir && a.indexOf(x) === i).join(' · '))}${f.status === 'nacional' ? ` · filme nacional (${esc(nomePais(cfg && cfg.pais_nacional))}): sem checagens` : ''}
        ${f.tmdb ? `<span style="color:var(--dim)"> · TMDB ${esc(f.tmdb)}${f.corrigido ? ' (corrigido por você)' : ''}</span>` : ''}</div>
      <div id="fPainel">${painelHtml(f)}</div>
      <div class="info">${info}</div>
      ${f.sinopse ? `<div class="sinopse">${esc(f.sinopse)}</div>` : ''}
      <h3 style="font-size:14px;margin:0">Legendas <span class="selo ${f.status}" style="position:static;margin-left:6px">${esc(SELO[f.status])}</span></h3>
      ${rod ? `<div class="msg ok">Tarefa em andamento: ${esc(rod.titulo)} (${esc(rod.status === 'fila' ? 'na fila' : rod.detalhe)})</div>` : ''}
      <div class="legs">${legs}</div>
      <div class="leg-acoes">
        <button class="btn2 forte" data-fa="buscar" ${bib.tem_os ? '' : 'disabled title="Coloque a chave do OpenSubtitles em Configurações"'}>Buscar no OpenSubtitles</button>
        <button class="btn2" data-fa="transcrever">Transcrever com o Whisper</button></div>
      ${f.queimada ? '' : `<div class="leg-op"><span>A legenda já vem na imagem do filme?</span><div><select id="fQIdioma" aria-label="Idioma da legenda na imagem">${[...new Set([...aceitos, f.idioma_original].filter(Boolean))].map(c => `<option value="${esc(c)}">${esc(nomeIdioma(c))}</option>`).join('')}</select><button class="btn2" data-fa="queimada" title="O filme passa a contar como legendado nesse idioma">Marcar</button></div></div>`}
      ${PENDENTE[f.status] ? '<div class="leg-op"><span>Este filme não precisa de legenda?</span><div><button class="btn2" data-fa="ignorar" title="Sai das pendências e fica em Ignorados. Dá para desfazer.">Ignorar pendência</button></div></div>' : ''}
      ${f.status === 'ignorado' ? `<div class="leg-op"><span>Pendência ignorada por você (${esc(SELO[f.pendencia])}).</span><div><button class="btn2" data-fa="voltar">Voltar às pendências</button></div></div>` : ''}
      <div class="msg" id="fMsg"></div>
      <div class="os" id="fOs">${osHtml(f)}</div></div></div>`;
}
function fecharFicha(){ const f = $('#fichaFundo'); if (f) f.remove(); fichaAberta = null; painel = null; }

// painéis da ficha: corrigir correspondência (como no Plex) e trocar pôster
let painel = null;
function painelHtml(f){
  if (!painel) return '';
  if (painel.tipo === 'corrigir'){
    const rs = painel.resultados;
    return `<div class="bloco" style="margin:6px 0 14px"><h3>Corrigir correspondência</h3>
      <div class="filtros"><input type="search" id="cBusca" value="${esc(painel.texto)}" placeholder="Título, código do TMDB ou do IMDb (tt...)" style="flex:1;min-width:220px">
        <input type="text" id="cAno" value="${esc(painel.ano || '')}" placeholder="Ano" style="width:70px"><button class="mini" data-fa="cbuscar">Buscar</button>
        ${f.corrigido ? '<button class="mini" data-fa="cdesfazer">Voltar ao da pasta</button>' : ''}<button class="mini" data-fa="pfechar">Fechar</button></div>
      <div class="cands">${rs == null ? '' : rs === 'carregando' ? '<div class="e">Buscando…</div>' : rs.erro ? `<div class="msg err">${esc(rs.erro)}</div>` :
        rs.length ? rs.map(r => `<div class="cand ${String(r.id) === String(f.tmdb) ? 'atual' : ''}">${r.poster ? `<img src="${esc(r.poster)}" alt="">` : '<div class="semimg"></div>'}
          <div><b>${esc(r.titulo)}</b> <span style="color:var(--mute)">(${esc(r.ano || '?')})</span>${r.original && r.original !== r.titulo ? `<div class="d">${esc(r.original)}</div>` : ''}
          <div class="d">${esc(r.sinopse || '')}</div></div>
          ${String(r.id) === String(f.tmdb) ? '<span class="d">atual</span>' : `<button class="mini" data-fa="cescolher" data-t="${r.id}">É este</button>`}</div>`).join('') :
        '<div class="e">Nada encontrado. Tente o título original, o código do TMDB ou o do IMDb.</div>'}</div></div>`;
  }
  if (painel.tipo === 'posters'){
    const ps = painel.posters;
    return `<div class="bloco" style="margin:6px 0 14px"><h3>Trocar pôster</h3>
      <div class="filtros"><button class="mini" data-fa="penviar">Enviar imagem do computador…</button>
        <button class="mini" data-fa="ppadrao">Voltar ao pôster padrão</button><button class="mini" data-fa="pfechar">Fechar</button></div>
      <div class="psts">${ps == null || ps === 'carregando' ? '<div class="e">Carregando os pôsteres do TMDB…</div>' : ps.erro ? `<div class="msg err">${esc(ps.erro)}</div>` :
        ps.map(p => `<button class="pop" data-fa="pescolher" data-c="${esc(p.caminho)}" title="${esc(p.idioma ? 'Idioma: ' + p.idioma : 'Sem texto')}">
          <img loading="lazy" src="${esc(p.miniatura)}" alt=""><span>${esc(p.idioma || '—')}</span></button>`).join('') || '<div class="e">O TMDB não tem outros pôsteres deste filme.</div>'}</div></div>`;
  }
  return '';
}
function redesenharPainel(f){ const p = $('#fPainel'); if (p) p.innerHTML = painelHtml(f); }
async function recarregarFicha(fid){ await carregarBib(); if (CC.vista === 'biblioteca') desenharBib(); abrirFicha(fid, true); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharFicha(); });

function osHtml(f){
  if (!osResultados) return '';
  if (osResultados.carregando) return '<div class="e" style="color:var(--mute)">Buscando pelo código do filme e pela impressão digital do arquivo…</div>';
  if (osResultados.erro) return `<div class="msg err">${esc(osResultados.erro)}</div>`;
  const rs = osResultados.lista;
  if (!rs.length) return '<div class="e" style="color:var(--mute)">Nada encontrado nesses idiomas. Dá para transcrever com o Whisper.</div>';
  return `<div style="font-size:14px;color:var(--mute);margin-bottom:4px">${rs.length} resultado(s). “Bate com o arquivo” quer dizer que foi feita para este mesmo arquivo de vídeo.</div>` +
    rs.slice(0, 40).map(r => `<div class="linha"><div><div class="n">${esc(r.release || r.nome)}</div>
      <div class="d"><span class="tag">${esc(nomeIdioma(r.idioma))}</span>${r.hash ? '<span class="tag bom">bate com o arquivo</span>' : ''}${r.ia ? '<span class="tag ruim">tradução automática</span>' : ''}${r.deficientes ? '<span class="tag">para surdos</span>' : ''}
      ${r.downloads.toLocaleString('pt-BR')} downloads${r.fps ? ' · ' + r.fps + ' fps' : ''}${r.enviado ? ' · ' + esc(r.enviado) : ''}</div></div>
      <button class="mini" data-fa="baixar" data-file="${esc(r.file_id)}" data-lang="${esc(r.idioma)}">Baixar</button></div>`).join('');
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
    b.disabled = true; b.textContent = 'Aplicando…';
    const r = await api('/api/filme/corrigir', {id: f.id, tmdb: b.dataset.t});
    if (!r.ok) return avisar(r.erro || 'Não deu certo.');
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
    if (!r.ok) return avisar(r.erro || 'Não deu certo.');
    return recarregarFicha(f.id);
  }
  if (a === 'ppadrao'){ await api('/api/filme/poster_padrao', {id: f.id}); return recarregarFicha(f.id); }
  if (a === 'penviar'){
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp';
    i.onchange = () => {
      const fr = new FileReader();
      fr.onload = async () => { const r = await api('/api/filme/enviar_poster', {id: f.id, dados: fr.result});
        if (!r.ok) return avisar(r.erro || 'Não deu certo.'); recarregarFicha(f.id); };
      fr.readAsDataURL(i.files[0]);
    };
    i.click(); return;
  }
  if (a === 'letterboxd'){ await api('/api/abrir', {app: 'letterboxd', tmdb: f.tmdb}); return; }
  if (a === 'pasta') return api('/api/abrir', {caminho: f.video});
  if (a === 'editor'){ const r = await api('/api/abrir', {caminho: b.dataset.l, editor: true}); if (!r.ok) avisar('Não consegui abrir no Subtitle Edit.'); return; }
  if (a === 'verificar'){ await api('/api/biblioteca/acao', {acao: 'verificar', id: f.id, legenda: b.dataset.l}); msg('Verificação na fila. Leva alguns segundos.'); }
  if (a === 'traduzir'){ const r = await api('/api/biblioteca/acao', {acao: 'traduzir', id: f.id, legenda: b.dataset.l}); msg((r.erros || [])[0] || 'Tradução na fila.'); }
  if (a === 'transcrever'){
    if (!await perguntar(`Transcrever “${f.titulo_exibir}” com o Whisper no idioma ${nomeIdioma(f.idioma_original) || 'detectado'}? Leva alguns minutos.`)) return;
    await api('/api/biblioteca/acao', {acao: 'transcrever', id: f.id}); msg('Transcrição na fila.');
  }
  if (a === 'corrigida'){
    if (!await perguntar('Trocar a legenda pela versão corrigida? A atual fica guardada como .bak.')) return;
    const r = await api('/api/sync_corrigida', {legenda: b.dataset.l, video: f.video});
    if (!r.ok) return avisar(r.erro || 'Não deu certo.');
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
    b.disabled = true; b.textContent = 'Baixando…';
    const r = await api('/api/legendas/baixar', {id: f.id, file_id: b.dataset.file, idioma: b.dataset.lang});
    if (r.erro){ b.textContent = 'Erro'; return avisar(r.erro); }
    b.textContent = '✓ Baixada';
    msg(`Salva como ${r.alvo.split(/[\\/]/).pop()}${r.bak ? ' (a anterior virou .bak)' : ''}. A sincronia já está sendo verificada.` +
      (r.restantes != null ? ` Restam ${r.restantes} downloads hoje.` : ''));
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
    <h2 style="margin:0 0 4px">Arquivos antigos em Downloads</h2>
    <p style="color:var(--mute);font-size:15px;margin:0 0 12px">Chegaram antes da vigia ser ligada. Marque os que devem ir para a Entrada.</p>
    <div class="lin" style="margin-bottom:8px"><label class="chk" style="margin:0"><input type="checkbox" id="aTodos" checked><span>Marcar todos</span></label></div>
    <div class="antigos">${entAntigos.map((p, i) => `<label class="ant"><input type="checkbox" data-ai="${i}" checked>
      <span class="ic">${ic[p.destino] || '📄'}</span><span class="nm" title="${esc(p.nome)}">${esc(p.nome)}</span>
      <span class="d">${esc(p.destino)} · ${fmt(p.tamanho)}${p.quando ? ' · ' + new Date(p.quando * 1000).toLocaleDateString('pt-BR') : ''}</span></label>`).join('')}</div>
    <div class="lin" style="margin-top:12px"><button class="btn2 forte" data-mover>Mover os marcados para a Entrada</button><button class="mini" data-abrirdl>Abrir Downloads</button></div></div>`;
  document.body.appendChild(f);
  f.addEventListener('click', async e => {
    if (e.target === f || e.target.closest('[data-x]')) return f.remove();
    if (e.target.id === 'aTodos') f.querySelectorAll('[data-ai]').forEach(c => c.checked = e.target.checked);
    if (e.target.closest('[data-abrirdl]')) return api('/api/abrir', {caminho: (cfg || await carregarCfg()).vigiar});
    if (e.target.closest('[data-mover]')){
      const nomes = [...f.querySelectorAll('[data-ai]:checked')].map(c => entAntigos[+c.dataset.ai].nome);
      if (!nomes.length) return;
      const r = await api('/api/entrada/arrumar', {nomes});
      f.remove(); avisar(`${r.movidos} arquivo(s) movido(s)` + (r.falhas ? `, ${r.falhas} em uso (tente de novo depois)` : '') + '.'); desenharEntrada();
    }
  });
}
async function desenharEntrada(){
  const e = await api('/api/entrada');
  entAntigos = e.pendentes_antigos;
  const quando = t => new Date(t * 1000).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'});
  el.innerHTML = `<div class="cab"><div class="tit"><h2 data-txt="ent.titulo">Entrada</h2>
    <p class="sub">Tudo que chegar em ${esc(e.vigiar)} vai sozinho para ${esc(e.entrada)}, separado em Vídeos, Legendas e Torrents.</p></div>
    <div class="acoes"><button class="btn2" data-ea="abrir">Abrir a pasta Entrada</button></div></div>
    <div class="bloco" data-bloco="ent-liga"><label class="liga"><input type="checkbox" id="eLiga" ${e.ativo ? 'checked' : ''}>
      <span><b>${e.ativo ? 'Ligada' : 'Desligada'}</b>. ${e.ativo ? 'Só mexe em arquivos novos, e espera o download terminar antes de mover.' + (e.windows ? '' : ' Com ela ligada, o painel continua rodando em segundo plano quando você fecha a janela.') : 'Ligue para os arquivos novos irem direto para a Entrada.'}</span></label>
      ${e.ativo && e.windows ? `<label class="liga" style="margin-top:8px"><input type="checkbox" id="eSempre" ${e.sempre ? 'checked' : ''}>
        <span><b>Sempre ativa</b>, mesmo com o Kinoglaz fechado. ${e.sempre ? (e.externa ? 'A Kinoglaz Vigia, um programa leve à parte, está rodando e liga junto com o Windows.' : 'A Kinoglaz Vigia, um programa leve à parte, liga junto com o Windows. Enquanto ela não estiver rodando, o Kinoglaz aberto faz a vigia.') : 'Desligada: a vigia só funciona com o Kinoglaz aberto.'}</span></label>` : ''}
      <p style="color:var(--dim);font-size:14px;margin:10px 0 0">Vão: vídeos, legendas (.srt, .ass, .sub…), .torrent e .zip que só tenham legendas. O resto fica em Downloads. As configurações do qBittorrent não foram mexidas.</p></div>
    ${e.pendentes_antigos.length ? `<div class="bloco aviso-chave" data-bloco="ent-antigos"><b>${e.pendentes_antigos.length} arquivo(s) antigo(s)</b> em Downloads que poderiam ir para a Entrada
      <button class="mini" data-ea="lista">Ver a lista</button></div>` : ''}
    <div class="pastas3">${Object.entries(e.pastas).map(([n, l]) => `<div class="bloco"><h3>${esc(n)} (${l.length})</h3>
      ${l.length ? `<ul>${l.slice(0, 50).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span style="color:var(--dim);font-size:14px">vazia</span>'}</div>`).join('')}</div>
    <div class="bloco" data-bloco="ent-movs" style="margin-top:14px"><h3>Últimos movimentos</h3><div class="movs">${e.movimentos.map(m => `<div class="linha">
      <div><div>${esc(m.para.split(/[\\/]/).pop())}</div><div class="d">${esc(quando(m.quando))} · para ${esc(m.para.split(/[\\/]/).slice(-2, -1)[0])}</div></div>
      ${m.existe ? `<button class="mini" data-ea="desfazer" data-p="${esc(m.para)}">Devolver para Downloads</button>` : '<span class="d">já saiu da Entrada</span>'}</div>`).join('') ||
      '<div class="d">Nada movido ainda.</div>'}</div></div>`;
}
el.addEventListener('change', async e => {
  if (e.target.id === 'eLiga'){ await api('/api/config', {vigia_ativo: e.target.checked}); desenharEntrada(); }
  if (e.target.id === 'eSempre'){ await api('/api/config', {vigia_sempre: e.target.checked}); setTimeout(desenharEntrada, 4000); desenharEntrada(); }
});
el.addEventListener('click', async e => {
  if (CC.vista !== 'entrada') return;
  const b = e.target.closest('[data-ea]'); if (!b) return;
  if (b.dataset.ea === 'abrir'){ const c = cfg || await carregarCfg(); api('/api/abrir', {caminho: c.entrada}); }
  if (b.dataset.ea === 'lista') return janelaAntigos();
  if (b.dataset.ea === 'arrumar'){ const r = await api('/api/entrada/arrumar', {}); avisar(`${r.movidos} arquivo(s) movido(s)` + (r.falhas ? `, ${r.falhas} em uso (tento depois)` : '') + '.'); desenharEntrada(); }
  if (b.dataset.ea === 'desfazer'){ const r = await api('/api/entrada/desfazer', {para: b.dataset.p}); if (!r.ok) avisar(r.erro); desenharEntrada(); }
});

// ------------------------------------------------------------ Organizar (o substituto do FileBot)
let org = null, orgMarcados = null, orgPlano = null, orgCorrigir = null, orgPrevia = null;
const ST_ORG = {certo: ['certo', 'bom'], provavel: ['provável', 'bom'], conferir: ['conferir', 'ruim'], serie: ['série: ignorado', ''],
  duplicado: ['cópia repetida', '']};
async function carregarOrg(){ org = await api('/api/organizar'); return org; }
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
    <div class="otx"><div class="n">${it.tipo === 'legenda' ? 'Legenda: ' : ''}<b>${esc(it.titulo || it.lido.titulo || it.nome)}</b> ${it.ano ? `<span style="color:var(--mute)">(${esc(it.ano)})</span>` : ''}
        <span class="tag ${cls}">${esc(rot)}</span>${it.na_biblioteca ? '<span class="tag">já está na biblioteca</span>' : ''}${it.ja_existe ? '<span class="tag">já existe uma legenda nesse idioma (a atual vira .bak)</span>' : ''}</div>
      <div class="d" title="${esc(it.video)}">Arquivo: ${esc(it.nome)}${it.diretor ? ' · ' + esc(it.diretor) : ''} · ${esc(it.como || '')}</div>
      ${it.destino ? `<div class="d dest">${it.modo === 'link' ? 'Link (o torrent continua semeando) → ' : it.tipo === 'legenda' ? 'Vai para → ' : 'Move para → '}${esc(curto(it.destino))}</div>` : ''}
      ${leg ? `<div class="d">Leva junto as legendas: ${leg}</div>` : ''}
      ${corr ? corrigirOrgHtml() : ''}</div>
    <div class="obts">${it.tipo === 'legenda' || it.status === 'serie' ? '' : `<button class="mini" data-oa="corrigir">${it.tmdb ? 'Não é este' : 'Identificar'}</button>`}
      <button class="mini" data-oa="pasta">Ver arquivo</button></div></div>`;
}
function corrigirOrgHtml(){
  const c = orgCorrigir, rs = c.resultados;
  return `<div class="bloco" style="margin:8px 0 0"><div class="filtros"><input type="search" id="oBusca" value="${esc(c.texto)}" placeholder="Título, código do TMDB ou do IMDb (tt...)" style="flex:1;min-width:200px">
    <input type="text" id="oAno" value="${esc(c.ano || '')}" placeholder="Ano" style="width:70px"><button class="mini" data-oa="cbuscar">Buscar</button><button class="mini" data-oa="cfechar">Fechar</button></div>
    <div class="cands">${rs == null ? '' : rs === 'carregando' ? '<div class="e">Buscando…</div>' : rs.length ? rs.map(r => `<div class="cand">${r.poster ? `<img src="${esc(r.poster)}" alt="">` : '<div class="semimg"></div>'}
      <div><b>${esc(r.titulo)}</b> <span style="color:var(--mute)">(${esc(r.ano || '?')})</span>${r.original && r.original !== r.titulo ? `<div class="d">${esc(r.original)}</div>` : ''}<div class="d">${esc(r.sinopse || '')}</div></div>
      <button class="mini" data-oa="cescolher" data-t="${r.id}">É este</button></div>`).join('') : '<div class="e">Nada encontrado. Tente o título original (em cirílico também funciona) ou o código do IMDb.</div>'}</div></div>`;
}

function desenharOrg(){
  if (!org) return;
  if (!orgMarcados) orgMarcados = new Set(org.itens.filter(marcadoPadrao).map(x => x.video));
  const novos = org.itens.filter(x => !x.na_biblioteca && !['serie', 'duplicado'].includes(x.status));
  const outros = org.itens.filter(x => x.na_biblioteca || ['serie', 'duplicado'].includes(x.status));
  const n = orgMarcados.size;
  const quando = t => new Date(t * 1000).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'});
  el.innerHTML = `<div class="cab"><div class="tit"><h2 data-txt="org.titulo">Organizar</h2>
      <p class="sub">Identifica os filmes que chegaram, dá o nome certo e coloca cada um na pasta da biblioteca. Nada se move sem você confirmar, e tudo pode ser desfeito.</p></div>
    <div class="acoes"><button class="btn2 forte" data-oa="identificar">Procurar filmes novos</button></div></div>
    <div class="bloco" data-bloco="org-novos"><h3>Filmes novos (${novos.length})</h3>
      ${novos.length ? `<div class="olista">${novos.map(itemOrg).join('')}</div>
        <div class="lin" style="margin-top:10px"><button class="btn2 forte" data-oa="organizar" ${n ? '' : 'disabled'}>Organizar os ${n} marcados</button>
        <span style="color:var(--mute);font-size:14px">“Conferir” vem desmarcado: confira o filme (ou clique em “Não é este”) e marque.</span></div>` :
        `<p class="vazio2">Nada novo. Clique em <b>Procurar filmes novos</b> para olhar ${org.origens.map(o => esc(o.pasta)).join(' e ')}.</p>`}</div>
    ${outros.length ? `<details class="bloco" data-bloco="org-outros"><summary><b>Ignorados (${outros.length})</b>: já estão na biblioteca, séries e cópias repetidas</summary>
      <div class="olista" style="margin-top:8px">${outros.map(itemOrg).join('')}</div></details>` : ''}
    <div class="bloco" data-bloco="org-estrutura"><h3>Estrutura de pastas</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 8px">Como a biblioteca é dividida em pastas. Dentro delas cada filme fica em <b>Título (Ano) {tmdb-código}</b>, o formato que o Plex reconhece. Use / para criar níveis.</p>
      <div class="lin"><input type="text" id="oEstr" value="${esc(org.estrutura)}"><button class="btn2" data-oa="salvarEstr">Salvar</button></div>
      <div class="chips" style="margin-top:8px">${Object.entries(org.tokens).map(([k, v]) => `<span class="chip" data-tok="${k}" title="${esc(v)}">{${k}} ${esc(v)}</span>`).join('')}
        <span class="chip" data-omod="{pais}">Modelo: por país (o atual)</span><span class="chip" data-omod="{decada}/{pais}">Modelo: década / país</span><span class="chip" data-omod="{diretor}">Modelo: por diretor</span></div>
      <div class="previa" id="oPrev">${(orgPrevia || []).map(x => `<div>${esc(x)}</div>`).join('')}</div></div>
    <div class="bloco" data-bloco="org-reorg"><h3>Reorganizar a biblioteca</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 8px">Move as pastas dos filmes que já estão na biblioteca para a estrutura acima. Também conserta pastas com código no lugar do país (como TR e XG) e o código do TMDB das correspondências que você corrigiu. Sincronias verificadas e correções vão junto.</p>
      ${orgPlano ? (orgPlano.mudancas.length ? `<div class="lin"><b>${orgPlano.mudancas.length} pasta(s) mudariam de lugar.</b>
          <button class="btn2 forte" data-oa="aplicarReorg">Mover as ${orgPlano.mudancas.filter(m => !m.existe).length}</button><button class="mini" data-oa="fecharReorg">Fechar</button></div>
          <div class="reorg">${orgPlano.mudancas.map(m => `<div class="${m.existe ? 'conflito' : ''}"><span>${esc(curto(m.de))}</span><span>→ ${esc(curto(m.para))}${m.existe ? ' (já existe, fica de fora)' : ''}</span></div>`).join('')}</div>` :
          '<p class="vazio2">A biblioteca já está nessa estrutura. Nada para mover.</p>') :
        '<button class="btn2" data-oa="verReorg">Ver o que mudaria</button>'}</div>
    <div class="bloco" data-bloco="org-origens"><h3>De onde vêm os filmes</h3>
      ${org.origens.map((o, i) => `<div class="lin" style="margin-bottom:8px"><input type="text" data-oorig="${i}" value="${esc(o.pasta)}">
        <select data-omodo="${i}"><option value="mover" ${o.modo === 'mover' ? 'selected' : ''}>Mover</option><option value="link" ${o.modo === 'link' ? 'selected' : ''}>Criar link (para torrents que ainda semeiam)</option></select>
        <button class="mini" data-oa="tirarOrig" data-i="${i}">Tirar</button></div>`).join('')}
      <div class="lin" style="margin:12px 0"><button class="btn2" data-oa="addOrig">+ Adicionar pasta</button><button class="btn2 forte" data-oa="salvarOrig">Salvar</button></div>
      <small style="color:var(--dim)">Legendas soltas em Entrada\\Legendas também entram: vão para junto do filme certo, novo ou da biblioteca.</small></div>
    ${org.historico.length ? `<div class="bloco" data-bloco="org-hist"><h3>Histórico</h3><div class="movs">${org.historico.map(h => `<div class="linha">
      <div><div>${esc(h.titulo)}</div><div class="d">${esc(quando(h.quando))} · ${h.n} operações</div></div>
      ${h.desfeito ? '<span class="d">desfeito</span>' : `<button class="mini" data-oa="desfazer" data-l="${esc(h.id)}">Desfazer</button>`}</div>`).join('')}</div></div>` : ''}`;
  aplicarOrdens();
  if (!orgPrevia) atualizarPrevia();
}
let previaT = null;
async function atualizarPrevia(){
  const i = $('#oEstr'); if (!i) return;
  const r = await api('/api/organizar/previa', {estrutura: i.value});
  orgPrevia = r.exemplos;
  const p = $('#oPrev'); if (p) p.innerHTML = '<div style="color:var(--mute)">Exemplos com filmes seus:</div>' + orgPrevia.map(x => `<div>${esc(x)}</div>`).join('');
}
el.addEventListener('input', e => {
  if (CC.vista !== 'organizar' || e.target.id !== 'oEstr') return;
  clearTimeout(previaT); previaT = setTimeout(atualizarPrevia, 250);
});
el.addEventListener('change', e => {
  if (CC.vista !== 'organizar' || !e.target.hasAttribute('data-om')) return;
  const v = e.target.closest('[data-ov]').dataset.ov;
  if (e.target.checked) orgMarcados.add(v); else orgMarcados.delete(v);
  desenharOrg();
});
el.addEventListener('click', async e => {
  if (CC.vista !== 'organizar') return;
  const tok = e.target.closest('[data-tok], [data-omod]');
  if (tok){ const i = $('#oEstr'); i.value = tok.dataset.omod || (i.value ? i.value.replace(/\/?$/, '/') : '') + '{' + tok.dataset.tok + '}'; atualizarPrevia(); return; }
  const b = e.target.closest('[data-oa]'); if (!b) return;
  const a = b.dataset.oa, item = b.closest('[data-ov]'), video = item && item.dataset.ov;
  const it = video && org.itens.find(x => x.video === video);
  if (a === 'identificar'){ await api('/api/organizar', {acao: 'identificar'}); CC.aviso && b.replaceWith(Object.assign(document.createElement('span'), {className: 'd', textContent: 'Procurando… (acompanhe na Fila)'})); vigiarFila(); return; }
  if (a === 'pasta') return api('/api/abrir', {caminho: video});
  if (a === 'corrigir' || a === 'cbuscar'){
    const texto = a === 'cbuscar' ? $('#oBusca').value : (it.lido.titulo || it.nome), ano = a === 'cbuscar' ? $('#oAno').value : it.lido.ano;
    orgCorrigir = {video, texto, ano, resultados: 'carregando'}; desenharOrg();
    const r = await api('/api/filme/buscar', {texto, ano}); orgCorrigir.resultados = r.resultados || []; return desenharOrg();
  }
  if (a === 'cfechar'){ orgCorrigir = null; return desenharOrg(); }
  if (a === 'cescolher'){
    b.disabled = true; b.textContent = 'Aplicando…';
    const r = await api('/api/organizar/corrigir', {video, tmdb: b.dataset.t});
    if (!r.ok) return avisar(r.erro || 'Não deu certo.');
    orgCorrigir = null; await carregarOrg(); orgMarcados.add(video); return desenharOrg();
  }
  if (a === 'organizar'){
    const its = org.itens.filter(x => orgMarcados.has(x.video));
    const links = its.filter(x => x.modo === 'link').length;
    if (!await perguntar(`Organizar ${its.length} item(ns) na biblioteca?` + (links ? `\n${links} vêm de torrents: ganham um link na biblioteca e continuam semeando.` : '') + '\nDá para desfazer no Histórico.')) return;
    const r = await api('/api/organizar', {acao: 'organizar', videos: its.map(x => x.video)});
    if (r.erro) return avisar(r.erro);
    orgMarcados = null; vigiarFila(); return;
  }
  if (a === 'salvarEstr'){ await api('/api/organizar', {acao: 'estrutura', estrutura: $('#oEstr').value}); await carregarOrg(); orgPlano = null; orgPrevia = null; return desenharOrg(); }
  if (a === 'verReorg'){ b.disabled = true; b.textContent = 'Calculando…'; orgPlano = await api('/api/organizar/reorganizar', {}); return desenharOrg(); }
  if (a === 'fecharReorg'){ orgPlano = null; return desenharOrg(); }
  if (a === 'aplicarReorg'){
    const n = orgPlano.mudancas.filter(m => !m.existe).length;
    if (!await perguntar(`Mover ${n} pasta(s) de filmes para a nova estrutura?\nO Plex encontra os filmes no lugar novo na próxima varredura. Dá para desfazer no Histórico.`)) return;
    const r = await api('/api/organizar', {acao: 'reorganizar'}); if (r.erro) return avisar(r.erro);
    orgPlano = null; vigiarFila(); return;
  }
  if (a === 'desfazer'){ if (!await perguntar('Desfazer esse lote? Os arquivos voltam para onde estavam.')) return; await api('/api/organizar', {acao: 'desfazer', lote: b.dataset.l}); vigiarFila(); return; }
  if (a === 'addOrig'){ org.origens.push({pasta: '', modo: 'mover'}); return desenharOrg(); }
  if (a === 'tirarOrig'){ guardarOrigensTela(); org.origens.splice(+b.dataset.i, 1); return desenharOrg(); }
  if (a === 'salvarOrig'){ guardarOrigensTela(); await api('/api/organizar', {acao: 'origens', origens: org.origens}); await carregarOrg(); return desenharOrg(); }
});
function guardarOrigensTela(){
  el.querySelectorAll('[data-oorig]').forEach(i => { org.origens[+i.dataset.oorig].pasta = i.value; });
  el.querySelectorAll('[data-omodo]').forEach(i => { org.origens[+i.dataset.omodo].modo = i.value; });
}

// ------------------------------------------------------------ Configurações
const MOTORES = [['claude_cli', 'Claude (sua assinatura)'], ['codex_cli', 'ChatGPT (sua assinatura)'],
  ['azure', 'Microsoft Azure Translator'], ['claude_api', 'Claude (API paga)'], ['openai_api', 'OpenAI (API paga)']];
function campoChave(id, rotulo, ajuda, servico){
  const tem = cfg.tem[id];
  return `<div class="campo"><label>${rotulo} ${tem ? '<span class="guardada">✓ guardada</span>' : ''}</label>
    <div class="lin"><input type="password" data-seg="${id}" class="${tem ? 'tem' : ''}" placeholder="${tem ? '••••••••••••••••' : 'Cole aqui'}" title="${tem ? 'Chave guardada. Para trocar, cole a nova aqui.' : ''}" autocomplete="off">
    ${servico ? `<button class="mini" data-testar="${servico}">Testar</button>` : ''}${tem ? `<button class="mini" data-apagar="${id}">Apagar</button>` : ''}</div>
    <small>${ajuda}</small></div>`;
}
async function desenharConfig(){
  await carregarCfg();
  const aceitos = cfg.idiomas_aceitos;
  const todos = Object.entries(cfg.nomes_idiomas).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  el.innerHTML = `<div class="cab"><div class="tit"><h2 data-txt="cfg.titulo">Configurações</h2>
    <p class="sub">As chaves ficam guardadas criptografadas, só para o seu usuário. Nada disso vai para o GitHub.</p></div>
    <div class="acoes"><button class="btn2" id="cAssist">Assistente de configuração</button></div></div>
    <div class="bloco" data-bloco="cfg-tema"><h3>Tema</h3><div class="temas">${TEMAS.map(([v, n]) =>
      `<button class="tema ${(layout.tema || '') === v ? 'on' : ''}" data-escolher-tema="${v}"><span class="amostra" data-amostra="${v || 'cinema'}"><i></i><i></i><i></i></span>${n}</button>`).join('')}</div>
      <div class="tema-ed"><div><b>Personalizar</b><small>Mudar cores e fonte, reescrever textos e trocar a ordem dos blocos de qualquer tela.</small></div>
        <button class="btn2" data-lay="editar">${editando() ? 'Sair do modo de edição' : 'Editar layout'}</button></div></div>
    ${window.Ingrid ? window.Ingrid.blocoConfig() : ''}
    <div class="bloco" data-bloco="cfg-pastas"><h3>Pastas</h3>
      ${[['biblioteca', 'Biblioteca de filmes'], ['entrada', 'Entrada (onde a vigia junta os arquivos novos)'], ['vigiar', 'Pasta vigiada (Downloads)'], ['legendas', 'Legendas feitas pelo app (Whisper e traduções)']].map(([k, r]) =>
        `<div class="campo"><label>${r}</label><div class="lin"><input type="text" data-cfg="${k}" value="${esc(cfg[k])}"><button class="mini" data-pasta="${k}">Escolher…</button></div></div>`).join('')}
      ${cfg.windows ? '' : `<label class="liga" style="margin-top:6px"><input type="checkbox" id="cInicio" ${cfg.atalho_inicio ? 'checked' : ''}> Abrir em segundo plano quando o computador ligar (para a vigia da Entrada funcionar sem você abrir o painel)</label>`}</div>
    <div class="bloco hide" data-bloco="cfg-modelo" id="cModelo"></div>
    <div class="bloco" data-bloco="cfg-idiomas"><h3>Idiomas de legenda aceitos</h3>
      <p style="color:var(--mute);font-size:15px;margin:0 0 6px">Um filme com legenda num destes idiomas não aparece como pendência. O primeiro é o idioma para onde as traduções vão.</p>
      <div class="idiomas" id="cAceitos">${aceitos.map((c, i) => `<span class="chip on" data-tira="${c}"><b>${i + 1}</b>${esc(cfg.nomes_idiomas[c] || c)}<i>×</i></span>`).join('')}</div>
      <select id="cAdd"><option value="">+ Adicionar idioma</option>${todos.filter(([c]) => !aceitos.includes(c)).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select>
      <div class="campo" style="margin-top:16px"><label>País dos filmes nacionais</label><div class="lin">${campoPais(cfg.pais_nacional, 'id="cPais"')}</div>
        <small>Filmes deste país ficam em Nacionais e não entram nas checagens de legenda. Escolha “Nenhum” para conferir todos.</small></div></div>
    <div class="bloco" data-bloco="cfg-chaves"><h3>Chaves</h3>
      ${campoChave('tmdb', 'TMDB: chave de API ou token de leitura', 'Grátis em themoviedb.org → Configurações → API. Traz pôster, diretor, gênero e idioma original.', 'tmdb')}${window.CCGuia ? CCGuia('tmdb') : ''}
      ${campoChave('os_chave', 'OpenSubtitles: chave de API (Api Key)', 'Grátis em opensubtitles.com → Perfil → API consumers → New consumer.', 'os')}${window.CCGuia ? CCGuia('os') : ''}
      <div class="campo"><label>OpenSubtitles: usuário</label><div class="lin"><input type="text" data-cfg="os_usuario" value="${esc(cfg.os_usuario || '')}" autocomplete="off"></div>
        <small>Com usuário e senha a cota diária de downloads é maior.</small></div>
      ${campoChave('os_senha', 'OpenSubtitles: senha', 'Guardada criptografada, só usada para entrar na API.', '')}
      <div class="msg" id="cTeste"></div></div>
    <div class="bloco" data-bloco="cfg-titulos"><h3>Títulos e pôsteres</h3>
      <div class="campo"><label>Idioma dos títulos na Biblioteca</label><div class="lin">
        <select data-cfg="idioma_titulos" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${[['en', 'Inglês'], ['pt', 'Português'], ['original', 'Título original']].map(([v, n]) => `<option value="${v}" ${(cfg.idioma_titulos || 'en') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>Vem do TMDB. Quando o filme não tem título nesse idioma, aparece o nome da pasta. A busca encontra o filme por qualquer um dos títulos.</small></div>
      <div class="campo"><label>Idioma dos pôsteres</label><div class="lin">
        <select data-cfg="idioma_posters" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${[['original', 'Idioma original do filme'], ['en', 'Inglês'], ['pt', 'Português']].map(([v, n]) => `<option value="${v}" ${(cfg.idioma_posters || 'original') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>Quando não existir pôster nesse idioma, aparece o do idioma original. Ao trocar, os pôsteres são baixados de novo em segundo plano. Um pôster escolhido à mão no filme continua valendo.</small></div></div>
    <div class="bloco" data-bloco="cfg-tradutor"><h3>Tradutor de legendas</h3>
      <div class="campo"><label>Tradutor padrão (dá para trocar em cada tradução)</label><div class="lin">
        <select data-cfg="tradutor" style="background:var(--panel2);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:8px 10px">
        ${MOTORES.map(([v, n]) => `<option value="${v}" ${cfg.tradutor === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <small>O Azure manda blocos de 80 falas. As IAs recebem blocos de 300 falas (quase meio filme) com o número de cada fala; os tempos ficam no PC e são remontados, então nunca saem do lugar.</small></div>
      <div class="campo"><label>Claude pela sua assinatura</label><div class="lin"><button class="mini" data-testar="claude_cli">Testar</button></div>
        <small>Usa o Claude Code que veio com o app do Claude. Se o teste pedir login, abra o Claude Code uma vez e entre com a sua conta.</small></div>
      <div class="campo"><label>ChatGPT pela sua assinatura</label><div class="lin"><button class="mini" data-testar="codex_cli">Testar</button></div>
        <small>Usa o Codex que veio com o app do ChatGPT/Codex, já logado na sua conta.</small></div>
      ${campoChave('azure', 'Azure Translator: chave', 'Grátis até 2 milhões de caracteres por mês (plano F0). Portal do Azure → Criar recurso → Translator → Chaves e ponto de extremidade.', 'azure')}${window.CCGuia ? CCGuia('azure') : ''}
      <div class="campo"><label>Azure Translator: região</label><div class="lin"><input type="text" data-cfg="azure_regiao" value="${esc(cfg.azure_regiao || '')}" placeholder="ex.: brazilsouth"></div>
        <small>A mesma região que aparece ao lado da chave no portal.</small></div>
      ${campoChave('anthropic', 'Claude (API paga): chave', 'Opcional, cobrado por uso. console.anthropic.com → API Keys.', 'claude_api')}
      ${campoChave('openai', 'OpenAI (API paga): chave', 'Opcional, cobrado por uso. platform.openai.com → API keys.', 'openai_api')}
      <details class="mais" open><summary>Modelo de cada tradutor</summary>
        ${MOTORES.filter(([v]) => v !== 'azure').map(([v, n]) => { const atual = (cfg.modelos || {})[v] || '', lista = (cfg.modelos_disponiveis || {})[v] || [];
          return `<div class="campo"><label>${n}</label><div class="lin">
          <select data-modelo="${v}"><option value="">${v.endsWith('_cli') ? 'Padrão da sua conta' : 'Padrão do app'}</option>${lista.map(([id, nome]) => `<option value="${esc(id)}" ${id === atual ? 'selected' : ''}>${esc(nome)}</option>`).join('')}
          ${atual && !lista.some(([id]) => id === atual) ? `<option value="${esc(atual)}" selected>${esc(atual)}</option>` : ''}</select></div></div>`; }).join('')}
      </details>
      <div class="msg" id="cTeste2"></div></div>
    <div style="display:flex;gap:8px;align-items:center"><button class="btn2 forte" id="cSalvar">Salvar</button><span class="msg" id="cMsg"></span></div>`;
  desenharModelo();
}
// App instalado: o modelo de transcrição é baixado na primeira vez que for usado, ou por aqui
let modeloT = null;
async function desenharModelo(){
  clearTimeout(modeloT);
  const c = $('#cModelo');
  if (!c || CC.vista !== 'config') return;
  let m; try{ m = await api('/api/complementos'); } catch(_){ return; }
  if (!m || !m.instalado) return;
  const gb = mb => (mb / 1000).toFixed(1).replace('.', ',') + ' GB', tf = m.tarefa;
  c.classList.remove('hide');
  c.innerHTML = `<h3>Modelo de transcrição</h3>` + (m.pronto
    ? `<div class="modelo"><div><b>✓ Pronto para usar</b><small>Ocupa ${gb(m.ocupado_mb)} e funciona sem internet.</small></div></div>`
    : tf ? `<div class="modelo"><div><b>${esc(tf.detalhe)}</b><small>Pode continuar usando o app. Se fechar no meio, ele continua de onde parou.</small></div>
        <button class="btn2" data-modelo-cancelar="${esc(tf.id)}">Cancelar</button></div>
        <div class="modelo-barra" role="progressbar" aria-valuenow="${Math.round(tf.pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${tf.pct.toFixed(1)}%"></i></div>`
    : `<div class="modelo"><div><b>Ainda não baixado (${gb(m.falta_mb)})</b><small>Só é preciso para transcrever filmes. O app baixa sozinho na primeira transcrição, ou você já deixa pronto agora.${m.nvidia ? ' Inclui o acelerador da sua placa NVIDIA.' : ''}</small></div>
        <button class="btn2 forte" data-modelo-baixar>Baixar agora</button></div>`);
  if (tf) modeloT = setTimeout(desenharModelo, 1000);
}
el.addEventListener('click', async e => {
  if (CC.vista !== 'config') return;
  const t = e.target;
  if (t.closest('[data-modelo-baixar]')){ await api('/api/complementos', {}); return desenharModelo(); }
  const mc = t.closest('[data-modelo-cancelar]');
  if (mc){ await api('/api/cancelar', {id: mc.dataset.modeloCancelar}); modeloT = setTimeout(desenharModelo, 800); return; }
  const tira = t.closest('[data-tira]');
  if (tira){ if (cfg.idiomas_aceitos.length <= 1) return; await api('/api/config', {idiomas_aceitos: cfg.idiomas_aceitos.filter(c => c !== tira.dataset.tira)}); carregarBib(); return desenharConfig(); }
  const p = t.closest('[data-pasta]');
  if (p){ const r = await api('/api/escolher', {tipo: 'pasta', inicial: cfg[p.dataset.pasta]}); if ((r.arquivos || r.caminhos || [])[0]) el.querySelector(`[data-cfg="${p.dataset.pasta}"]`).value = (r.arquivos || r.caminhos)[0]; return; }
  const ap = t.closest('[data-apagar]');
  if (ap){ if (!await perguntar('Apagar esta chave guardada?')) return; await api('/api/config', {segredos: {[ap.dataset.apagar]: ''}}); carregarBib(); return desenharConfig(); }
  const ts = t.closest('[data-testar]');
  if (ts){ await salvarConfig(true); const m = ts.closest('[data-bloco]').querySelector('.msg'); m.textContent = 'Testando…'; m.className = 'msg';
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
  if (e.target.id === 'cPais'){
    const c = codigoPais(e.target.value);
    if (c === null){ e.target.value = nomePais(cfg.pais_nacional) || 'Nenhum'; return; }
    await api('/api/config', {pais_nacional: c}); await carregarCfg(); await carregarBib(); return;
  }
  if (e.target.id === 'cInicio'){ await api('/api/config', {iniciar_com_windows: e.target.checked}); }
});
async function salvarConfig(quieto){
  const d = {segredos: {}};
  el.querySelectorAll('[data-cfg]').forEach(i => d[i.dataset.cfg] = i.value);
  el.querySelectorAll('[data-seg]').forEach(i => { if (i.value.trim()) d.segredos[i.dataset.seg] = i.value.trim(); });
  d.modelos = {}; el.querySelectorAll('[data-modelo]').forEach(i => d.modelos[i.dataset.modelo] = i.value.trim());
  cfg = await api('/api/config', d);
  await carregarBib();
  if (!quieto){ await desenharConfig(); const m = $('#cMsg'); m.textContent = 'Salvo.'; m.className = 'msg ok'; }
  else el.querySelectorAll('[data-seg]').forEach(i => i.value = '');
}

// ------------------------------------------------------------ editor de layout (cores, textos, blocos e cards)
let layout = {};
const VARS = [['--bg', 'Fundo'], ['--side', 'Menu lateral'], ['--panel', 'Blocos'], ['--panel2', 'Campos e cards'], ['--line', 'Bordas'],
  ['--ink', 'Texto'], ['--mute', 'Texto secundário'], ['--dim', 'Texto apagado'], ['--seat', 'Botão principal'], ['--lamp', 'Acento'],
  ['--ok', 'Ok'], ['--bad', 'Alerta']];
const FONTES = [['', 'Sofia Sans (padrão)'], ['"Segoe UI",system-ui,sans-serif', 'Segoe UI'], ['Bahnschrift,"Segoe UI",sans-serif', 'Bahnschrift'], ['Georgia,serif', 'Georgia'],
  ['"Cascadia Code",Consolas,monospace', 'Cascadia'], ['Verdana,sans-serif', 'Verdana'], ['"Trebuchet MS",sans-serif', 'Trebuchet'],
  ['"Segoe UI Variable Display","Segoe UI",sans-serif', 'Segoe UI Display'], ['Candara,"Segoe UI",sans-serif', 'Candara']];
const MEDIDAS = [['tamanho', '--tam', 'Tamanho do texto', 13, 20, 1, 16, 'px'], ['poster', '--poster', 'Largura dos pôsteres', 100, 260, 10, 150, 'px']];
let salvarT = null;
function salvarLayout(){ clearTimeout(salvarT); salvarT = setTimeout(() => api('/api/layout', layout), 400); }
const editando = () => document.body.classList.contains('editando');

function migrarLayout(){
  // 1.3.8: a aba Nacionais tinha a chave "brasileiro"
  const troca = l => Array.isArray(l) ? l.map(x => x === 'brasileiro' ? 'nacional' : x) : l;
  if (layout.ordem && layout.ordem.pend) layout.ordem.pend = troca(layout.ordem.pend);
  if (layout.ocultos && layout.ocultos.pend) layout.ocultos.pend = troca(layout.ocultos.pend);
  if (layout.textos && layout.textos['aba.brasileiro'] != null){ layout.textos['aba.nacional'] = layout.textos['aba.brasileiro']; delete layout.textos['aba.brasileiro']; }
  // versão anterior guardava só os blocos da Biblioteca
  if (layout.blocos){
    layout.ordem = layout.ordem || {}; layout.ocultos = layout.ocultos || {};
    if (layout.blocos.ordem) layout.ordem['vista:biblioteca'] = layout.blocos.ordem;
    if (layout.blocos.ocultos) layout.ocultos['vista:biblioteca'] = layout.blocos.ocultos;
    delete layout.blocos;
  }
}

const TEMAS = [['', 'Cinema (Escuro)'], ['cinemateca', 'Cinema (Claro)'], ['escuro', 'Escuro'], ['papel', 'Claro'],
  ['mosfilm', 'Mosfilm'], ['technicolor', 'Technicolor'], ['noir', 'Noir'], ['giallo', 'Giallo'], ['neon', 'Neon'],
  ['budapeste', 'O Grande Hotel Budapeste'], ['twinpeaks', 'The Black Lodge'], ['swan', 'The Swan']];
function aplicarLayout(){
  const r = document.documentElement.style;
  for (const [v] of VARS) r.removeProperty(v);
  ['--fonte', ...MEDIDAS.map(m => m[1])].forEach(v => r.removeProperty(v));
  for (const [k, v] of Object.entries(layout.cores || {})) r.setProperty(k, v);
  if (layout.fonte) r.setProperty('--fonte', layout.fonte);
  const tema = new URLSearchParams(location.search).get('tema') ?? layout.tema;  // ?tema=... só para ver, sem salvar
  const raiz = document.documentElement;
  if (tema && TEMAS.some(([v]) => v === tema)) raiz.dataset.tema = tema; else delete raiz.dataset.tema;
  // barra de título da janela (Edge/Chrome em modo app) na mesma cor do fundo do tema
  const fundo = getComputedStyle(raiz).getPropertyValue('--bg').trim();
  if (fundo){ let m = document.querySelector('meta[name="theme-color"]'); if (!m){ m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); } m.content = fundo;
    // janela própria (pywebview): pinta a barra de título do Windows
    const pinta = () => window.pywebview && window.pywebview.api && window.pywebview.api.cor_barra(fundo);
    if (window.pywebview && window.pywebview.api) pinta(); else window.addEventListener('pywebviewready', pinta, {once: true}); }
  for (const [k, v, , , , , , un] of MEDIDAS) if (layout[k]) r.setProperty(v, layout[k] + un);
  // menu: ordem e itens escondidos
  const nav = $('#nav');
  const botoes = [...nav.querySelectorAll('button[data-v]')];
  if (layout.nav && layout.nav.ordem){
    const frag = document.createDocumentFragment();
    layout.nav.ordem.forEach(v => { const b = botoes.find(x => x.dataset.v === v); if (b) frag.appendChild(b); });
    botoes.filter(b => !layout.nav.ordem.includes(b.dataset.v)).forEach(b => frag.appendChild(b));
    nav.insertBefore(frag, nav.firstChild);
  }
  const ocultos = (layout.nav && layout.nav.ocultos) || [];
  botoes.forEach(b => b.classList.toggle('oculto', ocultos.includes(b.dataset.v)));
  aplicarTextos();
}
function aplicarTextos(){
  document.querySelectorAll('[data-txt]').forEach(n => {
    if (n.dataset.orig == null) n.dataset.orig = n.textContent;
    const t = (layout.textos || {})[n.dataset.txt];
    if (document.activeElement !== n) n.textContent = t != null ? t : n.dataset.orig;
  });
  if (editando()) ligarTextos(true);
}

// grupos que podem ser reordenados: blocos de cada tela e os cards de pendência
function grupos(){
  const out = [];
  const v = CC.vista;
  if (['biblioteca', 'entrada', 'config', 'organizar'].includes(v)) { const pai = el.querySelector(':scope > .corpo-bib') || el;
    out.push({id: 'vista:' + v, pai, itens: [...pai.querySelectorAll(':scope > [data-bloco]')], chave: n => n.dataset.bloco, bloco: true}); }
  const pend = el.querySelector('.pend');
  if (pend) out.push({id: 'pend', pai: pend, itens: [...pend.querySelectorAll(':scope > [data-st]')], chave: n => n.dataset.st});
  return out;
}
function aplicarOrdens(){
  for (const g of grupos()){
    const ordem = (layout.ordem || {})[g.id], ocultos = (layout.ocultos || {})[g.id] || [];
    if (ordem){
      const ancora = g.itens.length ? g.itens[g.itens.length - 1].nextSibling : null;
      const lista = [...g.itens].sort((a, b) => {
        const ia = ordem.indexOf(g.chave(a)), ib = ordem.indexOf(g.chave(b));
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
      lista.forEach(n => g.pai.insertBefore(n, ancora));
    }
    for (const n of g.itens){
      n.classList.toggle('oculto', ocultos.includes(g.chave(n)));
      n.dataset.grupo = g.id;
      if (g.bloco){
        n.querySelectorAll(':scope > h3').forEach(h => { if (!h.dataset.txt) h.dataset.txt = g.id + '.' + g.chave(n); });
        let a = n.querySelector(':scope > .alca');
        if (!a){ a = document.createElement('div'); a.className = 'alca'; n.prepend(a); }
        a.innerHTML = `<button class="arrasta" title="Arraste para mudar a ordem">⠿ mover</button><button data-sobe title="Subir">↑</button><button data-desce title="Descer">↓</button>
          <button data-olho>${ocultos.includes(g.chave(n)) ? 'mostrar' : 'esconder'}</button>`;
      } else {
        let x = n.querySelector(':scope > .tira-card');
        if (!x){ x = document.createElement('i'); x.className = 'tira-card'; n.appendChild(x); }
        x.textContent = ocultos.includes(g.chave(n)) ? '+' : '×';
        x.title = ocultos.includes(g.chave(n)) ? 'Mostrar' : 'Esconder';
      }
      n.draggable = editando();
    }
  }
  el.querySelectorAll(':scope > .cab h2').forEach(h => { if (!h.dataset.txt) h.dataset.txt = 'vista:' + CC.vista + '.titulo'; });
  aplicarTextos();
}
function alternarOculto(grupo, chave){
  layout.ocultos = layout.ocultos || {};
  const oc = layout.ocultos[grupo] = layout.ocultos[grupo] || [];
  const i = oc.indexOf(chave); if (i >= 0) oc.splice(i, 1); else oc.push(chave);
  aplicarOrdens(); salvarLayout();
}
function guardarOrdem(grupo){
  const g = grupos().find(x => x.id === grupo); if (!g) return;
  layout.ordem = layout.ordem || {};
  layout.ordem[grupo] = [...g.pai.querySelectorAll(':scope > [data-grupo="' + grupo + '"]')].map(g.chave);
  salvarLayout();
}

// rótulos do menu viram textos editáveis
document.querySelectorAll('#nav button[data-v], #nav #abrirLeg').forEach(b => {
  const no = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
  if (!no) return;
  const s = document.createElement('span'); s.textContent = no.textContent.trim(); s.dataset.txt = 'nav.' + (b.dataset.v || b.id);
  b.replaceChild(s, no);
  if (b.dataset.v){ const x = document.createElement('span'); x.className = 'tira'; x.textContent = '×'; x.title = 'Esconder do menu'; x.dataset.tiraNav = b.dataset.v; b.appendChild(x); }
});
document.querySelectorAll('.form h2, .form p.sub, .fila .top h2, header .brand b, header h1').forEach((n, i) => { if (!n.id && !n.dataset.txt) n.dataset.txt = 'fixo.' + i; });

function ligarTextos(on){
  document.querySelectorAll('[data-txt]').forEach(n => { n.contentEditable = on ? 'true' : 'false'; n.spellcheck = false; });
}
document.addEventListener('input', e => {
  const n = e.target.closest && e.target.closest('[data-txt]');
  if (!n || !editando()) return;
  layout.textos = layout.textos || {};
  layout.textos[n.dataset.txt] = n.textContent;
  salvarLayout();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-txt]') && editando()){ e.preventDefault(); e.target.blur(); } });

// no modo de edição, cliques no menu e nas telas não executam ações (para poder editar)
$('#nav').addEventListener('click', e => {
  if (!editando()) return;
  const x = e.target.closest('[data-tira-nav]');
  e.stopImmediatePropagation(); e.preventDefault();
  if (x){
    layout.nav = layout.nav || {}; const oc = layout.nav.ocultos = layout.nav.ocultos || [];
    const i = oc.indexOf(x.dataset.tiraNav); if (i >= 0) oc.splice(i, 1); else oc.push(x.dataset.tiraNav);
    x.textContent = i >= 0 ? '×' : '+'; x.title = i >= 0 ? 'Esconder do menu' : 'Mostrar no menu';
    aplicarLayout(); salvarLayout();
  }
}, true);
el.addEventListener('click', e => {
  if (!editando()) return;
  if (e.target.closest('#painelAparencia')) return;  // os controles de aparência continuam funcionando
  const b = e.target.closest('.alca button');
  const x = e.target.closest('.tira-card');
  if (!e.target.closest('[data-txt]')){ e.stopImmediatePropagation(); e.preventDefault(); }
  if (x){ const n = x.parentNode; return alternarOculto(n.dataset.grupo, n.dataset.st); }
  if (!b) return;
  const bloco = b.closest('[data-bloco]'), grupo = bloco.dataset.grupo;
  if (b.hasAttribute('data-olho')) return alternarOculto(grupo, bloco.dataset.bloco);
  if (b.hasAttribute('data-sobe')){ const p = bloco.previousElementSibling; if (p && p.dataset.grupo === grupo) bloco.parentNode.insertBefore(bloco, p); }
  if (b.hasAttribute('data-desce')){ const n = bloco.nextElementSibling; if (n && n.dataset.grupo === grupo) bloco.parentNode.insertBefore(n, bloco); }
  guardarOrdem(grupo);
}, true);

// arrastar: blocos, cards e itens do menu
let arrasto = null;
document.addEventListener('dragstart', e => {
  if (!editando() || !e.target.closest) return;
  arrasto = e.target.closest('#nav button[data-v]') || e.target.closest('[data-grupo]');
  if (!arrasto) return;
  arrasto.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move';
  try{ e.dataTransfer.setData('text/plain', ''); e.dataTransfer.setDragImage(arrasto, 20, 20); }catch(_){}
});
document.addEventListener('dragover', e => {
  if (!arrasto) return;
  const alvo = arrasto.dataset.v ? e.target.closest('#nav button[data-v]') : e.target.closest('[data-grupo="' + arrasto.dataset.grupo + '"]');
  if (!alvo || alvo === arrasto || alvo.parentNode !== arrasto.parentNode) return;
  e.preventDefault();
  const r = alvo.getBoundingClientRect();
  const horizontal = arrasto.dataset.grupo === 'pend';
  const depois = horizontal ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
  alvo.parentNode.insertBefore(arrasto, depois ? alvo.nextSibling : alvo);
});
document.addEventListener('dragend', () => {
  if (!arrasto) return;
  arrasto.classList.remove('arrastando');
  if (arrasto.dataset.v){
    layout.nav = layout.nav || {};
    layout.nav.ordem = [...document.querySelectorAll('#nav button[data-v]')].map(b => b.dataset.v);
    salvarLayout();
  } else guardarOrdem(arrasto.dataset.grupo);
  arrasto = null;
});

// controles de aparência: usados no bloco de Configurações e no painel flutuante do modo de edição
function corAtual(v){
  const c = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + [...c.slice(1)].map(x => x + x).join('');
  return '#000000';
}
function controlesAparencia(){
  return `<div class="pe-sec"><span class="pe-tit">Tema</span><select data-tema>${TEMAS.map(([v, n]) => `<option value="${v}" ${(layout.tema || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="pe-sec"><span class="pe-tit">Cores</span><div class="cores">${VARS.map(([v, n]) => `<label title="${n}"><input type="color" data-cor="${v}" value="${corAtual(v)}"><span>${n}</span></label>`).join('')}</div></div>
    <div class="pe-sec"><span class="pe-tit">Texto e tamanhos</span>
      <label class="pe-campo"><span>Fonte</span><select data-fonte>${FONTES.map(([v, n]) => `<option value='${v}' ${(layout.fonte || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${MEDIDAS.map(([k, , n, mi, ma, pa, pd]) => `<label class="pe-campo"><span>${n}</span><input type="range" data-medida="${k}" min="${mi}" max="${ma}" step="${pa}" value="${layout[k] || pd}"></label>`).join('')}</div>
    <div class="lin pe-acoes"><button class="mini" data-lay="export">Exportar</button><button class="mini" data-lay="import">Importar</button><button class="mini" data-lay="reset">Voltar ao padrão</button></div>`;
}
function blocoAparencia(){
  return `<div class="bloco" data-bloco="cfg-aparencia"><h3>Aparência e layout</h3><div class="painel-edicao embutido" id="painelAparencia">
    <p style="margin:0 0 10px">Cores, fonte e tamanhos mudam na hora. Para reescrever textos e mudar a posição dos blocos e cards de qualquer tela, use o modo de edição.</p>
    ${controlesAparencia()}
    <div class="lin"><button class="btn2 forte" data-lay="editar">${editando() ? 'Sair do modo de edição' : 'Editar textos, blocos e cards'}</button></div></div></div>`;
}
function painelEdicao(){
  let p = $('#painelEdicao');
  if (!editando()){ if (p) p.remove(); return; }
  if (!p){ p = document.createElement('div'); p.id = 'painelEdicao'; p.className = 'painel-edicao'; document.body.appendChild(p); }
  p.innerHTML = `<h4>Modo de edição</h4>${controlesAparencia()}
    <div class="lin"><button class="btn2 forte" data-lay="editar">Concluir</button></div>
    <p>Clique num texto tracejado para reescrever. Use ⠿, ↑ e ↓ para mudar a ordem dos blocos de cada tela, arraste os cards e os itens do menu, e “esconder” ou × para tirar algo da tela. Tudo é salvo na hora.</p>`;
}
function sincronizarControles(){
  document.querySelectorAll('[data-cor]').forEach(i => i.value = corAtual(i.dataset.cor));
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && 'tema' in t.dataset){ layout.tema = t.value; layout.cores = {}; aplicarLayout(); sincronizarControles(); salvarLayout(); return; }
  if (t.dataset && t.dataset.cor){ layout.cores = layout.cores || {}; layout.cores[t.dataset.cor] = t.value; aplicarLayout(); salvarLayout(); }
  if (t.dataset && t.dataset.medida){ layout[t.dataset.medida] = +t.value; aplicarLayout(); salvarLayout();
    document.querySelectorAll(`[data-medida="${t.dataset.medida}"]`).forEach(i => { if (i !== t) i.value = t.value; }); }
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.fonte != null){ layout.fonte = e.target.value; aplicarLayout(); salvarLayout(); } });
document.addEventListener('click', async e => {
  const t = e.target.closest ? e.target.closest('[data-lay], #editarLayout') : null;
  if (!t) return;
  const a = t.id === 'editarLayout' ? 'editar' : t.dataset.lay;
  if (a === 'editar') return alternarEdicao();
  if (a === 'reset'){
    if (!await perguntar('Voltar cores, fonte, textos e a ordem dos blocos ao padrão?')) return;
    layout = {}; await api('/api/layout', {}); location.reload();
  }
  if (a === 'export'){
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([JSON.stringify(layout, null, 1)], {type: 'application/json'}));
    l.download = 'layout-kinoglaz.json'; l.click();
  }
  if (a === 'import'){
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { try{ layout = JSON.parse(await i.files[0].text()); await api('/api/layout', layout); location.reload(); } catch(_){ avisar('Esse arquivo não é um layout válido.'); } };
    i.click();
  }
}, true);
function alternarEdicao(){
  const on = document.body.classList.toggle('editando');
  const bEd = $('#editarLayout'); if (bEd) bEd.classList.toggle('on', on);
  ligarTextos(on);
  document.querySelectorAll('#nav button[data-v]').forEach(b => b.draggable = on);
  painelEdicao();
  if (['biblioteca', 'entrada', 'config', 'organizar'].includes(CC.vista)) CC.mostrar(CC.vista); else aplicarOrdens();
}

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
    const t0 = performance.now(), freio = [90, 130, 185, 260], tFreio = freio.reduce((a, b) => a + b, 0);
    while (!ctl.parar && performance.now() - t0 < paraEm - tFreio){
      await f.vira(performance.now() - t0 > viraGlifoEm ? glifo() : digito(), 62); clac();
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
      <label class="sp-lin"><span>&gt;:</span><input id="spNum" autocomplete="off" spellcheck="false" inputmode="numeric"></label>
      <div class="sp-msg" id="spMsg"></div>
      </div><div class="placar"><div class="janela"></div><div class="janela"></div></div>`;
    document.body.appendChild(f);
    const [jM, jS] = f.querySelectorAll('.janela');
    const flaps = ['min', 'min', 'min', 'seg', 'seg'].map(criaFlap);
    flaps.forEach((x, k) => (k < 3 ? jM : jS).appendChild(x.el));
    const i = f.querySelector('#spNum'); i.focus();
    const ctl = {parar: false};
    let feito = false;
    const sair = ok => { if (feito) return; feito = true; ctl.parar = true; f.remove(); fim(ok); };

    async function falha(){
      f.classList.add('erro', 'mostra'); i.disabled = true; f.tabIndex = -1; f.focus();
      if (semMov.matches){ flaps.forEach((x, k) => x.set({g: FINAL[k]})); await espera(1400); return sair(false); }
      await espera(450);  // 000:00 parado um instante
      await Promise.all(flaps.map((x, k) => gira(x, {
        ctl, final: {g: FINAL[k]},
        viraGlifoEm: k >= 3 ? 380 : 750 + (2 - k) * 120,  // os segundos ficam vermelhos primeiro
        paraEm: 1500 + (4 - k) * 380                       // param da direita para a esquerda
      })));
      if (ctl.parar) return;
      const fl = f.querySelector('.flood'); f.classList.add('falha');
      for (let n = 0; n < 400 && !ctl.parar && fl.scrollHeight <= innerHeight + 40; n++){ fl.textContent += 'System Failure'.repeat(4); await espera(22); }
      await espera(1300);
      sair(false);
    }
    async function acerto(){
      f.classList.add('ok'); i.disabled = true; f.querySelector('#spMsg').textContent = 'Executado.';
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
  if (v === 'entrada') Promise.resolve(desenharEntrada()).then(() => CC.vista === 'entrada' && aplicarOrdens());
  if (v === 'config') desenharConfig().then(() => CC.vista === 'config' && aplicarOrdens());
}};
(async () => {
  layout = await api('/api/layout').catch(() => ({})) || {};
  migrarLayout();
  aplicarLayout();
  await Promise.all([carregarCfg(), carregarBib(), paisesProntos]);
  if (['biblioteca', 'entrada', 'config', 'organizar'].includes(CC.vista)) CC.mostrar(CC.vista);
  vigiarFila();
  setInterval(vigiarFila, 3000);
})();
})();
