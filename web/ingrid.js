// Ingrid, a lanterninha da Central: avatar no canto, balões no tutorial e na configuração inicial,
// aviso quando uma tarefa falha. Três níveis de presença, escolhidos em Configurações.
(() => {
const $ = s => document.querySelector(s);
const T = (k, v) => window.t(k, v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const EXPR = ['neutra', 'atenta', 'feliz', 'pensando', 'explicando', 'preocupada', 'comemorando'];
const MODOS = [
  ...['completa', 'chamar', 'classico'].map(v => [v, T('ing.m_' + v), T('ing.m_' + v + '_x')]),
];
let tem = false;  // as imagens existem nesta instalação?
const modo = () => tem ? (localStorage.getItem('ingrid') || 'completa') : 'classico';
const ativa = () => modo() !== 'classico';
// figurino por tema: web/ingrid/<tema>/<expressão>.webp, quando o conjunto do tema existir (lista vem de /api/config);
// sem ele, as imagens de sempre (web/ingrid/<expressão>.webp). Os temas Cinema, Cinema (Claro), Escuro e Claro usam "classica".
let conjuntos = [];
const CLASSICOS = ['', 'cinemateca', 'escuro', 'papel'];
const conjunto = () => { const t = document.documentElement.dataset.tema || ''; const c = CLASSICOS.includes(t) ? 'classica' : t; return conjuntos.includes(c) ? c + '/' : ''; };
const src = nome => `/web/ingrid/${conjunto()}${nome}.webp`;
const avatar = (e = 'feliz', cls = '') => `<img class="ing-av ${cls}" data-ing-expr="${EXPR.includes(e) ? e : 'feliz'}" src="${src(EXPR.includes(e) ? e : 'feliz')}" alt="Ingrid" draggable="false">`;
// trocou o tema: quem já está na tela troca de figurino
function vestir(){ document.querySelectorAll('img[data-ing-expr]').forEach(i => { const n = src(i.dataset.ingExpr); if (!i.src.endsWith(n)) i.src = n; }); }
new MutationObserver(vestir).observe(document.documentElement, {attributes: true, attributeFilter: ['data-tema']});

// ---------------------------------------------------------------- canto da tela
function canto(){
  let c = $('#ingCanto');
  if (modo() !== 'completa'){ if (c) c.remove(); fecharMenu(); return; }
  if (c) return;
  c = document.createElement('button');
  c.id = 'ingCanto'; c.title = T('ing.ajudar_t');
  c.innerHTML = avatar('neutra');
  c.onclick = e => { e.stopPropagation(); $('#ingMenu') ? fecharMenu() : abrirMenu(); };
  document.body.appendChild(c);
}
function abrirMenu(){
  const m = document.createElement('div');
  m.id = 'ingMenu';
  m.innerHTML = `<div class="ing-fala"><b>Ingrid</b>${T('ing.ajudar')}</div>
    <button data-im="conversar">${T('ing.conversar_com')}</button>
    <button data-im="tutorial">${T('ing.rever')}</button>
    <button data-im="assistente">${T('ing.refazer')}</button>
    <button data-im="ajustes">${T('ing.ajustes')}</button>
    <button data-im="chamar">${T('ing.sair_canto')}</button>`;
  m.onclick = e => {
    const b = e.target.closest('[data-im]'); if (!b) return;
    fecharMenu();
    const a = b.dataset.im;
    if (a === 'conversar') abrirChat();
    if (a === 'tutorial') $('#tutorial') && $('#tutorial').click();
    if (a === 'assistente') window.CCAssistente && window.CCAssistente();
    if (a === 'ajustes') window.CC.mostrar('config');
    if (a === 'chamar'){ localStorage.setItem('ingrid', 'chamar'); atualizar(); aviso('neutra', T('ing.saiu')); }
  };
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('click', fecharFora), 0);
}
function fecharFora(e){ if (!e.target.closest('#ingMenu')) fecharMenu(); }
function fecharMenu(){ const m = $('#ingMenu'); if (m) m.remove(); document.removeEventListener('click', fecharFora); }

// ---------------------------------------------------------------- conversa (ChatGPT ou Claude da assinatura)
const IAS = [['codex_cli', 'ChatGPT', T('ing.ia_codex')], ['claude_cli', 'Claude', T('ing.ia_claude')]];
let ia = 'codex_cli';  // os assuntos ficam sempre no app e no cinema (a opção Livre saiu em dez/2026)
const conversa = [];
const nomeIA = () => (IAS.find(x => x[0] === ia) || IAS[0])[1];
function formatar(txt){
  return esc(txt).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .split(/\n{2,}/).map(par => /^\s*[-•] /m.test(par)
      ? par.split('\n').map(l => /^\s*[-•] /.test(l) ? `<li>${l.replace(/^\s*[-•] /, '')}</li>` : `<p>${l}</p>`).join('').replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
      : `<p>${par.replace(/\n/g, '<br>')}</p>`).join('');
}
function desenharConversa(){
  const l = $('#ingChat .ic-msgs'); if (!l) return;
  l.innerHTML = (conversa.length ? '' : `<div class="ic-m ingrid">${avatar('feliz')}<div class="ic-b"><p>${T('ing.oi')}</p></div></div>`) +
    conversa.map(m => m.de === 'voce' ? `<div class="ic-m voce"><div class="ic-b">${esc(m.texto)}</div></div>`
      : `<div class="ic-m ingrid ${m.erro ? 'erro' : ''}">${avatar(m.erro ? 'preocupada' : m.pensando ? 'pensando' : 'explicando')}<div class="ic-b">${m.pensando ? `<span class="ic-pensa">${T('ing.pensando')}<i>.</i><i>.</i><i>.</i></span>` : formatar(m.texto)}</div></div>`).join('');
  l.scrollTop = l.scrollHeight;
}
function abrirChat(){
  fecharMenu();
  let c = $('#ingChat');
  if (c){ c.querySelector('textarea').focus(); return; }
  c = document.createElement('div'); c.id = 'ingChat';
  c.innerHTML = `<div class="ic-top">${avatar('feliz')}<div><b>Ingrid</b><small>${T('ing.pelo', {ia: esc(nomeIA())})}</small></div><button class="x" title="${T('ing.fechar')}">×</button></div>
    <div class="ic-msgs"></div>
    <div class="ic-nota">${T('ing.nota', {ia: esc(nomeIA())})}</div>
    <form class="ic-env"><textarea rows="2" placeholder="${T('ing.escreva')}"></textarea><button class="btn2 forte">${T('ing.enviar')}</button></form>`;
  document.body.appendChild(c);
  c.querySelector('.x').onclick = () => { c.remove(); conversa.length = 0; };  // fechou, zerou: a próxima conversa começa do zero
  const ta = c.querySelector('textarea'), f = c.querySelector('form');
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); f.requestSubmit(); } });
  f.onsubmit = async e => {
    e.preventDefault();
    const txt = ta.value.trim(); if (!txt || conversa.some(m => m.pensando)) return;
    ta.value = '';
    conversa.push({de: 'voce', texto: txt});
    const pend = {de: 'ingrid', pensando: true}; conversa.push(pend); desenharConversa();
    let r;
    try { r = await window.CC.api('/api/ingrid/conversar', {mensagens: conversa.filter(m => !m.pensando && !m.erro)}); }
    catch(_){ r = {ok: false, erro: T('ing.sem_conexao')}; }
    delete pend.pensando;
    if (r && r.ok) pend.texto = r.texto; else { pend.erro = true; pend.texto = (r && r.erro) || T('ing.sem_resposta'); }
    desenharConversa();
  };
  desenharConversa(); ta.focus();
}

