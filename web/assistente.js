// Assistente de primeira configuração: aparece sozinho na primeira vez e pode ser reaberto em Configurações.
(() => {
const $ = s => document.querySelector(s);
const {api, esc} = window.CC;
const mac = /Mac/i.test(navigator.platform);
const VIDEOS = 'Vídeos';  // nome da subpasta da Entrada: igual em qualquer idioma
let cfg = null, progs = [], passo = 0, s = {};

const T = (k, v) => window.t(k, v);
const MOTORES = ['claude_cli', 'codex_cli', 'azure', 'claude_api', 'openai_api'].map(v => [v, T('as.m_' + v), T('as.m_' + v + '_x')]);
const TITULOS = [['en', T('cfg.ingles')], ['pt', T('cfg.portugues')], ['original', T('cfg.titulo_original')]];
const POSTERS = [['original', T('cfg.idioma_original')], ['en', T('cfg.ingles')], ['pt', T('cfg.portugues')]];
// passo a passo para criar cada chave (fica recolhido até a pessoa abrir)
const GUIAS = {};
for (const id of ['tmdb', 'os', 'azure']) GUIAS[id] = [T('as.g_' + id), [1, 2, 3, 4, 5].map(n => T(`as.g_${id}_${n}`))];
function guia(id){
  const g = GUIAS[id]; if (!g) return '';
  return `<details class="guia"><summary>${g[0]}</summary><ol>${g[1].map(x => `<li>${x}</li>`).join('')}</ol></details>`;
}

function campoPasta(k, rotulo, ajuda){
  return `<div class="campo"><label>${rotulo}</label><div class="lin"><input type="text" data-k="${k}" value="${esc(s[k] || '')}"><button class="mini" data-pasta="${k}">${T('cfg.escolher')}</button></div>
    ${ajuda ? `<small>${ajuda}</small>` : ''}</div>`;
}
const pastaAs = k => campoPasta(k, T('as.p_' + k), T('as.p_' + k + '_x'));
function chave(id, rotulo, ajuda, teste){
  const tem = cfg.tem[id];
  return `<div class="campo"><label>${rotulo} ${tem ? `<span class="guardada">${T('cfg.guardada')}</span>` : ''}</label><div class="lin">
    <input type="password" data-seg="${id}" class="${tem ? 'tem' : ''}" placeholder="${tem ? '••••••••••••••••' : T('cfg.cole')}" autocomplete="off">
    ${teste ? `<button class="mini" data-teste="${teste}">${T('cfg.testar')}</button>` : ''}</div><small>${ajuda}</small></div>`;
}
const link = (u, rot) => `<a href="${esc(u)}" target="_blank" rel="noopener" class="mini">${rot} ↗</a>`;
const chk = (id, marcado, rot, ajuda) => `<label class="chk"><input type="checkbox" id="${id}" ${marcado ? 'checked' : ''}><span>${rot}${ajuda ? `<small>${ajuda}</small>` : ''}</span></label>`;

// id: o nome do passo (as falas da Ingrid seguem a mesma ordem)
const PASSOS = [
  // primeiro o tema: ele define o visual do app e o figurino da Ingrid (o The Swan fica de fora: é segredo)
  {id: 'tema', t: T('as.tema_t'), h: () => `<p>${T('as.tema_x')}</p>
    <div class="temas as-temas">${(window.CCTema ? window.CCTema.lista : []).filter(([v]) => v !== 'swan').map(([v, n]) =>
      `<button class="tema ${(window.CCTema.atual() || '') === v ? 'on' : ''}" data-as-tema="${v}">${window.CCMiniTema(v)}<span>${esc(n)}</span></button>`).join('')}</div>`},
  {id: 'idioma', t: T('as.idioma_t'), h: () => `<p>${T('as.idioma_x')}</p>
    <div class="chips as-idiomas">${['pt', 'en'].map(v => [v, T('app_idioma.' + v)]).map(([v, n]) =>
      `<button class="chip ${(window.IDIOMA || 'pt') === v ? 'on' : ''}" data-idioma="${v}">${n}</button>`).join('')}</div>`},
  {id: 'bemvindo', t: T('as.bemvindo_t'), h: () => T('as.bemvindo_x')},
  {id: 'progs', t: T('as.progs_t'), h: () => `<p>${T('as.progs_x')}</p>
    <div class="progs">${progs.map(p => `<div class="prog ${p.ok ? 'ok' : ''}"><span>${p.ok ? '✓' : '○'}</span><b>${esc(p.nome)}</b>
      <button class="ajuda" data-ajuda="${esc(p.id)}" title="${esc(T('as.prog_' + p.id))}" aria-label="${esc(T('as.o_que_e'))}">?</button>
      ${p.ok ? `<small>${T('as.instalado')}</small>` : p.via === 'instalador' ? `<small>${T('as.falta_rode', {arq: mac ? 'instalar.sh' : 'instalar.ps1'})}</small>` :
        `<a href="${esc(p.link)}" target="_blank" class="mini">${T('as.baixar')}</a>`}
      <small class="prog-x hide" data-ajuda-x="${esc(p.id)}">${T('as.prog_' + p.id)}</small></div>`).join('')}</div>
    <p style="color:var(--mute);font-size:13px">${T('as.progs_rodape')}</p>`},
  {id: 'pastas', t: T('as.pastas_t'), h: () => `<p class="as-nunca">${T('as.pastas_nunca')}</p>` + ['biblioteca', 'entrada', 'vigiar', 'legendas'].map(pastaAs).join('\n')},
  {id: 'tor', t: T('as.tor_t'), h: () => `${chk('asTor', s.usaTorrent, T('as.tor_uso'))}
    <div id="asTorBox" class="${s.usaTorrent ? '' : 'hide'}">
    <div class="passo-a-passo">${T('as.tor_qb', {menu: T(mac ? 'as.tor_menu_mac' : 'as.tor_menu_win')})}
      <ol><li>${T('as.tor_salvar', {pasta: esc((s.entrada || '') + (mac ? '/' : '\\') + VIDEOS)})}</li>
        <li>${T('as.tor_monitorar', {pasta: esc((s.entrada || '') + (mac ? '/' : '\\') + 'Torrents')})}</li></ol></div></div>`},
  {id: 'estr', t: T('as.estr_t'), h: () => `<p>${T('as.estr_x')}</p>
    <div class="lin"><select id="asEstr">${[['{pais}', 'pais'], ['{decada}', 'decada'], ['{decada}/{pais}', 'decada_pais'], ['{diretor}', 'diretor'], ['{genero}', 'genero'], ['', 'nada']].map(([v, n]) =>
      `<option value="${esc(v)}" ${s.estrutura === v ? 'selected' : ''}>${T('as.e_' + n)}</option>`).join('')}</select></div>
    <p class="exemplo">${T('as.exemplo')} <code>${esc(exemploEstrutura())}</code></p>
    <p style="color:var(--mute);font-size:13px">${T('as.estr_rodape')}</p>`},
  {id: 'idiomas', t: T('as.idiomas_t'), h: () => `<div class="campo"><label>${T('as.aceitos')}</label>
      <div class="idiomas">${s.aceitos.map((c, i) => `<span class="chip on" data-tira="${c}"><b>${i + 1}</b>${esc(cfg.nomes_idiomas[c] || c)}<i>×</i></span>`).join('')}</div>
      <select id="asAdd"><option value="">${T('cfg.add_idioma')}</option>${Object.entries(cfg.nomes_idiomas).sort((a, b) => a[1].localeCompare(b[1], window.LOC)).filter(([c]) => !s.aceitos.includes(c)).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select>
      <small>${T('cfg.idiomas_txt')}</small></div>
    <div class="campo"><label>${T('as.titulos')}</label><div class="lin"><select data-k="idioma_titulos">${TITULOS.map(([v, n]) => `<option value="${v}" ${s.idioma_titulos === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <div class="campo"><label>${T('cfg.idioma_posters')}</label><div class="lin"><select data-k="idioma_posters">${POSTERS.map(([v, n]) => `<option value="${v}" ${s.idioma_posters === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <small>${T('as.posters_x')}</small></div>
    <div class="campo"><label>${T('as.pais')}</label><div class="lin">${window.CCPaises ? window.CCPaises.campo(s.pais_nacional, 'data-pais') : ''}</div>
      <small>${T('as.pais_x')}</small></div>`},
  {id: 'chaves', t: T('as.chaves_t'), h: () => `<p>${T('as.chaves_x', {onde: T(mac ? 'as.chaves_mac' : 'as.chaves_win')})}</p>
    <p class="as-links">${link('https://www.themoviedb.org/signup', T('as.l_tmdb_conta'))}${link('https://www.themoviedb.org/settings/api', T('as.l_tmdb_chave'))}
      ${link('https://www.opensubtitles.com/users/sign_up', T('as.l_os_conta'))}${link('https://www.opensubtitles.com/consumers', T('as.l_os_chave'))}</p>
    ${chave('tmdb', 'TMDB', T('as.tmdb_x'), 'tmdb')}${guia('tmdb')}
    ${chave('os_chave', T('as.os'), T('as.os_x'), 'os')}${guia('os')}
    <div class="campo"><label>${T('cfg.os_usuario')}</label><div class="lin"><input type="text" data-k="os_usuario" value="${esc(s.os_usuario || '')}" autocomplete="off"></div></div>
    ${chave('os_senha', T('cfg.os_senha'), T('as.os_senha_x'), '')}
    <div class="msg" id="asMsg"></div>`},
  {id: 'trad', t: T('as.trad_t'), h: () => `<div class="motores">${MOTORES.map(([v, n, a]) => `<label class="motor ${s.tradutor === v ? 'on' : ''}"><input type="radio" name="asMotor" value="${v}" ${s.tradutor === v ? 'checked' : ''}>
      <span><b>${n}</b><small>${a}</small></span>${['claude_cli', 'codex_cli'].includes(v) ? `<button class="mini" data-teste="${v}">${T('cfg.testar')}</button>` : ''}</label>`).join('')}</div>
    <div id="asAzure" class="${s.tradutor === 'azure' ? '' : 'hide'}"><p class="as-links">${link('https://azure.microsoft.com/free/', T('as.l_azure_conta'))}${link('https://portal.azure.com/#create/Microsoft.CognitiveServicesTextTranslation', T('as.l_azure_recurso'))}</p>${chave('azure', T('as.azure'), T('as.azure_x'), 'azure')}${guia('azure')}
      <div class="campo"><label>${T('as.azure_regiao')}</label><div class="lin"><input type="text" data-k="azure_regiao" value="${esc(s.azure_regiao || '')}" placeholder="${T('cfg.azure_regiao_ex')}"></div></div></div>
    <div id="asApi">${s.tradutor === 'claude_api' ? chave('anthropic', T('as.claude_api'), '', 'claude_api') : ''}${s.tradutor === 'openai_api' ? chave('openai', T('as.openai_api'), '', 'openai_api') : ''}</div>
    <div class="msg" id="asMsg"></div>`},
  {id: 'plex', t: T('as.plex_t'), h: () => T('as.plex_x', {pasta: esc(s.biblioteca || '')})},
  {id: 'fim', t: T('as.fim_t'), h: () => `${chk('asVigia', s.vigia_ativo, T('as.vigia'), T('as.vigia_x'))}
    ${mac ? chk('asInicio', s.iniciar_com_windows, T('as.inicio_mac'), T('as.inicio_mac_x')) : chk('asSempre', s.vigia_sempre, T('as.sempre'), T('as.sempre_x'))}
    ${chk('asLer', true, T('as.ler'), T('as.ler_x'))}
    <p>${T('as.tutorial')}</p>`},
];

// falas da Ingrid em cada passo (expressão)
const EXPR = {tema: 'feliz', idioma: 'feliz', bemvindo: 'feliz', progs: 'explicando', pastas: 'explicando', tor: 'pensando', estr: 'pensando', idiomas: 'explicando',
  chaves: 'atenta', trad: 'explicando', plex: 'feliz', fim: 'comemorando'};
function falaIngrid(){
  if (!window.Ingrid || !window.Ingrid.ativa()) return '';
  const id = PASSOS[passo].id, e = EXPR[id], f = T('as.f_' + id);
  const img = passo === 0 ? `<img class="ing-corpo-img" data-ing-expr="corpo" src="${window.Ingrid.src('corpo')}" alt="Ingrid">` : window.Ingrid.avatar(e, 'grande');
  return `<div class="as-ing">${img}<div class="ing-fala balao"><b>Ingrid</b>${f}</div></div>`;
}

function exemploEstrutura(){
  const sep = mac ? '/' : '\\';
  const v = {'{pais}': 'Czechoslovakia', '{decada}': '1960s', '{diretor}': 'Věra Chytilová', '{genero}': T('as.exemplo_genero'), '{ano}': '1966'};
  const partes = (s.estrutura || '').split('/').filter(Boolean).map(p => p.replace(/\{\w+\}/g, m => v[m] || m));
  return [s.biblioteca || '', ...partes, 'Daisies (1966) {tmdb-46919}', 'Daisies (1966).mkv'].join(sep);
}

function lerTela(){
  const j = $('#assistente'); if (!j) return;
  j.querySelectorAll('[data-k]').forEach(i => s[i.dataset.k] = i.value.trim());
  j.querySelectorAll('[data-seg]').forEach(i => { if (i.value.trim()) s.segredos[i.dataset.seg] = i.value.trim(); });
  const r = j.querySelector('input[name=asMotor]:checked'); if (r) s.tradutor = r.value;
  const pa = j.querySelector('[data-pais]'); if (pa && window.CCPaises){ const c = window.CCPaises.codigo(pa.value); if (c !== null) s.pais_nacional = c; }
  const t = $('#asTor'); if (t) s.usaTorrent = t.checked;
  [['asVigia', 'vigia_ativo'], ['asInicio', 'iniciar_com_windows'], ['asSempre', 'vigia_sempre']].forEach(([id, k]) => { const c = $('#' + id); if (c) s[k] = c.checked; });
}
async function salvar(fim){
  lerTela();
  const d = {biblioteca: s.biblioteca, entrada: s.entrada, vigiar: s.vigiar, legendas: s.legendas, os_usuario: s.os_usuario || '',
    tradutor: s.tradutor, azure_regiao: s.azure_regiao || '', idioma_titulos: s.idioma_titulos, idioma_posters: s.idioma_posters, idiomas_aceitos: s.aceitos,
    estrutura: s.estrutura, segredos: s.segredos, pais_nacional: s.pais_nacional};
  // a Entrada é a origem padrão; outras pastas (Avançado, no Organizar) ficam como estavam
  const entradaV = (s.entrada || '') + (mac ? '/' : '\\') + VIDEOS;
  d.organizar_origens = [{pasta: entradaV, modo: 'mover', ativo: true},
    ...(cfg.organizar_origens || []).filter(o => o.pasta && !/[\\/]V[ií]deos$/i.test(o.pasta) && o.pasta !== entradaV)];
  d.usa_torrent = !!s.usaTorrent;
  if (fim){ d.configurado = true; d.vigia_ativo = s.vigia_ativo; d.vigia_sempre = s.vigia_sempre; if (mac) d.iniciar_com_windows = s.iniciar_com_windows; }
  cfg = await api('/api/config', d);
  s.segredos = {};
}
function desenhar(){
  let j = $('#assistente');
  if (!j){ j = document.createElement('div'); j.id = 'assistente'; j.className = 'fundo'; document.body.appendChild(j); j.addEventListener('click', clique); j.addEventListener('change', mudou); }
  const p = PASSOS[passo];
  j.innerHTML = `<div class="ficha assist"><div class="as-top"><span>${T('as.topo', {i: passo + 1, n: PASSOS.length})}</span>
      <div class="as-barra"><i style="width:${(passo + 1) / PASSOS.length * 100}%"></i></div><button class="mini" data-as="pular">${T(passo === PASSOS.length - 1 ? 'as.fechar' : 'as.pular')}</button></div>
    ${falaIngrid()}<h2>${p.t}</h2><div class="as-corpo">${p.h()}</div>
    <div class="lin as-bts">${passo ? `<button class="mini" data-as="voltar">${T('as.voltar')}</button>` : ''}<span style="flex:1"></span>
      <button class="btn2 forte" data-as="seguir">${T(PASSOS[passo].id === 'bemvindo' ? 'as.comecar' : passo === PASSOS.length - 1 ? 'as.concluir' : 'as.proximo')}</button></div></div>`;
}
async function clique(e){
  const aj = e.target.closest('[data-ajuda]');
  if (aj){ const x = aj.closest('.prog').querySelector('[data-ajuda-x]'); if (x) x.classList.toggle('hide'); return; }
  const b = e.target.closest('[data-as], [data-pasta], [data-teste], [data-tira], [data-idioma], [data-as-tema]'); if (!b) return;
  if (b.dataset.asTema != null){ window.CCTema.trocar(b.dataset.asTema); return desenhar(); }
  if (b.dataset.idioma){
    // o idioma muda todos os textos: salva e recarrega a página no passo seguinte
    await api('/api/config', {idioma_app: b.dataset.idioma});
    const u = new URL(location.href); u.searchParams.set('assistente', String(PASSOS.findIndex(p => p.id === 'bemvindo'))); location.href = u.href; return;
  }
  if (b.dataset.pasta){ lerTela(); const r = await api('/api/escolher', {tipo: 'pasta', inicial: s[b.dataset.pasta] || ''}); const c = (r.caminhos || [])[0]; if (c){ s[b.dataset.pasta] = c; desenhar(); } return; }
  if (b.dataset.tira){ lerTela(); if (s.aceitos.length > 1) s.aceitos = s.aceitos.filter(c => c !== b.dataset.tira); return desenhar(); }
  if (b.dataset.teste){
    e.preventDefault(); await salvar(false);
    const m = $('#asMsg') || b.closest('.as-corpo').appendChild(Object.assign(document.createElement('div'), {className: 'msg', id: 'asMsg'}));
    m.textContent = T('as.testando'); m.className = 'msg';
    const r = await api('/api/testar', {servico: b.dataset.teste}); m.textContent = r.msg; m.className = 'msg ' + (r.ok ? 'ok' : 'err'); return;
  }
  const a = b.dataset.as;
  if (a === 'pular'){ lerTela(); $('#assistente').remove(); return; }
  if (a === 'voltar'){ lerTela(); passo--; return desenhar(); }
  if (a === 'seguir'){
    if (!['tema', 'idioma'].includes(PASSOS[passo].id)) await salvar(passo === PASSOS.length - 1);
    if (passo === PASSOS.length - 1){
      const ler = $('#asLer') && $('#asLer').checked;
      $('#assistente').remove();
      if (ler) await api('/api/biblioteca/ler', {});
      window.CC.mostrar('biblioteca'); return;
    }
    passo++; if (PASSOS[passo].id === 'progs') await carregarProgs(); desenhar();
  }
}
function mudou(e){
  if (e.target.id === 'asEstr'){ lerTela(); s.estrutura = e.target.value; return desenhar(); }
  if (e.target.id === 'asAdd' && e.target.value){ lerTela(); s.aceitos.push(e.target.value); return desenhar(); }
  if (e.target.id === 'asTor' || e.target.name === 'asMotor'){ lerTela(); desenhar(); }
}
async function carregarProgs(){ try{ progs = (await api('/api/programas')).programas; } catch(_){ progs = []; } }
async function abrir(){
  cfg = await api('/api/config');
  if (window.CCPaises && window.CCPaises.pronto) await window.CCPaises.pronto;
  s = {biblioteca: cfg.biblioteca, entrada: cfg.entrada, vigiar: cfg.vigiar, legendas: cfg.legendas, os_usuario: cfg.os_usuario,
    tradutor: cfg.tradutor, azure_regiao: cfg.azure_regiao, idioma_titulos: cfg.idioma_titulos || 'en', idioma_posters: cfg.idioma_posters || 'original', aceitos: [...cfg.idiomas_aceitos],
    estrutura: cfg.estrutura ?? '{pais}', usaTorrent: cfg.usa_torrent ?? (cfg.organizar_origens || []).some(o => o.modo === 'link'), vigia_ativo: cfg.vigia_ativo,
    iniciar_com_windows: !!cfg.atalho_inicio, vigia_sempre: cfg.vigia_sempre !== false, segredos: {}, pais_nacional: cfg.pais_nacional ?? 'BR'};
  passo = 0; await carregarProgs(); desenhar();
}
window.CCAssistente = abrir;
window.CCGuia = guia;
const pedido = new URLSearchParams(location.search).get('assistente');
// tira o ?assistente da barra: recarregar a página (ex.: trocar o idioma em Configurações) não reabre o assistente
if (pedido != null){ const u = new URL(location.href); u.searchParams.delete('assistente'); history.replaceState(null, '', u.href); }
if (pedido != null) abrir().then(async () => { passo = Math.max(0, Math.min(PASSOS.length - 1, +pedido || 0)); if (PASSOS[passo].id === 'progs') await carregarProgs(); desenhar(); });
else api('/api/config').then(c => { if (c && c.configurado === false) abrir(); }).catch(() => {});
})();
// ?vista=biblioteca abre direto numa aba (útil para prints e atalhos)
{ const v = new URLSearchParams(location.search).get('vista'); if (v && window.CC && window.CC.mostrar) setTimeout(() => window.CC.mostrar(v), 300); }
