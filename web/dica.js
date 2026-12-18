// Dicas (tooltips) com o visual do tema, no lugar da caixinha preta do sistema. Vale para todo elemento com title:
// ao passar o mouse, o title vira data-dica (assim o sistema não mostra a dele) e a dica aparece depois de um instante.
(() => {
let dica = null, alvo = null, espera = 0;
function tirar(){
  clearTimeout(espera);
  if (alvo && alvo.dataset.dica != null && !alvo.hasAttribute('title')) alvo.setAttribute('title', alvo.dataset.dica);
  alvo = null;
  if (dica){ dica.classList.remove('on'); }
}
function mostrar(){
  if (!alvo || !alvo.isConnected) return;
  if (!dica){ dica = document.createElement('div'); dica.id = 'kgDica'; dica.setAttribute('role', 'tooltip'); document.body.appendChild(dica); }
  dica.textContent = alvo.dataset.dica;
  dica.classList.remove('baixo'); dica.style.left = '0px'; dica.style.top = '0px'; dica.classList.add('on');
  const r = alvo.getBoundingClientRect(), w = dica.offsetWidth, h = dica.offsetHeight;
  let top = r.top - h - 10, baixo = false;
  if (top < 8){ top = r.bottom + 10; baixo = true; }
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  dica.style.setProperty('--seta', Math.max(12, Math.min(w - 12, r.left + r.width / 2 - left)) + 'px');
  dica.classList.toggle('baixo', baixo);
  dica.style.left = left + 'px'; dica.style.top = top + 'px';
}
document.addEventListener('mouseover', e => {
  const n = e.target.closest && e.target.closest('[title], [data-dica]');
  if (n === alvo) return;
  tirar();
  if (!n || n.closest('#kgDica')) return;
  const t = n.getAttribute('title');
  if (t != null){ if (!t.trim()) return; n.dataset.dica = t; n.removeAttribute('title'); }
  if (!n.dataset.dica) return;
  alvo = n;
  espera = setTimeout(mostrar, dica && dica.classList.contains('on') ? 0 : 380);
});
document.addEventListener('mouseout', e => { if (alvo && !alvo.contains(e.relatedTarget)) tirar(); });
['mousedown', 'keydown', 'scroll', 'wheel'].forEach(ev => document.addEventListener(ev, tirar, true));
addEventListener('blur', tirar);
})();
