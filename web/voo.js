// Abrir a ficha de um filme: o pôster "voa" do lugar onde foi clicado (grade, carrossel, Letterboxd) e cresce até o
// lugar dele na ficha; o resto da ficha aparece em volta. Ao fechar, ele volta para o lugar, se ainda estiver na tela.
// Sem pôster de origem (atalho de teclado, ficha aberta por um botão), a ficha só aparece crescendo um pouco.
(() => {
const CURVA = 'cubic-bezier(.32,.72,0,1)';
const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let origem = null;  // {img, t}

// o pôster de onde a ficha vai sair: o último cartão tocado (ou escolhido pelo teclado)
const guardar = alvo => {
  const c = alvo && alvo.closest && alvo.closest('.card, .pc, .lbcard, .cp-cap');
  const img = c && c.querySelector('img');
  origem = img ? {img, t: Date.now()} : null;
};
document.addEventListener('pointerdown', e => guardar(e.target), true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') guardar(e.target); }, true);

function voar(de, para, ida){
  const r0 = de.getBoundingClientRect(), r1 = para.getBoundingClientRect();
  if (!r0.width || !r1.width) return null;
  const [a, b] = ida ? [r0, r1] : [r1, r0];
  const v = de.cloneNode();
  v.removeAttribute('loading');
  Object.assign(v.style, {position: 'fixed', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px',
    margin: 0, objectFit: 'cover', borderRadius: '10px', zIndex: 300, pointerEvents: 'none', transformOrigin: '0 0',
    boxShadow: '0 24px 60px rgba(0,0,0,.55)', filter: 'none'});
  document.body.appendChild(v);
  const de0 = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  if (!ida) v.style.boxShadow = 'none';  // na volta, sem sombra: pintar sombra numa imagem encolhendo pesa e trava
  v.style.willChange = 'transform';
  return v.animate([{transform: de0}, {transform: 'none'}], {duration: ida ? 520 : 300, easing: CURVA});
}

function abrir(fundo){
  const ficha = fundo && fundo.querySelector('.ficha'); if (!ficha) return;
  const o = origem; origem = null;
  if (calma()) return;
  fundo.animate([{opacity: 0}, {opacity: 1}], {duration: 260, easing: 'ease-out'});
  const alvo = ficha.querySelector('.pst img');
  if (!o || Date.now() - o.t > 2000 || !o.img.isConnected || !alvo){
    ficha.animate([{opacity: 0, transform: 'translateY(14px) scale(.97)'}, {opacity: 1, transform: 'none'}], {duration: 380, easing: CURVA});
    return;
  }
  fundo._origem = o.img;
  const voo = (alvo.complete ? Promise.resolve() : new Promise(r => { alvo.onload = r; setTimeout(r, 250); })).then(() => {
    const a = voar(o.img, alvo, true); if (!a) return;
    alvo.style.visibility = 'hidden'; o.img.style.visibility = 'hidden';
    a.onfinish = a.oncancel = () => { a.effect.target.remove(); alvo.style.visibility = ''; o.img.style.visibility = ''; };
  });
  ficha.animate([{opacity: 0, transform: 'scale(.985)'}, {opacity: 1, transform: 'none'}], {duration: 360, delay: 90, easing: CURVA, fill: 'backwards'});
  return voo;
}

// fecha com a volta do pôster; `tirar` remove a ficha de verdade no fim
function fechar(fundo, tirar){
  if (!fundo || !fundo.isConnected) return tirar();
  if (fundo._fechando) return;
  if (calma()) return tirar();
  fundo._fechando = true;
  const ficha = fundo.querySelector('.ficha'), img = ficha && ficha.querySelector('.pst img'), volta = fundo._origem;
  let a = null;
  if (img && volta && volta.isConnected){
    const r = volta.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight){ a = voar(img, volta, false); if (a){ volta.style.visibility = 'hidden'; img.style.visibility = 'hidden'; } }
  }
  // fechar com curva que começa rápida e assenta (a antiga, ease-in, começava parada e parecia travar);
  // o desfoque do fundo sai de uma vez, porque animar a opacidade de um backdrop-filter pesa no Windows
  fundo.style.backdropFilter = 'none'; fundo.style.webkitBackdropFilter = 'none';
  if (ficha){ ficha.style.willChange = 'transform, opacity';
    ficha.animate([{opacity: 1}, {opacity: 0, transform: 'translateY(10px) scale(.97)'}], {duration: 180, easing: CURVA, fill: 'forwards'}); }
  const f = fundo.animate([{opacity: 1}, {opacity: 0}], {duration: a ? 300 : 200, easing: CURVA, fill: 'forwards'});
  const fim = () => { if (a){ a.effect.target.remove(); volta.style.visibility = ''; } fundo._fechando = false; tirar(); };
  f.onfinish = fim; f.oncancel = fim;
}
window.CCVoo = {abrir, fechar};
})();
