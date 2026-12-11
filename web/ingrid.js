// Ingrid, a lanterninha da Central: avatar no canto, balões no tutorial e na configuração inicial,
// aviso quando uma tarefa falha. Três níveis de presença, escolhidos em Configurações.
(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const EXPR = ['neutra', 'atenta', 'feliz', 'pensando', 'explicando', 'preocupada', 'comemorando'];
const MODOS = [
  ['completa', 'Completa', 'Fica no canto da tela, guia a configuração e os tutoriais e avisa quando algo dá errado.'],
  ['chamar', 'Só quando eu chamar', 'Sai do canto. Aparece no Tutorial, na configuração inicial e nos erros.'],
  ['classico', 'Clássico', 'Sem personagem: os mesmos textos, em janelas neutras.'],
];
let tem = false;  // as imagens existem nesta instalação?
const modo = () => tem ? (localStorage.getItem('ingrid') || 'completa') : 'classico';
const ativa = () => modo() !== 'classico';
const avatar = (e = 'feliz', cls = '') => `<img class="ing-av ${cls}" src="/web/ingrid/${EXPR.includes(e) ? e : 'feliz'}.webp" alt="Ingrid" draggable="false">`;

// ---------------------------------------------------------------- canto da tela
function canto(){
  let c = $('#ingCanto');
  if (modo() !== 'completa'){ if (c) c.remove(); fecharMenu(); return; }
  if (c) return;
  c = document.createElement('button');
  c.id = 'ingCanto'; c.title = 'Ingrid: em que posso ajudar?';
  c.innerHTML = avatar('neutra');
  c.onclick = e => { e.stopPropagation(); $('#ingMenu') ? fecharMenu() : abrirMenu(); };
  document.body.appendChild(c);
}
function abrirMenu(){
  const m = document.createElement('div');
  m.id = 'ingMenu';
  m.innerHTML = `<div class="ing-fala"><b>Ingrid</b>Em que posso ajudar?</div>
    <button data-im="tutorial">Rever o tutorial desta aba</button>
    <button data-im="assistente">Refazer a configuração inicial</button>
    <button data-im="ajustes">Ajustes da Ingrid</button>
    <button data-im="chamar">Sair do canto (só quando eu chamar)</button>`;
  m.onclick = e => {
    const b = e.target.closest('[data-im]'); if (!b) return;
    fecharMenu();
    const a = b.dataset.im;
    if (a === 'tutorial') $('#tutorial') && $('#tutorial').click();
    if (a === 'assistente') window.CCAssistente && window.CCAssistente();
    if (a === 'ajustes') window.CC.mostrar('config');
    if (a === 'chamar'){ localStorage.setItem('ingrid', 'chamar'); atualizar(); aviso('neutra', 'Tudo bem, saí do canto. Para me chamar de volta: Configurações > Ingrid.'); }
  };
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('click', fecharFora), 0);
}
function fecharFora(e){ if (!e.target.closest('#ingMenu')) fecharMenu(); }
function fecharMenu(){ const m = $('#ingMenu'); if (m) m.remove(); document.removeEventListener('click', fecharFora); }

// ---------------------------------------------------------------- avisos curtos
function aviso(expr, html, ms = 9000){
  if (!ativa()) return;
  let z = $('#ingAvisos');
  if (!z){ z = document.createElement('div'); z.id = 'ingAvisos'; document.body.appendChild(z); }
  const a = document.createElement('div');
  a.className = 'ing-aviso';
  a.innerHTML = `${avatar(expr)}<div class="ing-fala"><b>Ingrid</b>${html}</div><button class="x" title="Fechar">×</button>`;
  a.querySelector('.x').onclick = () => a.remove();
  z.appendChild(a);
  setTimeout(() => a.classList.add('sai'), ms);
  setTimeout(() => a.remove(), ms + 400);
}
// tarefas que falham: ela avisa uma vez por tarefa
const vistos = new Set(); let primeira = true;
async function vigiarErros(){
  if (ativa()){
    try {
      const e = await window.CC.api('/api/estado');
      for (const j of e.jobs || []){
        if (j.status !== 'erro' || vistos.has(j.id)) continue;
        vistos.add(j.id);
        if (!primeira) aviso('preocupada', `Não consegui terminar <i>${esc(j.titulo)}</i>. O motivo está no registro da tarefa, na Fila, e lá tem o botão para tentar de novo.`, 14000);
      }
      primeira = false;
    } catch(_){}
  }
  setTimeout(vigiarErros, 8000);
}

// ---------------------------------------------------------------- Configurações > Ingrid
function blocoConfig(){
  if (!tem) return '';
  const m = modo();
  return `<div class="bloco" data-bloco="cfg-ingrid"><h3>Ingrid</h3>
    <p style="color:var(--mute);font-size:13px;margin:0 0 12px">A lanterninha da Central: guia a configuração, os tutoriais e avisa quando algo dá errado. Você escolhe quanto ela aparece.</p>
    <div class="ing-modos">${MODOS.map(([v, n, d]) => `<button class="ing-modo ${m === v ? 'on' : ''}" data-ingrid="${v}">
      ${v === 'classico' ? '<span class="ing-cl">Aa</span>' : avatar(v === 'completa' ? 'feliz' : 'atenta')}<b>${n}</b><small>${d}</small></button>`).join('')}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ingrid]'); if (!b) return;
  localStorage.setItem('ingrid', b.dataset.ingrid); atualizar();
  document.querySelectorAll('[data-ingrid]').forEach(x => x.classList.toggle('on', x === b));
  if (b.dataset.ingrid === 'completa') aviso('feliz', 'Voltei! Fico aqui no canto. É só clicar em mim quando precisar.', 6000);
});

function atualizar(){ document.documentElement.classList.toggle('com-ingrid', ativa()); canto(); }
window.Ingrid = {ativa, modo, avatar, aviso, blocoConfig, atualizar};
const teste = new Image();
teste.onload = () => { tem = true; atualizar(); vigiarErros(); };
teste.onerror = () => { tem = false; atualizar(); };
teste.src = '/web/ingrid/feliz.webp';
})();
