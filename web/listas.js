// Listas suspensas com o visual do app: o <select> continua sendo o de verdade (valor, eventos, teclado),
// só a lista que abre é desenhada aqui, com as cores do tema. Os campos com sugestões (<input list>) também.
(() => {
let atual = null;  // {campo, caixa, itens, pos}

function fechar(){
  if (!atual) return;
  atual.caixa.remove();
  atual.campo.classList.remove('kg-aberta');
  atual = null;
}
function posicionar(campo, caixa){
  const r = campo.getBoundingClientRect();
  const largura = Math.max(r.width, 200);
  caixa.style.minWidth = largura + 'px';
  caixa.style.maxWidth = Math.max(largura, Math.min(520, innerWidth - 24)) + 'px';
  const embaixo = innerHeight - r.bottom - 12, emcima = r.top - 12;
  const alto = Math.min(caixa.scrollHeight, 340);
  const paraCima = alto > embaixo && emcima > embaixo;
  caixa.style.maxHeight = Math.max(120, Math.min(340, paraCima ? emcima : embaixo)) + 'px';
  caixa.style.left = Math.min(Math.max(8, r.left), innerWidth - caixa.offsetWidth - 8) + 'px';
  caixa.style.top = (paraCima ? r.top - Math.min(alto, emcima) - 4 : r.bottom + 4) + 'px';
}
function marcar(i){
  if (!atual) return;
  const els = atual.caixa.querySelectorAll('.kg-item');
  els.forEach((e, n) => e.classList.toggle('foco', n === i));
  atual.pos = i;
  if (els[i]) els[i].scrollIntoView({block: 'nearest'});
}
function escolher(i){
  if (!atual) return;
  const it = atual.itens[i]; if (!it || it.desab) return;
  const c = atual.campo;
  if (c.tagName === 'SELECT'){
    if (c.value !== it.valor){ c.value = it.valor; c.dispatchEvent(new Event('input', {bubbles: true})); c.dispatchEvent(new Event('change', {bubbles: true})); }
  } else {
    c.value = it.valor;
    c.dispatchEvent(new Event('input', {bubbles: true})); c.dispatchEvent(new Event('change', {bubbles: true}));
  }
  fechar(); c.focus();
}
function montar(campo, itens, pos){
  fechar();
  if (!itens.length) return;
  const caixa = document.createElement('div');
  caixa.className = 'kg-lista'; caixa.setAttribute('role', 'listbox');
  caixa.innerHTML = itens.map((it, i) => it.grupo != null
    ? `<div class="kg-grupo">${esc(it.grupo)}</div>`
    : `<div class="kg-item ${it.sel ? 'sel' : ''} ${it.desab ? 'desab' : ''}" role="option" data-i="${i}">${esc(it.rot)}${it.extra ? `<small>${esc(it.extra)}</small>` : ''}</div>`).join('');
  document.body.appendChild(caixa);
  atual = {campo, caixa, itens, pos: -1};
  campo.classList.add('kg-aberta');
  posicionar(campo, caixa);
  caixa.addEventListener('mousedown', e => e.preventDefault());  // o campo não perde o foco
  caixa.addEventListener('click', e => { const x = e.target.closest('.kg-item'); if (x) escolher(+x.dataset.i); });
  caixa.addEventListener('mousemove', e => { const x = e.target.closest('.kg-item'); if (x && +x.dataset.i !== atual.pos) marcar(+x.dataset.i); });
  marcar(pos);
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function itensDoSelect(sel){
  const itens = [];
  for (const n of sel.children){
    if (n.tagName === 'OPTGROUP'){
      itens.push({grupo: n.label});
      for (const o of n.children) itens.push({valor: o.value, rot: o.textContent, sel: o.selected, desab: o.disabled});
    } else if (n.tagName === 'OPTION' && !n.hidden) itens.push({valor: n.value, rot: n.textContent, sel: n.selected, desab: n.disabled});
  }
  return itens;
}
function abrirSelect(sel){
  const itens = itensDoSelect(sel);
  montar(sel, itens, Math.max(0, itens.findIndex(x => x.sel)));
}
function itensDaSugestao(inp){
  const dl = document.getElementById(inp.dataset.kgLista); if (!dl) return [];
  const q = inp.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const todos = [...dl.options].map(o => ({valor: o.value, rot: o.label && o.label !== o.value ? o.label : o.value, extra: o.label && o.label !== o.value ? o.value : ''}));
  const sa = x => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const f = q ? todos.filter(o => sa(o.rot + ' ' + o.valor).includes(q)) : todos;
  return f.slice(0, 200);
}
function abrirSugestao(inp){
  const itens = itensDaSugestao(inp);
  if (itens.length === 1 && itens[0].valor === inp.value) return fechar();
  montar(inp, itens, -1);
}
const lista = el => el && el.tagName === 'SELECT' && !el.multiple && !(el.size > 1) && !el.disabled && !el.closest('[data-nativa]');
const sugestao = el => el && el.tagName === 'INPUT' && (el.getAttribute('list') || el.dataset.kgLista);
function preparar(inp){  // tira o list nativo (a lista cinza do sistema) e guarda o id
  if (inp.getAttribute('list')){ inp.dataset.kgLista = inp.getAttribute('list'); inp.removeAttribute('list'); inp.setAttribute('autocomplete', 'off'); }
}

document.addEventListener('mousedown', e => {
  const s = e.target.closest('select');
  if (lista(s) && e.button === 0){
    e.preventDefault(); s.focus();
    if (atual && atual.campo === s) fechar(); else abrirSelect(s);
    return;
  }
  if (atual && !atual.caixa.contains(e.target) && e.target !== atual.campo) fechar();
}, true);
document.addEventListener('focusin', e => { if (sugestao(e.target)){ preparar(e.target); } });
document.addEventListener('click', e => { if (sugestao(e.target)){ preparar(e.target); abrirSugestao(e.target); } });
document.addEventListener('input', e => { if (sugestao(e.target) && e.isTrusted){ preparar(e.target); abrirSugestao(e.target); } });
document.addEventListener('focusout', e => { if (atual && e.target === atual.campo) setTimeout(() => { if (atual && document.activeElement !== atual.campo) fechar(); }, 120); });
document.addEventListener('keydown', e => {
  const c = e.target;
  if (lista(c) && !atual && (e.key === ' ' || e.key === 'Enter' || (e.altKey && e.key === 'ArrowDown') || e.key === 'F4')){ e.preventDefault(); abrirSelect(c); return; }
  if (sugestao(c) && !atual && e.key === 'ArrowDown'){ preparar(c); abrirSugestao(c); e.preventDefault(); return; }
  if (!atual || c !== atual.campo) return;
  const n = atual.itens.length;
  const andar = d => { let i = atual.pos; for (let k = 0; k < n; k++){ i = (i + d + n) % n; if (atual.itens[i].grupo == null && !atual.itens[i].desab) return marcar(i); } };
  if (e.key === 'ArrowDown'){ e.preventDefault(); andar(1); }
  else if (e.key === 'ArrowUp'){ e.preventDefault(); andar(-1); }
  else if (e.key === 'Enter' || (e.key === ' ' && c.tagName === 'SELECT')){ if (atual.pos >= 0){ e.preventDefault(); escolher(atual.pos); } else if (c.tagName === 'SELECT'){ e.preventDefault(); fechar(); } }
  else if (e.key === 'Escape' || e.key === 'Tab'){ if (e.key === 'Escape') e.preventDefault(); fechar(); }
  else if (c.tagName === 'SELECT' && e.key.length === 1 && !e.ctrlKey && !e.metaKey){  // digitar uma letra pula para o primeiro item com ela
    e.preventDefault();
    const sa = x => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    atual.busca = (Date.now() - (atual.quando || 0) < 800 ? atual.busca || '' : '') + sa(e.key); atual.quando = Date.now();
    const i = atual.itens.findIndex(x => x.grupo == null && sa(x.rot).startsWith(atual.busca));
    if (i >= 0) marcar(i);
  }
}, true);
addEventListener('resize', fechar);
document.addEventListener('scroll', e => { if (atual && !atual.caixa.contains(e.target)) fechar(); }, true);
})();
