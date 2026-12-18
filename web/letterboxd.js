// Biblioteca > Quero ver: watchlist e listas do Letterboxd (importadas do arquivo de exportação), com o que já tenho e já vi.
(() => {
const $ = s => document.querySelector(s);
const T = (k, v) => window.t(k, v);
const LOC = window.LOC;
const el = $('#largo');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const api = corpo => fetch('/api/letterboxd', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corpo)}).then(r => r.json());
const aqui = () => window.CC && window.CC.vista === 'biblioteca' && window.CC.subBib === 'quero';
const guardado = (k, v) => { try{ const x = localStorage.getItem('kg-lb-' + k); return x == null ? v : JSON.parse(x); }catch(_){ return v; } };
const guardar = (k, v) => { try{ localStorage.setItem('kg-lb-' + k, JSON.stringify(v)); }catch(_){} };

let st = null, lista = guardado('lista', 'watchlist'), fTenho = guardado('tenho', 'todos'), fVi = guardado('vi', 'todos'),
  busca = '', importando = false, poll = null;

async function carregar(){
  st = await api({acao: 'estado'});
  clearTimeout(poll);
  if (st.resolvendo && st.resolvendo.ativo) poll = setTimeout(async () => { if (aqui()){ await carregar(); desenhar(); } }, 2500);
}

