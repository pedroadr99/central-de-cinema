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

function voar(de, para, ida, fixo){
  const a = de.getBoundingClientRect(), b = fixo || para.getBoundingClientRect();
  if (!a.width || !b.width) return null;
  // na ida o clone fica no destino e sai do tamanho do cartão; na volta fica onde está o pôster grande e encolhe
  // até o cartão (antes a volta usava a mesma conta da ida e o pôster saía do cartão de novo, como se abrisse)
  const base = ida ? b : a;
  const v = de.cloneNode();
  v.removeAttribute('loading');
  Object.assign(v.style, {position: 'fixed', left: base.left + 'px', top: base.top + 'px', width: base.width + 'px', height: base.height + 'px',
    margin: 0, objectFit: 'cover', borderRadius: '10px', zIndex: 300, pointerEvents: 'none', transformOrigin: '0 0',
    boxShadow: ida ? '0 24px 60px rgba(0,0,0,.55)' : 'none', filter: 'none'});  // na volta, sem sombra: pesa e trava
  document.body.appendChild(v);
  const longe = (r, s) => `translate(${r.left - s.left}px, ${r.top - s.top}px) scale(${r.width / s.width}, ${r.height / s.height})`;
  v.style.willChange = 'transform';
  const quadros = ida ? [{transform: longe(a, b)}, {transform: 'none'}] : [{transform: 'none'}, {transform: longe(b, a)}];
  return v.animate(quadros, {duration: ida ? 520 : 320, easing: CURVA, fill: ida ? 'none' : 'forwards'});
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
  // o lugar final do pôster é medido agora, antes de a ficha começar a crescer: medido durante o crescimento
  // (scale .985) ele saía uns pixels deslocado, e o pôster pulava para o lugar certo no fim do voo
  const destino = alvo.getBoundingClientRect();
  const voo = (alvo.complete ? Promise.resolve() : new Promise(r => { alvo.onload = r; setTimeout(r, 250); })).then(() => {
    const a = voar(o.img, alvo, true, destino); if (!a) return;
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
  const f = fundo.animate([{opacity: 1}, {opacity: 0}], {duration: a ? 320 : 200, easing: CURVA, fill: 'forwards'});
  const fim = () => { if (a){ a.effect.target.remove(); volta.style.visibility = ''; } fundo._fechando = false; tirar(); };
  f.onfinish = fim; f.oncancel = fim;
}
window.CCVoo = {abrir, fechar};
})();
