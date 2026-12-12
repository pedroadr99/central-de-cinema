// Redesenho (dez/2026): marca no topo, troca rápida de tema, Fila recolhível e grupos no menu.
(() => {
const $ = s => document.querySelector(s);
const header = $('header'), main = $('main'), nav = $('#nav'), fila = $('.fila');
const ICO = {
  tema: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/></svg>',
  fila: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
};

// ---------------------------------------------------------------- marca: rolo de filme projetando luz
// o título do h1 pode ser renomeado no modo de edição (que reescreve o texto dele), então o logo fica fora, ao lado
const h1 = header.querySelector('h1');
h1.querySelectorAll('.logo').forEach(n => n.remove());
h1.insertAdjacentHTML('beforebegin', `<span class="logo marca-logo" aria-hidden="true"><svg viewBox="0 0 40 40">
  <defs><linearGradient id="ccFeixe" x1="0" x2="1"><stop offset="0" stop-color="var(--lamp)" stop-opacity=".95"/><stop offset="1" stop-color="var(--lamp)" stop-opacity="0"/></linearGradient></defs>
  <path class="feixe" d="M20 20 L40 9 V31 Z"/>
  <circle class="rolo" cx="14" cy="20" r="12"/>
  <circle class="furo" cx="14" cy="13" r="3"/><circle class="furo" cx="20.6" cy="17.8" r="3"/><circle class="furo" cx="18.1" cy="25.6" r="3"/>
  <circle class="furo" cx="9.9" cy="25.6" r="3"/><circle class="furo" cx="7.4" cy="17.8" r="3"/><circle class="eixo" cx="14" cy="20" r="1.8"/></svg></span>`);
h1.classList.add('marca');

// ---------------------------------------------------------------- botões do topo
const bTema = document.createElement('button');
bTema.className = 'topo-bt'; bTema.id = 'bTema'; bTema.title = 'Trocar o tema';
bTema.innerHTML = `<span class="bola"></span><span class="rot">Tema</span>`;
const bFila = document.createElement('button');
bFila.className = 'topo-bt'; bFila.id = 'bFila'; bFila.title = 'Mostrar a fila de tarefas';
bFila.innerHTML = `${ICO.fila}<span>Fila</span><span class="ponto"></span><span class="n"></span>`;
const tut = $('#tutorial');
header.insertBefore(bTema, tut); header.insertBefore(bFila, tut);

// ---------------------------------------------------------------- tema
const nomeTema = () => { const T = window.CCTema; const v = document.documentElement.dataset.tema || '';
  const t = T && T.lista.find(x => x[0] === v); return t ? t[1].replace(/ \(.*\)/, '') : 'Cinema'; };
const rotuloTema = () => { bTema.querySelector('.rot').textContent = nomeTema(); };
function fecharTemas(){ const p = $('#temaPop'); if (p) p.remove(); bTema.classList.remove('on'); }
function abrirTemas(){
  const T = window.CCTema; if (!T) return;
  const atual = document.documentElement.dataset.tema || '';
  const p = document.createElement('div'); p.id = 'temaPop';
  p.innerHTML = `<div class="tp-tit">Tema</div>${T.lista.map(([v, n]) =>
    `<button data-tp="${v}" class="${v === atual ? 'on' : ''}"><span class="amostra" data-amostra="${v || 'cinema'}"><i></i><i></i><i></i></span><span>${n}</span></button>`).join('')}
    <div class="tp-pe">Cores e fonte sob medida em <a data-tp-cfg>Configurações</a>.</div>`;
  document.body.appendChild(p);
  const r = bTema.getBoundingClientRect();
  p.style.top = (r.bottom + 8) + 'px';
  p.style.left = Math.max(12, Math.min(r.left, innerWidth - p.offsetWidth - 12)) + 'px';
  bTema.classList.add('on');
}
bTema.addEventListener('click', e => { e.stopPropagation(); $('#temaPop') ? fecharTemas() : abrirTemas(); });
document.addEventListener('click', e => {
  const op = e.target.closest('[data-tp]');
  if (op){ window.CCTema.trocar(op.dataset.tp); fecharTemas(); return; }
  if (e.target.closest('[data-tp-cfg]')){ fecharTemas(); window.CC.mostrar('config'); return; }
  if ($('#temaPop') && !e.target.closest('#temaPop')) fecharTemas();
});
document.addEventListener('cc-tema', rotuloTema);
new MutationObserver(rotuloTema).observe(document.documentElement, {attributes: true, attributeFilter: ['data-tema']});
rotuloTema();

// ---------------------------------------------------------------- Fila: gaveta nas telas largas
const medirTopo = () => document.documentElement.style.setProperty('--topo', Math.round(header.getBoundingClientRect().bottom) + 'px');
addEventListener('resize', medirTopo); medirTopo(); setTimeout(medirTopo, 500);
const x = document.createElement('button');
x.className = 'ghost fila-x'; x.title = 'Fechar a fila'; x.textContent = '×';
fila.querySelector('.top').appendChild(x);
const largo = () => main.classList.contains('largo');
function abrirFila(on){ document.body.classList.toggle('fila-aberta', on); bFila.classList.toggle('on', on && largo()); }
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
// ao trocar de tela, o botão reflete o modo (gaveta ou coluna)
new MutationObserver(() => bFila.classList.toggle('on', largo() && document.body.classList.contains('fila-aberta')))
  .observe(main, {attributes: true, attributeFilter: ['class']});

// contador de tarefas ativas no botão
let antes = 0;
function contar(){
  const jobs = $('#jobs');
  let n = jobs.querySelectorAll('.job.fila, .job.rodando, .job.cancelando').length;
  const m = jobs.textContent.match(/E mais (\d+)/); if (m) n += +m[1];
  bFila.querySelector('.n').textContent = n ? n : '';
  bFila.classList.toggle('rodando', !!jobs.querySelector('.job.rodando'));
  if (n > antes && largo() && !document.body.classList.contains('fila-aberta')){
    bFila.classList.remove('chegou'); void bFila.offsetWidth; bFila.classList.add('chegou'); }
  antes = n;
}
new MutationObserver(contar).observe($('#jobs'), {childList: true, subtree: true});
contar();

// ---------------------------------------------------------------- menu: Acervo e Oficina
const GRUPO = {biblioteca: 'Acervo', entrada: 'Acervo', organizar: 'Acervo',
  legendar: 'Oficina', traduzir: 'Oficina', sincronizar: 'Oficina', baixar: 'Oficina', ferramentas: 'Oficina'};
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
