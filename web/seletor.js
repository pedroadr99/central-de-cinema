// Seletores no estilo do iPhone (segmented control): um trilho com os botões e uma pílula que desliza até o
// botão escolhido, com um leve efeito de mola ao chegar. Vale para todo `.seg[data-seg]` da tela.
// As telas são redesenhadas por innerHTML a cada clique; por isso a posição anterior de cada seletor fica
// guardada pelo nome (data-seg): o seletor novo nasce com a pílula onde ela estava e desliza dali.
(() => {
const ultima = new Map();   // data-seg -> {x, w, de: {x, w}, t0}: onde a pílula está e, se estiver andando, de onde saiu e quando
const DUR = 460, MOLA = 'cubic-bezier(.34,1.45,.5,1)';
const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function medir(seg){
  const on = seg.querySelector(':scope > button.on');
  if (!on) return null;
  return {x: on.offsetLeft, w: on.offsetWidth, h: on.offsetHeight, y: on.offsetTop};
}

// A pílula fica parada no lugar final (estilo) e a viagem é uma animação por cima (Web Animations).
// Se a tela for redesenhada no meio da viagem (o Letterboxd, por exemplo, desenha duas vezes), o seletor novo
// continua a mesma viagem do ponto onde ela estava, em vez de parar seco.
function posicionar(seg){
  let ind = seg.querySelector(':scope > .seg-ind');
  if (!ind){ ind = document.createElement('span'); ind.className = 'seg-ind'; ind.setAttribute('aria-hidden', 'true'); seg.prepend(ind); }
  const alvo = medir(seg);
  if (!alvo || !alvo.w){ ind.style.opacity = '0'; return; }
  const nome = seg.dataset.seg, agora = performance.now();
  const antes = ultima.get(nome);
  Object.assign(ind.style, {width: alvo.w + 'px', height: alvo.h + 'px', transform: `translate(${alvo.x}px, ${alvo.y}px)`, opacity: '1', transition: 'none'});
  let viagem = null;
  if (antes && (antes.x !== alvo.x || antes.w !== alvo.w)) viagem = {de: {x: antes.x, w: antes.w}, t0: agora};  // mudou de opção
  else if (antes && antes.de && agora - antes.t0 < DUR) viagem = {de: antes.de, t0: antes.t0};                   // redesenho no meio da viagem
  ultima.set(nome, {x: alvo.x, w: alvo.w, de: viagem && viagem.de, t0: viagem ? viagem.t0 : 0});
  if (!viagem || calma()) return;
  ind.getAnimations().forEach(a => a.cancel());
  // só transform (andar + esticar), que o navegador anima fora da linha principal: a pílula não engasga
  // enquanto a tela de baixo é montada (animar `width` dependia da linha principal e travava no Letterboxd)
  ind.style.transformOrigin = '0 0';
  ind.animate([{transform: `translate(${viagem.de.x}px, ${alvo.y}px) scaleX(${viagem.de.w / alvo.w})`},
               {transform: `translate(${alvo.x}px, ${alvo.y}px) scaleX(1)`}],
              {duration: DUR, easing: MOLA, delay: -(agora - viagem.t0)});
}

function ligar(raiz){
  (raiz || document).querySelectorAll('.seg[data-seg]').forEach(seg => {
    // posição de um seletor que acabou de nascer (tela redesenhada): anima a partir da anterior
    if (seg.dataset.segLigado) return;
    seg.dataset.segLigado = '1';
    posicionar(seg);
    new MutationObserver(() => posicionar(seg)).observe(seg, {subtree: true, attributes: true, attributeFilter: ['class']});
  });
}

let pend = 0;
new MutationObserver(() => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; ligar(); }); })
  .observe(document.body, {childList: true, subtree: true});
addEventListener('resize', () => document.querySelectorAll('.seg[data-seg]').forEach(s => { ultima.delete(s.dataset.seg); posicionar(s); }));
document.fonts && document.fonts.ready.then(() => document.querySelectorAll('.seg[data-seg]').forEach(s => posicionar(s)));
window.CCSeg = {ligar, posicionar};
ligar();
})();
