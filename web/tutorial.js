// Tutorial de cada aba: uma sequência de balões, começando pela visão geral, depois cada bloco, e no fim as recomendações de uso.
(() => {
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const T = (k, v) => window.t(k, v);
const dica = (t, x) => ({dica: true, titulo: t, texto: x});

const SYNC_CENARIOS = [
  dica(T('tut.sync_primeiro'), T('tut.sync_primeiro_x')),
  dica(T('tut.sync_metodo'), T('tut.sync_metodo_x')),
  dica(T('tut.sem_legenda'), T('tut.sem_legenda_x')),
];
const FLUXO = dica(T('tut.fluxo'), T('tut.fluxo_x'));
const TRADUTORES = dica(T('tut.tradutores'), T('tut.tradutores_x'));

const PASSOS = {
  biblioteca: [
    {titulo: T('tut.biblioteca.1'), texto: T('tut.biblioteca.1_x')},
    {sel: '.faixa .palco', titulo: T('tut.biblioteca.2'), texto: T('tut.biblioteca.2_x')},
    {sel: '#bLer', titulo: T('tut.biblioteca.3'), texto: T('tut.biblioteca.3_x')},
    {sel: '[data-bloco="pendencias"]', titulo: T('tut.biblioteca.4'), texto: T('tut.biblioteca.4_x')},
    {sel: '[data-bloco="visoes"]', titulo: T('tut.biblioteca.5'), texto: T('tut.biblioteca.5_x')},
    {sel: '[data-bloco="filtros"]', titulo: T('tut.biblioteca.6'), texto: T('tut.biblioteca.6_x')},
    {sel: '[data-bloco="grade"] .card', titulo: T('tut.biblioteca.7'), texto: T('tut.biblioteca.7_x')},
    FLUXO, ...SYNC_CENARIOS,
  ],
  organizar: [
    {titulo: T('tut.organizar.1'), texto: T('tut.organizar.1_x')},
    {sel: '[data-oa="identificar"]', titulo: T('tut.organizar.2'), texto: T('tut.organizar.2_x')},
    {sel: '[data-bloco="org-novos"]', titulo: T('tut.organizar.3'), texto: T('tut.organizar.3_x')},
    {sel: '[data-bloco="org-estrutura"]', titulo: T('tut.organizar.4'), texto: T('tut.organizar.4_x')},
    {sel: '[data-bloco="org-entrada"]', titulo: T('tut.organizar.entrada'), texto: T('tut.organizar.entrada_x')},
    {sel: '[data-bloco="org-reorg"]', titulo: T('tut.organizar.5'), texto: T('tut.organizar.5_x')},
    {sel: '[data-bloco="org-origens"]', titulo: T('tut.organizar.6'), texto: T('tut.organizar.6_x')},
    {sel: '[data-bloco="org-hist"]', titulo: T('tut.organizar.7'), texto: T('tut.organizar.7_x')},
    dica(T('tut.organizar.8'), T('tut.organizar.8_x')),
  ],
  quero: [
    {titulo: T('tut.quero.1'), texto: T('tut.quero.1_x')},
    {sel: '[data-bloco="lb-listas"]', titulo: T('tut.quero.2'), texto: T('tut.quero.2_x')},
    {sel: '[data-bloco="lb-filtros"]', titulo: T('tut.quero.3'), texto: T('tut.quero.3_x')},
    {sel: '.lb-grade .lbcard', titulo: T('tut.quero.4'), texto: T('tut.quero.4_x')},
    {sel: '[data-bloco="lb-importar"]', titulo: T('tut.quero.5'), texto: T('tut.quero.5_x')},
  ],
  plex: [
    {titulo: T('tut.plex.1'), texto: T('tut.plex.1_x')},
    {sel: '[data-bloco="plex-secoes"]', titulo: T('tut.plex.2'), texto: T('tut.plex.2_x')},
    {sel: '[data-bloco="plex-colecoes"]', titulo: T('tut.plex.3'), texto: T('tut.plex.3_x')},
    dica(T('tut.plex.4'), T('tut.plex.4_x')),
  ],
  legendar: [
    {titulo: T('tut.legendar.1'), texto: T(/Mac/i.test(navigator.platform) ? 'tut.legendar.1_x_mac' : 'tut.legendar.1_x')},
    {sel: '#arquivos', titulo: T('tut.legendar.2'), texto: T('tut.legendar.2_x')},
    {sel: '#idioma', titulo: T('tut.legendar.3'), texto: T('tut.legendar.3_x')},
    {sel: '#traduzirJunto', titulo: T('tut.legendar.4'), texto: T('tut.legendar.4_x')},
    {sel: '#motor', titulo: T('tut.legendar.5'), texto: T('tut.legendar.5_x')},
    {sel: '#g-copiar', titulo: T('tut.legendar.6'), texto: T('tut.legendar.6_x')},
    {sel: '.fila', titulo: T('tut.legendar.7'), texto: T('tut.legendar.7_x')},
    SYNC_CENARIOS[2], TRADUTORES,
  ],
  traduzir: [
    {titulo: T('tut.traduzir.1'), texto: T('tut.traduzir.1_x')},
    {sel: '#arquivos', titulo: T('tut.traduzir.2'), texto: T('tut.traduzir.2_x')},
    {sel: '#motor', titulo: T('tut.traduzir.3'), texto: T('tut.traduzir.3_x')},
    {sel: '#origem', titulo: T('tut.traduzir.4'), texto: T('tut.traduzir.4_x')},
    TRADUTORES,
    dica(T('tut.traduzir.5'), T('tut.traduzir.5_x')),
  ],
  sincronizar: [
    {titulo: T('tut.sincronizar.1'), texto: T('tut.sincronizar.1_x')},
    {sel: '#syVideo', titulo: T('tut.sincronizar.2'), texto: T('tut.sincronizar.2_x')},
    {sel: '#syLegs', titulo: T('tut.sincronizar.3'), texto: T('tut.sincronizar.3_x')},
    {sel: '#syFf', titulo: T('tut.sincronizar.4'), texto: T('tut.sincronizar.4_x')},
    {sel: '#syAl', titulo: T('tut.sincronizar.5'), texto: T('tut.sincronizar.5_x')},
    {sel: '#syWh', titulo: T('tut.sincronizar.6'), texto: T('tut.sincronizar.6_x')},
    ...SYNC_CENARIOS,
  ],
  baixar: [
    {titulo: T('tut.baixar.1'), texto: T('tut.baixar.1_x')},
    {sel: '#url', titulo: T('tut.baixar.2'), texto: T('tut.baixar.2_x')},
    {sel: '#pasta', titulo: T('tut.baixar.3'), texto: T('tut.baixar.3_x')},
    {sel: '#formato', titulo: T('tut.baixar.4'), texto: T('tut.baixar.4_x')},
    {sel: '#dlLeg', titulo: T('tut.baixar.legendas'), texto: T('tut.baixar.legendas_x')},
    dica(T('tut.baixar.5'), T('tut.baixar.5_x')),
  ],
  ferramentas: [
    {titulo: T('tut.ferramentas.1'), texto: T('tut.ferramentas.1_x')},
    {sel: '#ferr', titulo: T('tut.ferramentas.2'), texto: T('tut.ferramentas.2_x')},
    {sel: '#atuTudo', titulo: T('tut.ferramentas.3'), texto: T('tut.ferramentas.3_x')},
  ],
  config: [
    {titulo: T('tut.config.1'), texto: T('tut.config.1_x')},
    {sel: '[data-bloco="cfg-indice"]', titulo: T('tut.config.indice'), texto: T('tut.config.indice_x')},
    {sel: '[data-bloco="cfg-pastas"]', titulo: T('tut.config.2'), texto: T('tut.config.2_x')},
    {sel: '[data-bloco="cfg-vigia"]', titulo: T('tut.config.vigia'), texto: T('tut.config.vigia_x')},
    {sel: '[data-bloco="cfg-idiomas"]', titulo: T('tut.config.3'), texto: T('tut.config.3_x')},
    {sel: '[data-bloco="cfg-chaves"]', titulo: T('tut.config.4'), texto: T('tut.config.4_x')},
    {sel: '[data-bloco="cfg-titulos"]', titulo: T('tut.config.5'), texto: T('tut.config.5_x')},
    {sel: '[data-bloco="cfg-tradutor"]', titulo: T('tut.config.6'), texto: T('tut.config.6_x')},
    TRADUTORES,
    {sel: '.nav-apps', titulo: T('tut.config.abrir'), texto: T('tut.config.abrir_x')},
  ],
};

let passos = [], i = 0;
// {pasta} e {estrutura} nos textos: as do próprio usuário (os textos são do app; os valores vêm escapados)
function preencher(x){
  const c = (window.CCCfg && window.CCCfg()) || {}, o = (window.CCOrg && window.CCOrg()) || {};
  return x.replace('{pasta}', esc(c.biblioteca || '')).replace('{estrutura}', esc(o.estrutura || c.estrutura || '{pais}'));
}
function visivel(n){ return n && n.offsetParent !== null && n.getBoundingClientRect().height > 0; }
function alvo(p){
  if (!p.sel) return null;
  let n = document.querySelector(p.sel);
  if (n && n.matches('input[type=checkbox]')) n = n.closest('label') || n;
  return visivel(n) ? n : null;
}
function fechar(){ ['tutFundo', 'tutBalao'].forEach(id => { const n = document.getElementById(id); if (n) n.remove(); }); document.removeEventListener('keydown', tecla); }
function tecla(e){ if (e.key === 'Escape') fechar(); if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); }
function ir(d){ i = Math.max(0, Math.min(passos.length - 1, i + d)); mostrar(); }
function mostrar(){
  const p = passos[i], n = alvo(p);
  let fundo = $('#tutFundo'), bal = $('#tutBalao');
  if (!fundo){ fundo = document.createElement('div'); fundo.id = 'tutFundo'; document.body.appendChild(fundo); fundo.onclick = fechar; }
  if (!bal){ bal = document.createElement('div'); bal.id = 'tutBalao'; document.body.appendChild(bal);
    bal.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'x') fechar(); else if (b.dataset.t === '+' && i === passos.length - 1) fechar(); else ir(b.dataset.t === '+' ? 1 : -1); }; }
  const ing = window.Ingrid && window.Ingrid.ativa();
  const expr = i === 0 ? 'feliz' : i === passos.length - 1 ? 'comemorando' : p.dica ? 'pensando' : 'explicando';
  bal.className = (p.dica ? 'dica' : '') + (ing ? ' com-ing' : '');
  // barrinhas no alto, uma por passo (como nos stories): as já vistas cheias, a do passo atual enchendo
  const barras = passos.length > 1 ? `<div class="tut-barras" aria-hidden="true">${passos.map((_, k) => `<i class="${k < i ? 'cheia' : k === i ? 'agora' : ''}"><b></b></i>`).join('')}</div>` : '';
  bal.innerHTML = barras + (ing ? `<div class="ing-lado">${window.Ingrid.avatar(expr)}</div><div class="ing-corpo">` : '') + `<div class="tt">${ing ? '' : p.dica ? '💡 ' : ''}${esc(p.titulo)}<span>${ing ? 'Ingrid | ' : ''}${T('tut.de', {i: i + 1, n: passos.length})}</span></div>
    <div class="tx">${p.dica ? p.texto : preencher(p.texto).replace(/\n\n/g, '<br><br>')}</div>
    <div class="tb"><button data-t="x" class="mini">${T('tut.fechar')}</button><span style="flex:1"></span>
      ${i ? `<button data-t="-" class="mini">${T('tut.anterior')}</button>` : ''}<button data-t="+" class="btn2 forte">${T(i === passos.length - 1 ? 'tut.concluir' : 'tut.proximo')}</button></div>` + (ing ? '</div>' : '');
  if (n){
    const alto = n.getBoundingClientRect().height > innerHeight * .55;  // grade de filmes, listas longas...
    n.scrollIntoView({block: alto ? 'start' : 'center', behavior: 'instant'});
    if (alto) scrollBy(0, -90);
    const r0 = n.getBoundingClientRect(), m = 6;
    // o que está na tela do elemento (um bloco maior que a janela não pode jogar o balão para o canto)
    const r = {left: r0.left, right: r0.right, width: r0.width, top: Math.max(r0.top, 8), bottom: Math.min(r0.bottom, innerHeight - 8)};
    r.height = r.bottom - r.top;
    Object.assign(fundo.style, {left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + 2 * m + 'px', height: r.height + 2 * m + 'px'});
    fundo.className = 'foco';
    const bw = Math.min(ing ? Math.max(440, Math.min(innerWidth * .34, 660)) : 380, innerWidth - 24), bh = bal.offsetHeight;
    let top = r.bottom + 14, left = Math.min(Math.max(12, r.left), innerWidth - bw - 12);
    if (top + bh > innerHeight - 12) top = Math.max(12, r.top - bh - 14);
    if (top < 12 || (top + bh > r.top && top < r.bottom)){ top = Math.max(12, Math.min(innerHeight - bh - 12, r.top)); left = r.right + 14 + bw < innerWidth ? r.right + 14 : Math.max(12, r.left - bw - 14); }
    if (alto){ top = Math.max(12, innerHeight - bh - 24); left = Math.min(Math.max(12, r.left + (r.width - bw) / 2), innerWidth - bw - 12); }
    Object.assign(bal.style, {top: top + 'px', left: left + 'px', width: bw + 'px', transform: ''});
  } else {
    fundo.className = 'geral'; fundo.removeAttribute('style');
    Object.assign(bal.style, {top: '50%', left: '50%', width: Math.min(ing ? Math.max(480, Math.min(innerWidth * .38, 720)) : 460, innerWidth - 24) + 'px', transform: 'translate(-50%,-50%)'});
  }
}
function iniciar(){
  const v = window.CC.vista === 'biblioteca' && window.CC.subBib === 'quero' ? 'quero' : window.CC.vista;
  passos = (PASSOS[v] || [{titulo: T('tut.titulo'), texto: T('tut.sem')}]).filter(p => !p.sel || alvo(p));
  i = 0; fechar(); document.addEventListener('keydown', tecla); mostrar();
}
const bt = document.createElement('button');
bt.className = 'ghost'; bt.id = 'tutorial'; bt.textContent = T('tut.titulo'); bt.title = T('tut.dica_botao');
$('header').appendChild(bt);
bt.onclick = iniciar;
addEventListener('resize', () => { if ($('#tutBalao')) mostrar(); });
// ?tutorial=N abre o tutorial da aba já no passo N (útil para prints)
{ const n = new URLSearchParams(location.search).get('tutorial'); if (n != null) setTimeout(() => { iniciar(); i = Math.min(passos.length - 1, +n || 0); mostrar(); }, 900); }
})();