const estrelas = n => { n = parseFloat(n); if (!n) return ''; return '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : ''); };
const botoesBusca = f => `<button class="mini" data-lba="bitsearch" data-k="${esc(f.k)}">bitsearch</button><button class="mini" data-lba="rutracker" data-k="${esc(f.k)}">RuTracker</button>`;
function cartao(f){
  const poster = f.poster_url || '';
  return `<div class="card lbcard ${f.tenho ? 'tenho' : ''}" data-lbk="${esc(f.k)}" tabindex="0">
    <div class="cap">${poster ? `<img src="${esc(poster)}" alt="" loading="lazy">` : `<div class="ph">${esc(f.titulo)}<small>${esc(f.ano)}</small></div>`}
      <div class="lb-selos">${f.conferir ? `<span class="lb-selo conferir" title="${esc(T('lb.conferir_dica'))}">${T('lb.conferir')}</span>` : ''}${f.tenho ? `<span class="lb-selo tenho">${T('lb.ja_tenho')}</span>` : ''}${f.visto ? `<span class="lb-selo visto">${T('lb.ja_vi')}${f.nota ? ' ' + estrelas(f.nota) : ''}</span>` : ''}</div></div>
    <div class="nm" title="${esc(f.titulo)}">${esc(f.titulo)}</div><div class="mt" title="${esc(f.original)}">${esc(f.ano)}${f.original && f.original !== f.titulo ? ' | ' + esc(f.original) : ''}</div>
    <div class="lb-bts">${f.tenho ? `<button class="mini" data-lba="abrir" data-id="${esc(f.tenho)}">${T('lb.abrir_bib')}</button>` : botoesBusca(f)}</div></div>`;
}
function blocoImportar(primeira){
  return `<div class="bloco lb-importar" data-bloco="lb-importar"><h3>${T(primeira ? 'lb.importar_t' : 'lb.reimportar_t')}</h3>
    <ol class="lb-passos"><li>${T('lb.passo1')}</li><li>${T('lb.passo2')}</li><li>${T('lb.passo3')}</li></ol>
    <div class="lin" style="gap:8px;flex-wrap:wrap"><button class="btn2 forte" data-lba="importar" ${importando ? 'disabled' : ''}>${T(importando ? 'lb.importando' : 'lb.escolher_zip')}</button>
      <button class="btn2" data-lba="site">${T('lb.abrir_export')}</button>
      ${primeira ? '' : `<button class="mini" data-lba="apagar">${T('lb.apagar')}</button>`}</div>
    ${st && !st.tem_tmdb ? `<p class="d">${T('lb.sem_tmdb')}</p>` : ''}</div>`;
}
function desenhar(){
  if (!aqui()) return;
  const abas = window.CCAbasBib ? window.CCAbasBib() : '';
  const por = h => window.CCPorComAbas ? window.CCPorComAbas(el, h) : (el.innerHTML = h);
  if (!st){ por(abas + `<p class="d" style="padding:20px">${T('ficha.buscando')}</p>`); return; }
  if (!st.importado){ por(abas + `<div class="corpo-bib"><div class="cab"><div class="tit"><h2>${T('lb.quero')}</h2><p class="sub">${T('lb.sub')}</p></div></div>${blocoImportar(true)}</div>`); return; }
  const L = st.listas.find(l => l.id === lista) || st.listas[0]; lista = L.id;
  const todos = L.filmes.map(k => st.filmes[k]);
  const q = busca.trim().toLowerCase();
  const vis = todos.filter(f => (fTenho === 'todos' || (fTenho === 'sim') === !!f.tenho) && (fVi === 'todos' || (fVi === 'sim') === !!f.visto)
    && (!q || (f.titulo + ' ' + f.nome + ' ' + f.original).toLowerCase().includes(q)));
  const seg = (id, atual, ops) => `<div class="seg" role="group" data-seg="${id}">${ops.map(([v, k, n]) =>
    `<button class="${atual === v ? 'on' : ''}" data-segv="${v}">${T(k)} <b>${n}</b></button>`).join('')}</div>`;
  const r = st.resolvendo || {};
  const foco = document.activeElement && document.activeElement.id === 'lbBusca' ? document.activeElement.selectionStart : null;
  por(abas + `<div class="corpo-bib"><div class="cab"><div class="tit"><h2>${T('lb.quero')}</h2>
      <p class="sub">${T('lb.importado_em', {quando: new Date(st.importado_em * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'})})}</p></div>
      <div class="acoes"><button class="btn2" data-lba="mostrarImportar">${T('lb.reimportar')}</button></div></div>
    <div class="lb-reimportar hide">${blocoImportar(false)}</div>
    <div class="filtros lb-filtros" data-bloco="lb-filtros">
      <label class="campo-mini" data-bloco="lb-listas">${T('lb.lista')} <select id="lbLista">${st.listas.map(l => `<option value="${esc(l.id)}" ${l.id === lista ? 'selected' : ''}>${esc(l.nome)} (${l.filmes.length})</option>`).join('')}</select></label>
      ${seg('tenho', fTenho, [['todos', 'lb.todos', todos.length], ['sim', 'lb.tenho', todos.filter(f => f.tenho).length], ['nao', 'lb.nao_tenho', todos.filter(f => !f.tenho).length]])}
      ${seg('vi', fVi, [['todos', 'lb.todos', todos.length], ['sim', 'lb.vi', todos.filter(f => f.visto).length], ['nao', 'lb.nao_vi', todos.filter(f => !f.visto).length]])}
      <input type="search" id="lbBusca" value="${esc(busca)}" placeholder="${esc(T('lb.buscar'))}">
      ${r.ativo ? `<span class="d">${T('lb.procurando_tmdb', {feitos: r.feitos, total: r.total})}</span>` : ''}</div>
    ${vis.length ? `<div class="grade lb-grade">${vis.map(cartao).join('')}</div>` : `<p class="vazio2">${T('lb.vazio')}</p>`}</div>`);
  if (foco !== null){ const i = $('#lbBusca'); i.focus(); i.setSelectionRange(foco, foco); }
}

function escolherZip(){
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip,application/zip';
    i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }; i.click(); });
}
el.addEventListener('click', async e => {
  if (!aqui()) return;
  const sg = e.target.closest('[data-segv]');
  if (sg){ const g = sg.closest('[data-seg]').dataset.seg; if (g === 'tenho'){ fTenho = sg.dataset.segv; guardar('tenho', fTenho); } else { fVi = sg.dataset.segv; guardar('vi', fVi); } return desenhar(); }
  const b = e.target.closest('[data-lba]');
  if (!b){ const c = e.target.closest('[data-lbk]'); if (c) return abrirFicha(st.filmes[c.dataset.lbk]); return; }
  const a = b.dataset.lba;
  if (a === 'mostrarImportar'){ const x = el.querySelector('.lb-reimportar'); if (x) x.classList.toggle('hide'); return; }
  if (a === 'site') return fetch('/api/abrir', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({app: 'letterboxd', pagina: 'export'})});
  if (a === 'importar'){
    const arq = await escolherZip(); if (!arq) return;
    importando = true; desenhar();
    const r = await api({acao: 'importar', arquivo: arq}); importando = false;
    if (r.erro){ window.avisar(r.erro); return desenhar(); }
    st = r; lista = 'watchlist'; await carregar(); return desenhar();
  }
  if (a === 'apagar'){ if (!await window.perguntar(T('lb.apagar_perg'))) return; await api({acao: 'apagar'}); await carregar(); return desenhar(); }
  if (a === 'abrir') return window.CCAbrirFicha && window.CCAbrirFicha(b.dataset.id);
  if (a === 'bitsearch' || a === 'rutracker'){
    const fm = st.filmes[b.dataset.k]; if (!fm) return;
    return fetch('/api/abrir', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({busca: a, filme: fm})});
  }
});
el.addEventListener('input', e => { if (aqui() && e.target.id === 'lbBusca'){ busca = e.target.value; desenhar(); } });
el.addEventListener('change', e => { if (aqui() && e.target.id === 'lbLista'){ lista = e.target.value; guardar('lista', lista); desenhar(); } });
el.addEventListener('keydown', e => { if (aqui() && e.key === 'Enter' && e.target.matches('[data-lbk]')) abrirFicha(st.filmes[e.target.dataset.lbk]); });

