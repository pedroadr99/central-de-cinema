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

let st = null, lista = guardado('lista', 'watchlist'), esconderVistos = guardado('esconder', false), filtro = guardado('filtro', 'todos'),
  busca = '', importando = false, poll = null;

async function carregar(){
  st = await api({acao: 'estado'});
  clearTimeout(poll);
  if (st.resolvendo && st.resolvendo.ativo) poll = setTimeout(async () => { if (aqui()){ await carregar(); desenhar(); } }, 2500);
}

const estrelas = n => { n = parseFloat(n); if (!n) return ''; return '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : ''); };
function cartao(f){
  const poster = f.poster ? `https://image.tmdb.org/t/p/w342${f.poster}` : '';
  return `<div class="card lbcard ${f.tenho ? 'tenho' : ''}">
    <div class="cap">${poster ? `<img src="${esc(poster)}" alt="" loading="lazy">` : `<div class="ph">${esc(f.nome)}<small>${esc(f.ano)}</small></div>`}
      <div class="lb-selos">${f.tenho ? `<span class="lb-selo tenho">${T('lb.ja_tenho')}</span>` : ''}${f.visto ? `<span class="lb-selo visto">${T('lb.ja_vi')}${f.nota ? ' ' + estrelas(f.nota) : ''}</span>` : ''}</div></div>
    <div class="nm" title="${esc(f.nome)}">${esc(f.nome)}</div><div class="mt">${esc(f.ano)}${f.original && f.original !== f.nome ? ' · ' + esc(f.original) : ''}</div>
    <div class="lb-bts">${f.tenho ? `<button class="mini" data-lba="abrir" data-id="${esc(f.tenho)}">${T('lb.abrir_bib')}</button>` :
      `<button class="mini" data-lba="bitsearch" data-k="${esc(f.k)}">bitsearch</button><button class="mini" data-lba="rutracker" data-k="${esc(f.k)}">RuTracker</button>`}</div></div>`;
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
  if (!st){ el.innerHTML = abas + `<p class="d" style="padding:20px">${T('ficha.buscando')}</p>`; return; }
  if (!st.importado){ el.innerHTML = abas + `<div class="corpo-bib"><div class="cab"><div class="tit"><h2>${T('lb.quero')}</h2><p class="sub">${T('lb.sub')}</p></div></div>${blocoImportar(true)}</div>`; return; }
  const L = st.listas.find(l => l.id === lista) || st.listas[0]; lista = L.id;
  const todos = L.filmes.map(k => st.filmes[k]);
  const n = {lista: todos.length, falta: todos.filter(f => !f.tenho).length, tenho: todos.filter(f => f.tenho).length, vi: todos.filter(f => f.visto).length};
  const q = busca.trim().toLowerCase();
  const vis = todos.filter(f => (!esconderVistos || !f.visto) && (filtro === 'todos' || (filtro === 'falta' ? !f.tenho : f.tenho))
    && (!q || (f.nome + ' ' + f.original).toLowerCase().includes(q)));
  const r = st.resolvendo || {};
  const foco = document.activeElement && document.activeElement.id === 'lbBusca' ? document.activeElement.selectionStart : null;
  el.innerHTML = abas + `<div class="corpo-bib"><div class="cab"><div class="tit"><h2>${T('lb.quero')}</h2>
      <p class="sub">${T('lb.importado_em', {quando: new Date(st.importado_em * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'})})}</p></div>
      <div class="acoes"><button class="btn2" data-lba="mostrarImportar">${T('lb.reimportar')}</button></div></div>
    <div class="lb-reimportar hide">${blocoImportar(false)}</div>
    <div class="chips lb-listas" data-bloco="lb-listas">${st.listas.map(l => `<span class="chip ${l.id === lista ? 'on' : ''}" data-lbl="${esc(l.id)}">${esc(l.nome)} <b>${l.filmes.length}</b></span>`).join('')}</div>
    <div class="lb-contadores" data-bloco="lb-contadores">
      <button class="lb-cont ${filtro === 'todos' ? 'on' : ''}" data-lbf="todos"><b>${n.lista}</b>${T('lb.na_lista')}</button>
      <button class="lb-cont ${filtro === 'falta' ? 'on' : ''}" data-lbf="falta"><b>${n.falta}</b>${T('lb.nao_tenho')}</button>
      <button class="lb-cont ${filtro === 'tenho' ? 'on' : ''}" data-lbf="tenho"><b>${n.tenho}</b>${T('lb.ja_tenho')}</button>
      <div class="lb-cont"><b>${n.vi}</b>${T('lb.ja_vi')}</div></div>
    <div class="filtros lin" style="gap:12px;flex-wrap:wrap;margin:12px 0"><input type="search" id="lbBusca" value="${esc(busca)}" placeholder="${esc(T('lb.buscar'))}">
      <label class="liga"><input type="checkbox" id="lbEsconder" ${esconderVistos ? 'checked' : ''}> ${T('lb.esconder_vistos')}</label>
      ${r.ativo ? `<span class="d">${T('lb.procurando_tmdb', {feitos: r.feitos, total: r.total})}</span>` : ''}</div>
    ${vis.length ? `<div class="grade lb-grade">${vis.map(cartao).join('')}</div>` : `<p class="vazio2">${T('lb.vazio')}</p>`}</div>`;
  if (foco !== null){ const i = $('#lbBusca'); i.focus(); i.setSelectionRange(foco, foco); }
}

function escolherZip(){
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip,application/zip';
    i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }; i.click(); });
}
el.addEventListener('click', async e => {
  if (!aqui()) return;
  const l = e.target.closest('[data-lbl]'); if (l){ lista = l.dataset.lbl; guardar('lista', lista); return desenhar(); }
  const f = e.target.closest('[data-lbf]'); if (f){ filtro = f.dataset.lbf; guardar('filtro', filtro); return desenhar(); }
  const b = e.target.closest('[data-lba]'); if (!b) return;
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
el.addEventListener('change', e => { if (aqui() && e.target.id === 'lbEsconder'){ esconderVistos = e.target.checked; guardar('esconder', esconderVistos); desenhar(); } });

window.CCLb = {desenhar(){ desenhar(); carregar().then(desenhar); }};
})();