// ---------------------------------------------------------------- avisos curtos
function aviso(expr, html, ms = 9000){
  if (!ativa()) return;
  let z = $('#ingAvisos');
  if (!z){ z = document.createElement('div'); z.id = 'ingAvisos'; document.body.appendChild(z); }
  const a = document.createElement('div');
  a.className = 'ing-aviso';
  a.innerHTML = `${avatar(expr)}<div class="ing-fala"><b>Ingrid</b>${html}</div><button class="x" title="${T('ing.fechar')}">×</button>`;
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
        if (!primeira) aviso('preocupada', T('ing.falhou', {titulo: esc(j.titulo)}), 14000);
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
    <p style="color:var(--mute);font-size:13px;margin:0 0 12px">${T('ing.cfg_x')}</p>
    <div class="ing-modos">${MODOS.map(([v, n, d]) => `<button class="ing-modo ${m === v ? 'on' : ''}" data-ingrid="${v}">
      ${v === 'classico' ? '<span class="ing-cl">Aa</span>' : avatar(v === 'completa' ? 'feliz' : 'atenta')}<b>${n}</b><small>${d}</small></button>`).join('')}</div>
    <div class="ing-ia">
      <div class="ing-ia-tx"><b>${T('ing.conversa')}</b><small>${T('ing.conversa_x')}</small></div>
      <div class="ing-ia-ct"><div class="ing-ia-op seg" data-seg="ingia">${IAS.map(([v, n, d]) => `<button class="${ia === v ? 'on' : ''}" data-ingrid-ia="${v}" title="${d}">${n}</button>`).join('')}</div>
        <button class="btn2" data-ingrid-chat>${T('ing.conversar')}</button></div>
      <div class="ing-nota">${T('ing.custo')}</div></div>
</div>`;
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-ingrid-chat]')) return abrirChat();
  const bi = e.target.closest('[data-ingrid-ia]');
  if (bi){ ia = bi.dataset.ingridIa; document.querySelectorAll('[data-ingrid-ia]').forEach(x => x.classList.toggle('on', x === bi));
    await window.CC.api('/api/config', {ingrid_ia: ia}); const s = $('#ingChat small'); if (s) s.textContent = T('ing.pelo', {ia: nomeIA()});
    const n = $('#ingChat .ic-nota'); if (n) n.textContent = T('ing.nota', {ia: nomeIA()}); return; }
  const b = e.target.closest('[data-ingrid]'); if (!b) return;
  localStorage.setItem('ingrid', b.dataset.ingrid); atualizar();
  document.querySelectorAll('[data-ingrid]').forEach(x => x.classList.toggle('on', x === b));
  if (b.dataset.ingrid === 'completa') aviso('feliz', T('ing.voltei'), 6000);
});

function atualizar(){ document.documentElement.classList.toggle('com-ingrid', ativa()); canto(); }
window.Ingrid = {ativa, modo, avatar, src, aviso, blocoConfig, atualizar, abrirChat, fecharMenu};
setTimeout(() => window.CC && window.CC.api('/api/config').then(c => { ia = (c && c.ingrid_ia) || ia; conjuntos = (c && c.ingrid_conjuntos) || []; vestir();
  // a tela de Configurações pode ter sido desenhada antes de a configuração chegar: acerta os botões
  document.querySelectorAll('[data-ingrid-ia]').forEach(x => x.classList.toggle('on', x.dataset.ingridIa === ia)); }).catch(() => {}), 300);
const teste = new Image();
teste.onload = () => { tem = true; atualizar(); vigiarErros(); };
teste.onerror = () => { tem = false; atualizar(); };
teste.src = '/web/ingrid/feliz.webp';
})();
