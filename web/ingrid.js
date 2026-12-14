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
    <button data-im="conversar">Conversar com a Ingrid</button>
    <button data-im="tutorial">Rever o tutorial desta aba</button>
    <button data-im="assistente">Refazer a configuração inicial</button>
    <button data-im="ajustes">Ajustes da Ingrid</button>
    <button data-im="chamar">Sair do canto (só quando eu chamar)</button>`;
  m.onclick = e => {
    const b = e.target.closest('[data-im]'); if (!b) return;
    fecharMenu();
    const a = b.dataset.im;
    if (a === 'conversar') abrirChat();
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

// ---------------------------------------------------------------- conversa (ChatGPT ou Claude da assinatura)
const IAS = [['codex_cli', 'ChatGPT', 'Pela sua assinatura do ChatGPT (app do Codex).'], ['claude_cli', 'Claude', 'Pela sua assinatura do Claude (Claude Code).']];
let ia = 'codex_cli', assuntos = 'foco';
const ASSUNTOS = [['foco', 'Só o app e cinema'], ['livre', 'Livre']];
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
  l.innerHTML = (conversa.length ? '' : `<div class="ic-m ingrid">${avatar('feliz')}<div class="ic-b"><p>Oi! Pode me perguntar sobre o app ou sobre os filmes da sua biblioteca. Por exemplo: “quais filmes soviéticos estão sem legenda?” ou “me recomenda um filme francês dos anos 60 que eu tenho”.</p></div></div>`) +
    conversa.map(m => m.de === 'voce' ? `<div class="ic-m voce"><div class="ic-b">${esc(m.texto)}</div></div>`
      : `<div class="ic-m ingrid ${m.erro ? 'erro' : ''}">${avatar(m.erro ? 'preocupada' : m.pensando ? 'pensando' : 'explicando')}<div class="ic-b">${m.pensando ? '<span class="ic-pensa">pensando<i>.</i><i>.</i><i>.</i></span>' : formatar(m.texto)}</div></div>`).join('');
  l.scrollTop = l.scrollHeight;
}
function abrirChat(){
  fecharMenu();
  let c = $('#ingChat');
  if (c){ c.querySelector('textarea').focus(); return; }
  c = document.createElement('div'); c.id = 'ingChat';
  c.innerHTML = `<div class="ic-top">${avatar('feliz')}<div><b>Ingrid</b><small>conversando pelo ${esc(nomeIA())}</small></div><button class="x" title="Fechar">×</button></div>
    <div class="ic-msgs"></div>
    <div class="ic-nota">Usa o limite da sua assinatura do ${esc(nomeIA())}, sem custo extra.</div>
    <form class="ic-env"><textarea rows="2" placeholder="Escreva para a Ingrid… (Enter envia)"></textarea><button class="btn2 forte">Enviar</button></form>`;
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
    catch(_){ r = {ok: false, erro: 'Perdi a conexão com o app. Ele ainda está aberto?'}; }
    delete pend.pensando;
    if (r && r.ok) pend.texto = r.texto; else { pend.erro = true; pend.texto = (r && r.erro) || 'Não consegui responder agora.'; }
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
    <p style="color:var(--mute);font-size:13px;margin:0 0 12px">A lanterninha do Kinoglaz: guia a configuração, os tutoriais e avisa quando algo dá errado. Você escolhe quanto ela aparece.</p>
    <div class="ing-modos">${MODOS.map(([v, n, d]) => `<button class="ing-modo ${m === v ? 'on' : ''}" data-ingrid="${v}">
      ${v === 'classico' ? '<span class="ing-cl">Aa</span>' : avatar(v === 'completa' ? 'feliz' : 'atenta')}<b>${n}</b><small>${d}</small></button>`).join('')}</div>
    <div class="ing-ia">
      <div class="ing-ia-tx"><b>Conversa</b><small>Qual IA dá a voz da Ingrid quando você conversa com ela.</small></div>
      <div class="ing-ia-ct"><div class="ing-ia-op">${IAS.map(([v, n, d]) => `<button class="${ia === v ? 'on' : ''}" data-ingrid-ia="${v}" title="${d}">${n}</button>`).join('')}</div>
        <button class="btn2" data-ingrid-chat>Conversar</button></div>
      <div class="ing-nota">Não tem custo além da sua assinatura, mas cada conversa consome parte do limite de uso do Codex ou do Claude: o mesmo limite do app deles e das traduções.</div></div>
    <div class="ing-ia">
      <div class="ing-ia-tx"><b>Assuntos</b><small>Livre: ela responde sobre qualquer tema, sem perder o jeito dela nem o que sabe da sua biblioteca.</small></div>
      <div class="ing-ia-ct"><div class="ing-ia-op">${ASSUNTOS.map(([v, n]) => `<button class="${assuntos === v ? 'on' : ''}" data-ingrid-assuntos="${v}">${n}</button>`).join('')}</div></div></div></div>`;
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-ingrid-chat]')) return abrirChat();
  const bi = e.target.closest('[data-ingrid-ia]');
  if (bi){ ia = bi.dataset.ingridIa; document.querySelectorAll('[data-ingrid-ia]').forEach(x => x.classList.toggle('on', x === bi));
    await window.CC.api('/api/config', {ingrid_ia: ia}); const s = $('#ingChat small'); if (s) s.textContent = 'conversando pelo ' + nomeIA();
    const n = $('#ingChat .ic-nota'); if (n) n.textContent = `Usa o limite da sua assinatura do ${nomeIA()}, sem custo extra.`; return; }
  const ba = e.target.closest('[data-ingrid-assuntos]');
  if (ba){ assuntos = ba.dataset.ingridAssuntos; document.querySelectorAll('[data-ingrid-assuntos]').forEach(x => x.classList.toggle('on', x === ba));
    await window.CC.api('/api/config', {ingrid_assuntos: assuntos}); return; }
  const b = e.target.closest('[data-ingrid]'); if (!b) return;
  localStorage.setItem('ingrid', b.dataset.ingrid); atualizar();
  document.querySelectorAll('[data-ingrid]').forEach(x => x.classList.toggle('on', x === b));
  if (b.dataset.ingrid === 'completa') aviso('feliz', 'Voltei! Fico aqui no canto. É só clicar em mim quando precisar.', 6000);
});

function atualizar(){ document.documentElement.classList.toggle('com-ingrid', ativa()); canto(); }
window.Ingrid = {ativa, modo, avatar, aviso, blocoConfig, atualizar, abrirChat};
setTimeout(() => window.CC && window.CC.api('/api/config').then(c => { ia = (c && c.ingrid_ia) || ia; assuntos = (c && c.ingrid_assuntos) || assuntos;
  // a tela de Configurações pode ter sido desenhada antes de a configuração chegar: acerta os botões
  document.querySelectorAll('[data-ingrid-ia]').forEach(x => x.classList.toggle('on', x.dataset.ingridIa === ia));
  document.querySelectorAll('[data-ingrid-assuntos]').forEach(x => x.classList.toggle('on', x.dataset.ingridAssuntos === assuntos)); }).catch(() => {}), 300);
const teste = new Image();
teste.onload = () => { tem = true; atualizar(); vigiarErros(); };
teste.onerror = () => { tem = false; atualizar(); };
teste.src = '/web/ingrid/feliz.webp';
})();
