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
const LOGO_K = '<svg class="logo-k" viewBox="0 14 304 74" role="img" aria-label="Kinoglaz"><g><path d="M4 50 C22 19 78 19 96 50 C78 81 22 81 4 50 Z" fill="var(--seat)"/><circle cx="50" cy="50" r="27" fill="var(--bg)"/><path d="M70.35 38.25 A23.5 23.5 0 1 1 50.00 26.50" fill="none" stroke="var(--lamp)" stroke-width="4.2" stroke-linecap="butt"/><circle cx="50" cy="50" r="15.5" fill="none" stroke="var(--seat)" stroke-width="2.2"/><polygon points="58.21,52.20 52.20,58.21 43.99,56.01 41.79,47.80 47.80,41.79 56.01,43.99" fill="var(--lamp)"/><circle cx="64.5" cy="35.5" r="3" fill="var(--ink)"/></g><path transform="translate(110,26)" d="M3.59 48.0Q2.85 48.0 2.85 47.12V0.87Q2.85 0.0 3.59 0.0H11.21Q11.94 0.0 11.94 0.87V11.13Q11.94 12.60 11.87 14.61Q11.79 16.63 11.72 18.57Q11.65 20.51 11.57 22.05H11.65Q12.38 19.78 13.22 17.03Q14.07 14.29 15.46 11.21L20.51 0.43Q20.66 0.0 21.32 0.0H29.82Q30.77 0.0 30.26 1.09L21.32 20.00L31.65 46.90Q32.09 48.0 31.07 48.0H22.13Q21.39 48.0 21.25 47.48L14.94 28.06L11.94 33.63V47.12Q11.94 48.0 11.21 48.0Z M34.95 48.0Q34.22 48.0 34.22 47.12V12.60Q34.22 11.79 34.95 11.79H42.28Q43.01 11.79 43.01 12.60V47.12Q43.01 48.0 42.28 48.0ZM38.61 6.96Q36.27 6.96 34.88 5.75Q33.49 4.54 33.49 2.34V1.17Q33.49 -1.09 34.88 -2.27Q36.27 -3.44 38.61 -3.44Q41.18 -3.44 42.50 -2.27Q43.82 -1.09 43.82 1.17V2.34Q43.82 4.54 42.50 5.75Q41.18 6.96 38.61 6.96Z M63.09 48.0Q62.36 48.0 62.36 47.12V22.13Q62.36 20.51 61.85 19.78Q61.33 19.05 60.31 19.05Q59.35 19.05 58.36 19.71Q57.38 20.37 56.42 21.61L55.03 17.29Q56.94 14.72 59.32 13.04Q61.70 11.35 64.63 11.35Q67.93 11.35 69.54 13.63Q71.15 15.90 71.15 20.81V47.12Q71.15 48.0 70.35 48.0ZM48.73 48.0Q47.92 48.0 47.92 47.12V21.10Q47.92 18.46 47.89 16.34Q47.85 14.21 47.70 12.75Q47.63 11.79 48.36 11.79H54.52Q55.25 11.79 55.40 12.60Q55.54 13.77 55.69 15.64Q55.84 17.51 55.84 18.83L56.72 20.66V47.12Q56.72 48.0 55.98 48.0Z M87.42 48.43Q81.70 48.43 78.66 45.25Q75.62 42.06 75.62 35.90V23.81Q75.62 17.73 78.66 14.54Q81.70 11.35 87.42 11.35Q93.14 11.35 96.14 14.54Q99.15 17.73 99.15 23.81V35.90Q99.15 42.06 96.14 45.25Q93.14 48.43 87.42 48.43ZM87.42 40.67Q88.96 40.67 89.69 39.57Q90.43 38.47 90.43 35.83V23.96Q90.43 21.32 89.69 20.18Q88.96 19.05 87.42 19.05Q85.81 19.05 85.11 20.18Q84.42 21.32 84.42 23.96V35.83Q84.42 38.47 85.11 39.57Q85.81 40.67 87.42 40.67Z M114.17 61.99Q107.72 61.99 104.75 59.94Q101.78 57.89 101.78 53.64Q101.78 50.63 103.14 48.54Q104.50 46.46 107.28 45.06L113.22 46.90Q111.97 47.70 111.24 48.87Q110.50 50.05 110.50 51.51Q110.50 53.27 111.49 54.11Q112.48 54.96 114.68 54.96Q117.32 55.03 118.35 54.15Q119.37 53.27 119.37 51.29Q119.37 49.46 118.60 48.65Q117.83 47.85 115.93 47.63L109.85 47.12Q106.77 46.75 105.12 44.95Q103.47 43.16 103.47 40.30Q103.47 38.54 104.17 37.19Q104.86 35.83 106.03 34.84Q107.21 33.85 108.60 33.19L113.36 35.61Q112.19 35.98 111.57 36.60Q110.94 37.22 110.94 38.10Q110.94 38.91 111.42 39.38Q111.90 39.86 113.36 40.01L119.23 40.67Q123.70 41.18 125.67 43.67Q127.65 46.16 127.65 51.37Q127.65 56.79 124.54 59.39Q121.42 61.99 114.17 61.99ZM114.83 36.49Q109.04 36.49 106.58 33.45Q104.13 30.41 104.13 23.74Q104.13 17.29 106.58 14.32Q109.04 11.35 114.83 11.35Q120.62 11.35 123.07 14.32Q125.53 17.29 125.53 23.74Q125.53 30.41 123.07 33.45Q120.62 36.49 114.83 36.49ZM114.83 29.60Q116.44 29.60 116.88 28.43Q117.32 27.26 117.32 23.96Q117.32 20.51 116.88 19.38Q116.44 18.24 114.83 18.24Q113.36 18.24 112.85 19.41Q112.34 20.59 112.34 23.96Q112.34 27.26 112.85 28.43Q113.36 29.60 114.83 29.60ZM122.45 14.87 116.66 12.53Q116.73 9.74 116.84 7.36Q116.95 4.98 117.17 3.22Q117.32 2.41 117.91 2.41H123.26Q124.06 2.41 123.84 3.37Q123.33 6.37 122.93 9.08Q122.52 11.79 122.45 14.87Z M131.46 48.0Q130.73 48.0 130.73 47.12V-1.17Q130.73 -2.05 131.46 -2.05H138.79Q139.52 -2.05 139.52 -1.17V47.12Q139.52 48.0 138.79 48.0Z M159.46 48.0Q158.72 48.0 158.58 47.26Q158.43 46.02 158.29 44.18Q158.14 42.35 158.14 40.96L157.26 39.86V21.76Q157.26 19.71 156.78 18.98Q156.31 18.24 154.99 18.24Q153.60 18.24 153.05 19.2Q152.50 20.15 152.72 22.27Q152.79 23.15 151.91 23.15H145.61Q144.80 23.15 144.73 22.13Q144.36 16.92 147.04 14.14Q149.71 11.35 155.28 11.35Q160.92 11.35 163.49 13.81Q166.05 16.26 166.05 21.91V38.69Q166.05 41.91 166.09 43.85Q166.13 45.80 166.27 47.04Q166.42 48.0 165.69 48.0ZM150.22 48.43Q147.07 48.43 145.31 45.87Q143.56 43.30 143.56 38.69Q143.56 33.56 145.86 30.70Q148.17 27.84 153.60 27.11L157.92 26.52L157.85 31.65L155.50 32.02Q153.67 32.24 152.79 33.59Q151.91 34.95 151.91 37.44Q151.91 39.42 152.42 40.48Q152.94 41.55 154.03 41.55Q154.99 41.55 156.05 40.67Q157.11 39.79 158.43 37.74L159.16 42.72Q156.67 45.87 154.73 47.15Q152.79 48.43 150.22 48.43Z M170.30 48.0Q169.64 48.0 169.64 47.34V47.04Q169.64 46.31 169.94 45.80L178.29 25.86Q178.95 24.25 179.65 22.71Q180.34 21.17 181.08 19.56V19.41Q179.76 19.49 178.88 19.49Q178.00 19.49 177.12 19.49H171.70Q170.89 19.49 170.89 18.61V12.60Q170.89 11.79 171.70 11.79H191.70Q192.43 11.79 192.43 12.38V12.67Q192.43 13.41 192.0 14.43L183.79 33.85Q183.13 35.39 182.43 36.97Q181.74 38.54 180.93 40.23V40.37Q182.25 40.23 183.05 40.23Q183.86 40.23 184.89 40.23H190.68Q191.41 40.23 191.41 41.11V47.12Q191.41 48.0 190.68 48.0Z" fill="var(--ink)"/><text class="logo-cir" x="110" y="74" textLength="192" lengthAdjust="spacingAndGlyphs">КИНОГЛАЗ</text></svg>';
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
