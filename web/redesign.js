// Redesenho (dez/2026): marca no topo, troca rápida de tema, Fila recolhível e grupos no menu.
(() => {
const $ = s => document.querySelector(s);
const header = $('header'), main = $('main'), nav = $('#nav'), fila = $('.fila');
const ICO = {
  tema: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/></svg>',
  fila: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
};

// ---------------------------------------------------------------- marca e programas: no menu lateral
// o título pode ser renomeado no modo de edição
// o nome padrão aparece como logotipo (símbolo + nome em SVG, nas cores do tema); um nome próprio aparece como texto
// logotipo: duas máscaras PNG do mesmo tamanho (letras e diafragma), pintadas por CSS com --ink e --seat
const LOGO_K = [['lat', 'Kinoglaz', '2145 / 572'], ['cir', 'Киноглаз', '2142 / 663']].map(([v, nome, ar]) =>
  `<span class="logo-k k-${v}" role="img" aria-label="${nome}" style="aspect-ratio:${ar}"><i class="lk-letras" style="--m:url('/web/logo/${v}-letras.png')"></i><i class="lk-diaf" style="--m:url('/web/logo/${v}-diafragma.png')"></i></span>`).join('');
const h1 = header.querySelector('h1');
h1.querySelectorAll('.logo').forEach(n => n.remove());
h1.classList.add('marca');
const marca = document.createElement('div');
marca.className = 'nav-marca'; marca.insertAdjacentHTML('beforeend', LOGO_K); marca.appendChild(h1);
const nomePadrao = t => /^(kinoglaz|central de\s*cinema)$/i.test(t.trim().replace(/\u00a0/g, ' '));
const olharNome = () => marca.classList.toggle('padrao', nomePadrao(h1.textContent));
olharNome();
new MutationObserver(olharNome).observe(h1, {childList: true, characterData: true, subtree: true});
const programas = document.createElement('div');
programas.className = 'nav-apps'; programas.innerHTML = `<span>${window.t('nav.abrir_apps')}</span>`; programas.appendChild($('#apps'));
nav.before(Object.assign(document.createElement('div'), {className: 'lado'}));
const lado = $('.lado');
lado.append(marca, nav, programas);

// ---------------------------------------------------------------- botões do topo
const bTema = document.createElement('button');
bTema.className = 'topo-bt'; bTema.id = 'bTema'; bTema.title = window.t('topo.tema_t');
bTema.innerHTML = `<span class="bola"></span><span class="rot">${window.t('topo.tema')}</span>`;
const bFila = document.createElement('button');
bFila.className = 'topo-bt'; bFila.id = 'bFila'; bFila.title = window.t('topo.fila_t');
bFila.innerHTML = `${ICO.fila}<span>${window.t('topo.fila')}</span><span class="ponto"></span><span class="n"></span>`;
const tut = $('#tutorial');
header.insertBefore(bTema, tut); header.insertBefore(bFila, tut);

// ---------------------------------------------------------------- tema
const nomeTema = () => { const T = window.CCTema; const v = document.documentElement.dataset.tema || '';
  const t = T && T.lista.find(x => x[0] === v); return t ? t[1] : window.t('tema.cinema'); };
// a bolinha do botão usa as mesmas faixas da amostra do tema (1, 2 ou 3 cores, com as proporções de cada uma)
function bolaTema(){
  const v = document.documentElement.dataset.tema || 'cinema';
  const a = document.createElement('span'); a.className = 'amostra'; a.dataset.amostra = v; a.innerHTML = '<i></i><i></i><i></i>';
  a.style.cssText = 'position:fixed;left:-999px;top:0;width:120px'; document.body.appendChild(a);
  const fx = [...a.children].map(i => { const c = getComputedStyle(i); return c.display === 'none' ? null : [c.backgroundColor, i.getBoundingClientRect().width]; }).filter(Boolean);
  a.remove();
  const tot = fx.reduce((s, x) => s + x[1], 0) || 1; let ac = 0;
  const partes = fx.map(([cor, w]) => { const ini = ac; ac += w / tot * 100; return `${cor} ${ini.toFixed(1)}% ${ac.toFixed(1)}%`; });
  if (partes.length) bTema.querySelector('.bola').style.background = `linear-gradient(90deg,${partes.join(',')})`;
}
const rotuloTema = () => { bTema.querySelector('.rot').textContent = nomeTema(); bolaTema(); };
let previaT = 0;
function previa(v){
  clearTimeout(previaT);
  const raiz = document.documentElement, escolhido = window.CCTema ? window.CCTema.atual() : '';
  const pinta = t => { if (t) raiz.dataset.tema = t; else delete raiz.dataset.tema; };
  if (v === null || v === 'swan') return pinta(escolhido);
  previaT = setTimeout(() => { if ($('#temaPop')) pinta(v); }, 60);  // passar o mouse de raspão não pisca o app
}
function fecharTemas(){ const p = $('#temaPop'); if (p){ p.remove(); previa(null); } bTema.classList.remove('on'); }
function abrirTemas(){
  const T = window.CCTema; if (!T) return;
  const atual = document.documentElement.dataset.tema || '';
  const p = document.createElement('div'); p.id = 'temaPop';
  p.className = 'kg-pop';
  p.innerHTML = `<div class="tp-tit">${window.t('topo.tema')}</div>${T.lista.map(([v, n]) =>
    `<button data-tp="${v}" class="${v === atual ? 'on' : ''}">${window.CCMiniTema(v)}<span>${n}</span></button>`).join('')}`;
  document.body.appendChild(p);
  // prévia: passar o mouse num tema pinta o app inteiro com ele; tirar o mouse volta ao escolhido.
  // O The Swan fica de fora (só abre com os números).
  p.addEventListener('mouseover', e => { const b = e.target.closest('[data-tp]'); if (b) previa(b.dataset.tp); });
  p.addEventListener('mouseleave', () => previa(null));
  const r = bTema.getBoundingClientRect();
  p.style.top = (r.bottom + 8) + 'px';
  p.style.left = Math.max(12, Math.min(r.left, innerWidth - p.offsetWidth - 12)) + 'px';
  bTema.classList.add('on');
}
bTema.addEventListener('click', e => { e.stopPropagation(); $('#temaPop') ? fecharTemas() : abrirTemas(); });
document.addEventListener('click', e => {
  const op = e.target.closest('[data-tp]');
  if (op){ window.CCTema.trocar(op.dataset.tp); fecharTemas(); return; }
  if ($('#temaPop') && !e.target.closest('#temaPop')) fecharTemas();
});
document.addEventListener('cc-tema', rotuloTema);
new MutationObserver(rotuloTema).observe(document.documentElement, {attributes: true, attributeFilter: ['data-tema']});
rotuloTema();

// ---------------------------------------------------------------- Fila: gaveta nas telas largas
// os botões do topo saem da frente quando a pessoa desce a página e voltam quando ela sobe
let ultimo = 0;
main.addEventListener('scroll', e => {
  if (e.target !== main && !e.target.matches('.largura')) return;
  const y = e.target.scrollTop;
  if (Math.abs(y - ultimo) < 6) return;
  document.body.classList.toggle('topo-fora', y > 60 && (y > ultimo || window.CC.vista !== 'biblioteca')); ultimo = y;
}, true);
new MutationObserver(() => { if (document.body.dataset.vista === window.CC.vista) return; document.body.classList.remove('topo-fora'); document.body.dataset.vista = window.CC.vista; ultimo = 0; main.scrollTop = 0; $('#largo').scrollTop = 0; }).observe(nav, {attributes: true, subtree: true, attributeFilter: ['class']});
document.body.dataset.vista = window.CC.vista;
const x = document.createElement('button');
x.className = 'ghost fila-x'; x.title = window.t('topo.fechar_fila'); x.textContent = '×';
fila.querySelector('.top').appendChild(x);
const largo = () => main.classList.contains('largo');
let abrindoT = 0;
function abrirFila(on){
  if (on && !document.body.classList.contains('fila-aberta')){  // só na abertura as tarefas entram deslizando (a Fila se redesenha a cada 3 s)
    document.body.classList.add('fila-abrindo'); clearTimeout(abrindoT); abrindoT = setTimeout(() => document.body.classList.remove('fila-abrindo'), 700); }
  document.body.classList.toggle('fila-aberta', on); bFila.classList.toggle('on', on && largo()); }
bFila.addEventListener('click', e => {
  e.stopPropagation();
  if (largo()) return abrirFila(!document.body.classList.contains('fila-aberta'));
  fila.classList.remove('destaque'); void fila.offsetWidth; fila.classList.add('destaque');
});
x.addEventListener('click', () => abrirFila(false));
document.addEventListener('click', e => {
  if (!document.body.classList.contains('fila-aberta') || !largo()) return;
  if (e.target.closest('.fila, #bFila, .fundo, #temaPop, #tutBalao, #tutFundo') || !e.target.isConnected) return;
  abrirFila(false);
});
// pop-ups: um aberto por vez. Clicar fora fecha, mesmo quando o clique é num botão que abre outro pop-up
// (esses botões param o clique; por isso aqui se olha o pointerdown, na captura, antes de qualquer um deles)
const POPS = [
  {aberto: () => $('#temaPop'), dentro: '#temaPop, #bTema', fechar: fecharTemas},
  {aberto: () => largo() && document.body.classList.contains('fila-aberta'), dentro: '.fila, #bFila, .fundo, #tutBalao, #tutFundo, .kg-lista, #caixaApp',
    fechar: () => abrirFila(false)},
  {aberto: () => $('#ingMenu'), dentro: '#ingMenu, #ingCanto', fechar: () => window.Ingrid && window.Ingrid.fecharMenu && window.Ingrid.fecharMenu()},
];
document.addEventListener('pointerdown', e => { if (e.button === 0) POPS.forEach(p => { if (p.aberto() && !e.target.closest(p.dentro)) p.fechar(); }); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#temaPop')) fecharTemas(); });
// ao trocar de tela, o botão reflete o modo (gaveta ou coluna)
new MutationObserver(() => bFila.classList.toggle('on', largo() && document.body.classList.contains('fila-aberta')))
  .observe(main, {attributes: true, attributeFilter: ['class']});

// contador de tarefas ativas no botão
let antes = 0;
function contar(){
  const jobs = $('#jobs');
  let n = jobs.querySelectorAll('.job.fila, .job.rodando, .job.cancelando').length;
  const m = jobs.querySelector('[data-mais]'); if (m) n += +m.dataset.mais;
  bFila.querySelector('.n').textContent = n ? n : '';
  bFila.classList.toggle('rodando', !!jobs.querySelector('.job.rodando'));
  if (n > antes && largo() && !document.body.classList.contains('fila-aberta')){
    bFila.classList.remove('chegou'); void bFila.offsetWidth; bFila.classList.add('chegou'); }
  antes = n;
}
new MutationObserver(contar).observe($('#jobs'), {childList: true, subtree: true});
contar();

// ---------------------------------------------------------------- menu: Acervo e Oficina
const ACERVO = window.t('nav.g_acervo'), OFICINA = window.t('nav.g_oficina');
const GRUPO = {biblioteca: ACERVO, entrada: ACERVO, organizar: ACERVO, plex: ACERVO,
  legendar: OFICINA, traduzir: OFICINA, sincronizar: OFICINA, baixar: OFICINA, ferramentas: OFICINA};
const obsNav = new MutationObserver(() => rotular());
function rotular(){
  obsNav.disconnect();
  nav.querySelectorAll('.nav-grupo').forEach(n => n.remove());
  const bts = [...nav.querySelectorAll('button[data-v]')].filter(b => GRUPO[b.dataset.v] && !b.classList.contains('oculto'));
  const seq = bts.map(b => GRUPO[b.dataset.v]);
  const trechos = seq.filter((g, i) => g !== seq[i - 1]);
  // só rotula se cada grupo estiver junto (quem reordenou o menu misturando os grupos fica sem rótulos)
  if (new Set(trechos).size === trechos.length)
    bts.forEach((b, i) => { if (seq[i] !== seq[i - 1]) b.insertAdjacentHTML('beforebegin', `<div class="nav-grupo">${seq[i]}</div>`); });
  obsNav.observe(nav, {childList: true});
}
rotular();
})();