// ficha do filme: a da Biblioteca para quem já tem; para os outros, uma ficha com os dados do TMDB
const abrirLetterboxd = f => fetch('/api/abrir', {method: 'POST', headers: {'Content-Type': 'application/json'},
  body: JSON.stringify(f.uri ? {letterboxd_uri: f.uri} : {app: 'letterboxd', tmdb: f.tmdb})});
async function abrirFicha(f){
  if (!f) return;
  if (f.tenho && window.CCAbrirFicha) return window.CCAbrirFicha(f.tenho);
  let fundo = $('#lbFicha');
  const nova = !fundo;
  if (!fundo){ fundo = document.createElement('div'); fundo.id = 'lbFicha'; fundo.className = 'fundo'; document.body.appendChild(fundo);
    fundo.addEventListener('click', async e => {
      if (e.target === fundo || e.target.closest('[data-lbf="fechar"]')) return fecharLb();
      const b = e.target.closest('[data-lbf]'); if (!b) return;
      const fm = st.filmes[fundo.dataset.k]; if (!fm) return;
      if (b.dataset.lbf === 'letterboxd') return abrirLetterboxd(fm);
      if (b.dataset.lbf === 'corrigir' || b.dataset.lbf === 'cbuscar') return buscarCorr(fm, b.dataset.lbf === 'cbuscar');
      if (b.dataset.lbf === 'cfechar'){ corr = null; return redesenharFicha(); }
      if (b.dataset.lbf === 'cescolher' || b.dataset.lbf === 'cdesfazer'){
        b.disabled = true;
        const r = await api({acao: 'corrigir', k: fm.k, uri: fm.uri, tmdb: b.dataset.lbf === 'cescolher' ? b.dataset.t : ''});
        if (r.erro) return window.CC.avisar ? window.CC.avisar(r.erro) : alert(r.erro);
        corr = null; await carregar(); desenhar(); return abrirFicha(st.filmes[fm.k]);
      }
      if (b.dataset.lbf === 'atividade') return api({acao: 'atividade', filme: fm}).then(r => r.url && fetch('/api/abrir', {method: 'POST',
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify({letterboxd_uri: r.url})}));
      fetch('/api/abrir', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({busca: b.dataset.lbf, filme: fm})});
    }); }
  if (fundo.dataset.k !== f.k) corr = null;
  fundo.dataset.k = f.k;
  const nome = c => (window.CCPaises && window.CCPaises.nome(c)) || c;
  const corpo = d => {
    const poster = f.poster_url;  // o mesmo do cartão
    const info = d ? [[T('ficha.diretor'), d.diretores.join(', ')], [T('ficha.pais'), d.paises.map(nome).join(', ')], [T('ficha.genero'), d.generos.join(', ')],
      [T('ficha.duracao'), d.duracao ? T('ficha.min', {n: d.duracao}) : ''], ['TMDB', d.nota ? d.nota.toFixed(1) : '']].filter(x => x[1])
      .map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join('') : '';
    return `<div class="ficha ficha2" ${poster ? `style="--pst:url('${esc(poster)}')"` : ''}><button class="fechar" data-lbf="fechar" title="${T('ficha.fechar_esc')}">×</button>
      <div><div class="pst">${poster ? `<img src="${esc(poster)}" alt="">` : ''}</div>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px"><button class="btn2" data-lbf="letterboxd" title="${T('ficha.letterboxd_dica')}">${T('ficha.letterboxd')}</button>
          ${st.usuario ? `<button class="btn2" data-lbf="atividade" title="${T('lb.atividade_dica')}">${T('lb.atividade')}</button>` : ''}
          <button class="btn2" data-lbf="corrigir">${T('ficha.corrigir')}</button></div></div>
      <div><h2>${esc(f.titulo)} <span style="color:var(--mute);font-weight:400">(${esc(f.ano)})</span></h2>
        ${corr ? corrHtml(f) : ''}
        <div class="orig" dir="auto">${esc((d && d.original) || f.original || '')}${f.visto ? ' | ' + T('lb.ja_vi') + (f.nota ? ' ' + estrelas(f.nota) : '') : ''}</div>
        ${d ? `<div class="info">${info}</div>${d.sinopse ? `<div class="sinopse">${esc(d.sinopse)}</div>` : ''}` : d === null ? `<p class="d">${T('ficha.buscando')}</p>` : ''}
        <div class="msg">${T('lb.nao_tenho_ficha')}</div>
        <div class="lb-bts lb-bts-ficha"><button class="btn2 forte" data-lbf="bitsearch">${T('lb.buscar_em', {site: 'bitsearch'})}</button><button class="btn2 forte" data-lbf="rutracker">${T('lb.buscar_em', {site: 'RuTracker'})}</button></div></div></div>`;
  };
  // dados do TMDB guardados por filme: uma resposta atrasada nunca cai na ficha de outro
  const dados = () => f.tmdb ? (fichas.has(f.tmdb) ? fichas.get(f.tmdb) : null) : undefined;
  redesenharFicha = () => { if (fundo.isConnected && fundo.dataset.k === f.k) fundo.innerHTML = corpo(dados()); };
  fundo.innerHTML = corpo(dados());
  if (nova && window.CCVoo) window.CCVoo.abrir(fundo);
  if (!f.tmdb || fichas.has(f.tmdb)) return;
  const d = await api({acao: 'ficha', tmdb: f.tmdb});
  fichas.set(f.tmdb, d.erro ? undefined : d);
  redesenharFicha();
}
function fecharLb(){
  const f = $('#lbFicha'); if (!f) return;
  f.removeAttribute('id');
  window.CCVoo ? window.CCVoo.fechar(f, () => f.remove()) : f.remove();
}
// corrigir a correspondência com o TMDB (como na Biblioteca)
let corr = null, redesenharFicha = () => {};
const fichas = new Map();
function corrHtml(f){
  const rs = corr.resultados;
  return `<div class="bloco" style="margin:6px 0 14px"><h3>${T('ficha.corrigir')}</h3>
    <div class="filtros"><input type="search" id="lbcBusca" value="${esc(corr.texto)}" placeholder="${T('ficha.c_busca')}" style="flex:1;min-width:200px">
      <input type="text" id="lbcAno" value="${esc(corr.ano || '')}" placeholder="${T('ficha.ano')}" style="width:70px"><button class="mini" data-lbf="cbuscar">${T('ficha.buscar')}</button>
      ${f.corrigido ? `<button class="mini" data-lbf="cdesfazer">${T('lb.desfazer_corr')}</button>` : ''}<button class="mini" data-lbf="cfechar">${T('ficha.fechar')}</button></div>
    <div class="cands">${rs === 'carregando' ? `<div class="e">${T('ficha.buscando')}</div>` : (rs || []).length ? rs.map(r => `<div class="cand ${String(r.id) === String(f.tmdb) ? 'atual' : ''}">${r.poster ? `<img src="${esc(r.poster)}" alt="">` : '<div class="semimg"></div>'}
      <div><b>${esc(r.titulo)}</b> <span style="color:var(--mute)">(${esc(r.ano || '?')})</span>${r.original && r.original !== r.titulo ? `<div class="d">${esc(r.original)}</div>` : ''}<div class="d">${esc(r.sinopse || '')}</div></div>
      <button class="mini" data-lbf="cescolher" data-t="${r.id}">${T('ficha.e_este')}</button></div>`).join('') : rs ? `<div class="e">${T('org.nada_cir')}</div>` : ''}</div></div>`;
}
async function buscarCorr(f, daTela){
  const texto = daTela ? $('#lbcBusca').value : f.nome, ano = daTela ? $('#lbcAno').value : f.ano;
  corr = {texto, ano, resultados: 'carregando'}; redesenharFicha();
  const r = await fetch('/api/filme/buscar', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({texto, ano})}).then(r => r.json());
  if (corr){ corr.resultados = r.resultados || []; redesenharFicha(); }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') fecharLb();
  if (e.key === 'Enter' && (e.target.id === 'lbcBusca' || e.target.id === 'lbcAno')){ const fm = st.filmes[($('#lbFicha') || {}).dataset.k]; if (fm) buscarCorr(fm, true); }
});

window.CCLb = {desenhar(){ desenhar(); carregar().then(desenhar); }};
})();
