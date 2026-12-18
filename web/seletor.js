// Seletores no estilo do iPhone (segmented control): um trilho com os botões e uma pílula que desliza até o
// botão escolhido, com um leve efeito de mola ao chegar. Vale para todo `.seg[data-seg]` da tela.
// As telas são redesenhadas por innerHTML a cada clique; por isso a posição anterior de cada seletor fica
// guardada pelo nome (data-seg): o seletor novo nasce com a pílula onde ela estava e desliza dali.
(() => {
const ultima = new Map();   // data-seg -> {x, w}
const MOLA = 'transform .42s cubic-bezier(.34,1.45,.5,1), width .42s cubic-bezier(.34,1.45,.5,1), opacity .2s';
const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function medir(seg){
  const on = seg.querySelector(':scope > button.on');
  if (!on) return null;
  return {x: on.offsetLeft, w: on.offsetWidth, h: on.offsetHeight, y: on.offsetTop};
}

function posicionar(seg, animar){
  let ind = seg.querySelector(':scope > .seg-ind');
  if (!ind){ ind = document.createElement('span'); ind.className = 'seg-ind'; ind.setAttribute('aria-hidden', 'true'); seg.prepend(ind); }
  const alvo = medir(seg);
  if (!alvo || !alvo.w){ ind.style.opacity = '0'; return; }
  const nome = seg.dataset.seg;
  const antes = ultima.get(nome);
  const por = (p, trans) => {
    ind.style.transition = trans;
    ind.style.width = p.w + 'px'; ind.style.height = alvo.h + 'px';
    ind.style.transform = `translate(${p.x}px, ${alvo.y}px)`; ind.style.opacity = '1';
  };
  if (animar && antes && !calma() && (antes.x !== alvo.x || antes.w !== alvo.w)){
    por(antes, 'none');
    void ind.offsetWidth;
    por(alvo, MOLA);
  } else por(alvo, ind.dataset.pronto ? MOLA : 'none');
  ind.dataset.pronto = '1';
  ultima.set(nome, {x: alvo.x, w: alvo.w});
}

function ligar(raiz){
  (raiz || document).querySelectorAll('.seg[data-seg]').forEach(seg => {
    // posição de um seletor que acabou de nascer (tela redesenhada): anima a partir da anterior
    const novo = !seg.dataset.segLigado;
    seg.dataset.segLigado = '1';
    posicionar(seg, novo);
    if (novo) new MutationObserver(() => posicionar(seg, false)).observe(seg, {subtree: true, attributes: true, attributeFilter: ['class']});
  });
}

let pend = 0;
new MutationObserver(() => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; ligar(); }); })
  .observe(document.body, {childList: true, subtree: true});
addEventListener('resize', () => document.querySelectorAll('.seg[data-seg]').forEach(s => posicionar(s, false)));
document.fonts && document.fonts.ready.then(() => ligar());
window.CCSeg = {ligar, posicionar};
ligar();
})();
