// Aba Plex: conexão, bibliotecas e coleções do Plex Media Server deste computador (a conversa com o Plex é no plex.py).
(() => {
const $ = s => document.querySelector(s);
const T = (k, v) => window.t(k, v);
const LOC = window.LOC;
const el = $('#largo');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const api = (corpo) => fetch('/api/plex', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corpo)}).then(r => r.json());
const visivel = () => window.CC && window.CC.vista === 'plex';

let relatorio = null, iniciando = false, st = null, secs = null, secao = null, cols = null, aberta = null, itens = null, pin = null, pinT = null,
  nova = null, filtrosSec = null, busca = null, faltam = null, ocupado = '';

// ---------------------------------------------------------------- países (título da coleção -> código ISO)
const sa = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// chave do nome: sem acento, sem "&"/"e"/"and"/"de"... e sem espaços ("Bósnia & Herzegovina" = "Bosnia and Herzegovina")
const chaveP = x => sa(x).replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(e|and|the|of|de|do|da|dos|das|rep)\b/g, ' ').replace(/\s+/g, '');
const nomes = ['pt-BR', 'en'].map(l => { try{ return new Intl.DisplayNames([l], {type: 'region'}); }catch(_){ return null; } }).filter(Boolean);
const HIST = ['SU', 'YU', 'XC', 'XG', 'DD', 'ZR', 'CS', 'AN', 'BU', 'TP'];
// apelidos comuns e nomes de países que não existem mais
const APELIDOS = {
  NL: ['Holanda', 'Holland', 'Netherlands', 'Países Baixos'], CD: ['Congo RD', 'RD Congo', 'RDC', 'DR Congo', 'República Democrática do Congo', 'Congo Kinshasa'],
  CG: ['Congo Brazzaville'], AE: ['Emirados Árabes', 'Emirados', 'UAE', 'Emirados Árabes Unidos'],
  BA: ['Bósnia', 'Bosnia', 'Bósnia Hezergovina', 'Bósnia Herzegovina', 'Bósnia e Herzegóvina'],
  PS: ['Palestina', 'Palestine', 'Territórios Palestinos'], SU: ['USSR', 'URSS', 'CCCP', 'União Soviética', 'Soviet Union'],
  YU: ['Iugoslávia', 'Jugoslávia', 'Yugoslavia'], XC: ['Tchecoslováquia', 'Checoslováquia', 'Czechoslovakia'],
  XG: ['Alemanha Oriental', 'RDA', 'DDR', 'GDR', 'East Germany'], ZR: ['Zaire'], CS: ['Sérvia e Montenegro', 'Serbia and Montenegro'],
  GB: ['Reino Unido', 'Inglaterra', 'England', 'UK', 'Grã-Bretanha', 'Great Britain'], US: ['EUA', 'USA', 'Estados Unidos da América'],
  KR: ['Coreia do Sul', 'Coreia', 'South Korea', 'Korea'], KP: ['Coreia do Norte', 'North Korea'], CZ: ['Tchéquia', 'República Tcheca', 'Czech Republic', 'Czechia'],
  RU: ['Rússia', 'Russia'], IR: ['Irã', 'Irão', 'Iran'], MK: ['Macedônia', 'Macedônia do Norte', 'Macedonia'], CI: ['Costa do Marfim', 'Ivory Coast'],
  VN: ['Vietnã', 'Vietnam'], MM: ['Birmânia', 'Myanmar'], TR: ['Turquia', 'Türkiye'], TW: ['Taiwan'], HK: ['Hong Kong'], SY: ['Síria']};
let mapaPaises = null;
async function paises(){
  if (mapaPaises) return mapaPaises;
  if (window.CCPaises && window.CCPaises.pronto) await window.CCPaises.pronto;
  const d = await fetch('/web/paises.json').then(r => r.json()).catch(() => ({}));
  mapaPaises = {};
  const por = (nome, c) => { const k = chaveP(nome); if (k && !(k in mapaPaises)) mapaPaises[k] = c; };
  for (const [c, en] of Object.entries(d)){  // países atuais primeiro: o Intl chama a Iugoslávia de "Sérvia"
    if (HIST.includes(c)) continue;
    por(en, c); for (const n of nomes){ try{ por(n.of(c), c); }catch(_){} }
  }
  for (const c of HIST) if (d[c]) por(d[c], c === 'DD' ? 'XG' : c);
  for (const [c, l] of Object.entries(APELIDOS)) for (const n of l) mapaPaises[chaveP(n)] = c;
  return mapaPaises;
}
// país da coleção: o escolhido à mão (pais) vale mais que o nome; "-" = não é coleção de país
const codigoDe = col => { if (!col) return ''; if (col.pais) return col.pais === '-' ? '' : col.pais; return mapaPaises && mapaPaises[chaveP(col.titulo)] || ''; };
const nomePais = c => (window.CCPaises && window.CCPaises.nome(c)) || c;

// capa 2:3 com a bandeira, montada aqui (canvas) e enviada ao Plex
async function capaBandeira(codigo, titulo){
  const img = new Image(); img.src = '/api/plex/bandeira?c=' + codigo.toLowerCase();
  await img.decode();
  const W = 600, H = 900, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const fundo = g.createLinearGradient(0, 0, 0, H); fundo.addColorStop(0, '#1b1b1f'); fundo.addColorStop(1, '#09090b');
  g.fillStyle = fundo; g.fillRect(0, 0, W, H);
  const fw = 500, fh = Math.round(fw * img.naturalHeight / img.naturalWidth);
  const y = Math.round((H - fh) / 2) - 60;
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
  g.drawImage(img, (W - fw) / 2, y, fw, fh); g.shadowColor = 'transparent';
  g.fillStyle = '#f2efe8'; g.textAlign = 'center'; g.textBaseline = 'top';
  let tam = 92; g.font = `700 ${tam}px "Sofia Sans", "Segoe UI", sans-serif`;
  while (g.measureText(titulo).width > W - 60 && tam > 30){ tam -= 4; g.font = `700 ${tam}px "Sofia Sans", "Segoe UI", sans-serif`; }
  g.fillText(titulo, W / 2, y + fh + 56);
  return cv.toDataURL('image/jpeg', 0.9);
}

// ---------------------------------------------------------------- carregar
async function carregar(){
  st = await api({acao: 'estado'});
  if (st.conectado){
    const r = await api({acao: 'secoes'});
    secs = r.secoes || []; if (r.erro) st.erro = r.erro;
    if (!secao || !secs.some(s => s.id === secao)) secao = secs[0] ? secs[0].id : null;
    await carregarCols();
  }
}
async function carregarCols(){
  if (!secao){ cols = []; return; }
  const r = await api({acao: 'colecoes', secao}); cols = r.colecoes || [];
  if (r.erro) st.erro = r.erro;
}
async function abrir(id){
  aberta = id; itens = null; faltam = null; busca = null; desenhar();
  const r = await api({acao: 'itens', colecao: id}); itens = r.filmes || []; desenhar();
}

// ---------------------------------------------------------------- desenhar
const quando = s => s ? new Date(s * 1000).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : T('bib.nunca');
function blocoConexao(){
  if (!st.alcancavel) return `<div class="bloco plex-aviso"><h3>${T(st.instalado ? 'plex.parado_titulo' : 'plex.sem_titulo')}</h3>
    <p class="plex-txt">${T('plex.o_que_e')}</p>
    <p class="plex-txt">${T(st.instalado ? 'plex.parado' : 'plex.nao_instalado')}</p>
    ${iniciando ? `<p class="plex-novos">${T('plex.iniciando')}</p>` : ''}
    ${st.erro ? `<p class="plex-erro">${esc(st.erro)}</p>` : ''}
    <div class="lin">${st.instalado ? `<button class="btn2 forte" data-px="iniciar" ${iniciando ? 'disabled' : ''}>${T('plex.iniciar')}</button>` :
      `<a class="btn2 forte" href="${esc(st.download)}" target="_blank" rel="noopener">${T('plex.baixar')}</a>`}
      <button class="btn2" data-px="recarregar" ${iniciando ? 'disabled' : ''}>${T('plex.tentar')}</button></div></div>`;
  if (!st.conectado) return `<div class="bloco"><h3>${T('plex.conectar_t')}</h3>
    <p class="plex-txt">${T('plex.conectar_x')}</p>
    ${st.erro ? `<p class="plex-erro">${esc(st.erro)}</p>` : ''}
    ${pin ? `<div class="plex-pin"><span>${T('plex.codigo')}</span><b>${esc(pin.codigo)}</b>
        <div class="lin"><button class="btn2 forte" data-px="link">${T('plex.abrir_link')}</button><button class="mini" data-px="cancelarPin">${T('comum.cancelar')}</button></div>
        <small>${T('plex.esperando')}</small></div>` :
      `<button class="btn2 forte" data-px="conectar">${T('plex.conectar')}</button>`}</div>`;
  return `<div class="bloco plex-ok"><div class="lin" style="justify-content:space-between;flex-wrap:wrap">
      <div><span class="tag bom">${T('plex.conectado')}</span> <b>${esc(st.nome || 'Plex Media Server')}</b> <span class="d">| ${esc(st.versao || '')}</span></div>
      <button class="mini" data-px="desconectar">${T('plex.desconectar')}</button></div>
    <label class="liga" style="margin-top:10px"><input type="checkbox" id="pxAuto" ${st.auto ? 'checked' : ''}> ${T('plex.auto')}</label>
    <label class="campo-mini" style="margin-top:10px">${T('plex.titulos')} <select id="pxTitulos">${[['plex', 'plex.t_plex'], ['kinoglaz', 'plex.t_kinoglaz'], ['original', 'plex.t_original']].map(([v, k]) =>
      `<option value="${v}" ${(st.titulos || 'plex') === v ? 'selected' : ''}>${T(k)}</option>`).join('')}</select></label>
    ${st.erro ? `<p class="plex-erro">${esc(st.erro)}</p>` : ''}</div>`;
}
function blocoSecoes(){
  if (!st.conectado) return '';
  return `<div class="bloco" data-bloco="plex-secoes"><h3>${T('plex.bibliotecas')}</h3>
    ${secs && secs.length ? `<div class="plex-secoes">${secs.map(s => `<div class="plex-secao">
      <div><b>${esc(s.titulo)}</b> <span class="d">${nFilmes(s.filmes)}</span></div>
      <div class="d">${s.pastas.map(esc).join('<br>')}</div>
      <div class="d">${T('plex.varrida', {quando: quando(s.varrida)})}</div>
      ${s.nao_vistos ? `<div class="plex-novos">${T(s.nao_vistos === 1 ? 'plex.nao_vistos_1' : 'plex.nao_vistos_n', {n: s.nao_vistos})}</div>` : ''}
      <button class="mini" data-px="atualizar" data-sec="${esc(s.id)}" ${ocupado === 'sec' + s.id ? 'disabled' : ''}>${T(ocupado === 'sec' + s.id ? 'plex.atualizando' : 'plex.atualizar')}</button></div>`).join('')}</div>` :
      `<p class="vazio2">${T('plex.sem_secoes')}</p>`}</div>`;
}
const nFilmes = n => T(Number(n) === 1 ? 'plex.n_filme_1' : 'plex.n_filmes', {n});
function cartaoCol(c){
  return `<button class="plex-col ${aberta === c.id ? 'on' : ''}" data-col="${esc(c.id)}">
    ${c.capa ? `<img src="${esc(c.capa)}" alt="" loading="lazy">` : '<div class="semimg"></div>'}
    <b>${esc(c.titulo)}</b><span class="d">${nFilmes(c.n)} | ${T(c.inteligente ? 'plex.automatica' : 'plex.manual_curto')}${c.inicio ? ' | ' + T('plex.no_inicio') : ''}</span></button>`;
}
function opcoesPais(c){
  const auto = c.pais ? '' : codigoDe(c);
  const lista = (window.CCPaises && window.CCPaises.lista ? window.CCPaises.lista() : []).filter(([k]) => k !== 'DD');
  return `<option value="" ${c.pais ? '' : 'selected'}>${auto ? T('plex.pais_auto', {pais: esc(nomePais(auto))}) : T('plex.pais_nenhum_achado')}</option>
    <option value="-" ${c.pais === '-' ? 'selected' : ''}>${T('plex.pais_nao_e')}</option>
    ${lista.map(([k, n]) => `<option value="${esc(k)}" ${c.pais === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
}
function painelCol(){
  const c = cols.find(x => x.id === aberta); if (!c) return '';
  const cod = codigoDe(c);
  return `<div class="plex-painel">
    <div class="lin" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 class="plex-h">${esc(c.titulo)}</h3>
      <div class="lin" style="gap:6px"><button class="mini" data-px="renomear">${T('plex.renomear')}</button><button class="mini" data-px="apagar">${T('plex.apagar')}</button>
        <button class="mini" data-px="fecharCol">${T('ficha.fechar')}</button></div></div>
    <label class="liga"><input type="checkbox" id="pxInicio" ${c.inicio ? 'checked' : ''}> ${T('plex.mostrar_inicio')}</label>
    <label class="campo-mini">${T('plex.pais_colecao')} <select id="pxPais">${opcoesPais(c)}</select></label>
    <div class="plex-capa"><span class="d">${T('plex.trocar_capa')}:</span>
      <button class="mini" data-px="capaArquivo">${T('plex.capa_arquivo')}</button><button class="mini" data-px="capaLink">${T('plex.capa_link')}</button>
      ${cod ? `<button class="mini" data-px="capaBandeira" data-cod="${cod}">${T('plex.capa_bandeira', {pais: esc(nomePais(cod))})}</button>` : ''}
      <span class="d">${T('plex.capa_filme_dica')}</span></div>
    ${c.inteligente ? `<p class="d">${T('plex.auto_txt')}</p>` : `<div class="lin" style="gap:6px;margin:8px 0">
      <button class="mini" data-px="adicionar">${T('plex.add_filmes')}</button>${cod ? '' : `<button class="mini" data-px="faltam">${T('plex.faltam')}</button>`}</div>`}
    ${faltam ? `<div class="plex-faltam"><b>${T('plex.faltam_t', {n: faltam.length})}</b> ${faltam.length ? faltam.map(n => `<span class="tag">${esc(n)}</span>`).join(' ') : T('plex.faltam_nada')}</div>` : ''}
    ${busca ? blocoBusca(false) : ''}
    <div class="plex-filmes">${itens == null ? `<p class="d">${T('ficha.buscando')}</p>` : itens.length ? itens.map(f => `<div class="plex-filme">
      ${f.capa ? `<img src="${esc(f.capa)}" alt="" loading="lazy">` : '<div class="semimg"></div>'}
      <b title="${esc(f.titulo)}${f.titulo_plex && f.titulo_plex !== f.titulo ? ' | Plex: ' + esc(f.titulo_plex) : ''}">${esc(f.titulo)}</b><span class="d" title="${esc(f.paises.join(', '))}">${esc(f.ano)}${f.paises.length ? ' | ' + f.paises.map(esc).join(', ') : ''}</span>
      <div class="pf-bts"><button class="mini" data-px="capaFilme" data-f="${esc(f.id)}" title="${esc(T('plex.usar_capa_dica'))}">${T('plex.usar_capa')}</button>
      ${c.inteligente ? '' : `<button class="mini" data-px="tirar" data-f="${esc(f.id)}" title="${esc(T('plex.tirar_dica'))}">×</button>`}</div></div>`).join('') :
      `<p class="d">${T('plex.vazia')}</p>`}</div></div>`;
}
function blocoBusca(criando){
  const b = busca;
  return `<div class="plex-busca"><div class="lin"><input type="search" id="pxBusca" value="${esc(b.texto)}" placeholder="${esc(T('plex.buscar_filme'))}" style="flex:1">
    <button class="mini" data-px="buscar">${T('ficha.buscar')}</button>${criando ? '' : `<button class="mini" data-px="fecharBusca">${T('ficha.fechar')}</button>`}</div>
    <div class="plex-res">${b.res == null ? '' : b.res === 'carregando' ? `<p class="d">${T('ficha.buscando')}</p>` : b.res.length ? b.res.map(f => `<label class="plex-r">
      <input type="checkbox" data-pf="${esc(f.id)}" ${b.marcados.has(f.id) ? 'checked' : ''}> ${esc(f.titulo)} <span class="d">${esc(f.ano)}</span></label>`).join('') : `<p class="d">${T('org.par_nada')}</p>`}</div>
    ${criando ? '' : `<button class="btn2 forte" data-px="confirmarAdd" ${b.marcados.size ? '' : 'disabled'}>${T('plex.add_n', {n: b.marcados.size})}</button>`}</div>`;
}
function blocoNova(){
  const n = nova, f = filtrosSec;
  const CAMPOS = [['country', 'plex.r_pais'], ['director', 'plex.r_diretor'], ['genre', 'plex.r_genero'], ['decade', 'plex.r_decada']];
  return `<div class="plex-painel"><h3 style="margin-top:0">${T('plex.nova')}</h3>
    <div class="lin" style="gap:10px;flex-wrap:wrap"><input type="text" id="pxTitulo" value="${esc(n.titulo)}" placeholder="${esc(T('plex.titulo_ph'))}" style="flex:1 1 240px">
      <select id="pxTipo"><option value="manual" ${n.tipo === 'manual' ? 'selected' : ''}>${T('plex.manual')}</option><option value="auto" ${n.tipo === 'auto' ? 'selected' : ''}>${T('plex.automatica_regra')}</option></select></div>
    ${n.tipo === 'auto' ? `<div class="lin" style="gap:10px;margin-top:10px;flex-wrap:wrap"><select id="pxCampo">${CAMPOS.map(([v, k]) => `<option value="${v}" ${n.campo === v ? 'selected' : ''}>${T(k)}</option>`).join('')}</select>
      <span class="d">${T('plex.e_igual')}</span>
      <select id="pxValor">${f == null ? `<option>${T('ficha.buscando')}</option>` : (f[n.campo] || []).map(x => `<option value="${esc(x.id)}" ${n.valor === String(x.id) ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
      <p class="d">${T('plex.auto_txt')}</p>` : `<p class="d">${T('plex.manual_txt')}</p>${blocoBusca(true)}`}
    <div class="lin" style="gap:8px;margin-top:10px"><button class="btn2 forte" data-px="criar">${T('plex.criar')}</button><button class="mini" data-px="fecharNova">${T('comum.cancelar')}</button></div></div>`;
}
function blocoRelatorio(){
  const r = relatorio;
  return `<div class="plex-painel plex-rel"><div class="lin" style="justify-content:space-between"><b>${T('plex.rel_feitas', {n: r.feitas.length})}</b>
      <button class="mini" data-px="fecharRel">${T('ficha.fechar')}</button></div>
    ${r.falhas.length ? `<div><b>${T('plex.rel_falhas', {n: r.falhas.length})}</b><ul>${r.falhas.map(([t, e]) => `<li>${esc(t)}: ${esc(e)}</li>`).join('')}</ul></div>` : ''}
    ${r.puladas.length ? `<div><b>${T('plex.rel_puladas', {n: r.puladas.length})}</b> <span class="d">${T('plex.rel_puladas_x')}</span>
      <div class="plex-faltam">${r.puladas.map(t => `<span class="tag">${esc(t)}</span>`).join(' ')}</div></div>` : ''}</div>`;
}
function blocoColecoes(){
  if (!st.conectado || !secs || !secs.length) return '';
  const temPais = (cols || []).some(c => codigoDe(c));
  return `<div class="bloco" data-bloco="plex-colecoes"><div class="lin" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 class="plex-h">${T('plex.colecoes')}</h3>
    <div class="lin" style="gap:6px">${secs.length > 1 ? `<select id="pxSecao">${secs.map(s => `<option value="${esc(s.id)}" ${s.id === secao ? 'selected' : ''}>${esc(s.titulo)}</option>`).join('')}</select>` : ''}
      ${temPais ? `<button class="mini" data-px="bandeiras" ${ocupado === 'bandeiras' ? 'disabled' : ''}>${T(ocupado === 'bandeiras' ? 'plex.gerando' : 'plex.todas_bandeiras')}</button>` : ''}
      <button class="btn2" data-px="nova">${T('plex.nova')}</button></div></div>
    ${relatorio ? blocoRelatorio() : ''}
    ${nova ? blocoNova() : ''}
    ${aberta ? painelCol() : ''}
    ${cols == null ? `<p class="d">${T('ficha.buscando')}</p>` : cols.length ? `<div class="plex-cols">${cols.map(cartaoCol).join('')}</div>` : `<p class="vazio2">${T('plex.sem_colecoes')}</p>`}</div>`;
}
function desenhar(){
  if (!visivel()) return;
  if (!st){ el.innerHTML = `<div class="cab"><div class="tit"><h2>Plex</h2></div></div><p class="d">${T('ficha.buscando')}</p>`; return; }
  const foco = document.activeElement && document.activeElement.id, pos = foco && document.activeElement.selectionStart;
  el.innerHTML = `<div class="cab"><div class="tit"><h2>Plex</h2><p class="sub">${T('plex.sub')}</p></div>
    <div class="acoes">${st.alcancavel ? `<button class="btn2" data-px="abrirPlex">${T('plex.abrir')}</button>` : ''}
      ${st.conectado ? `<button class="btn2 forte" data-px="atualizar" ${ocupado === 'tudo' ? 'disabled' : ''}>${T(ocupado === 'tudo' ? 'plex.atualizando' : 'plex.atualizar_tudo')}</button>` : ''}</div></div>
    ${blocoConexao()}${blocoSecoes()}${blocoColecoes()}`;
  if (foco){ const i = document.getElementById(foco); if (i){ i.focus(); try{ if (pos != null) i.setSelectionRange(pos, pos); }catch(_){} } }
}

// ---------------------------------------------------------------- ações
const erro = r => { if (r && r.erro){ window.avisar(r.erro); return true; } return false; };
async function recarregarCols(){ await carregarCols(); desenhar(); }
function lerNova(){
  if (!nova) return;
  const v = id => { const x = document.getElementById(id); return x ? x.value : undefined; };
  nova.titulo = v('pxTitulo') ?? nova.titulo; nova.tipo = v('pxTipo') ?? nova.tipo; nova.campo = v('pxCampo') ?? nova.campo; nova.valor = v('pxValor') ?? nova.valor;
  if (busca) busca.texto = v('pxBusca') ?? busca.texto;
}
async function verPin(){
  clearTimeout(pinT); if (!pin) return;
  const r = await api({acao: 'login_checar'});
  if (r.ok){ pin = null; await carregar(); return desenhar(); }
  if (r.expirou || (r.erro && !r.esperando)){ pin = null; st.erro = r.erro; return desenhar(); }
  pinT = setTimeout(verPin, 2500);
}
function escolherArquivo(){
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp';
    i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }; i.click(); });
}
el.addEventListener('click', async e => {
  if (!visivel()) return;
  const col = e.target.closest('[data-col]');
  if (col){ nova = null; return abrir(col.dataset.col); }
  const b = e.target.closest('[data-px]'); if (!b) return;
  const a = b.dataset.px, c = cols && cols.find(x => x.id === aberta);
  if (a === 'iniciar'){
    const r = await api({acao: 'abrir_programa'}); if (erro(r)) return;
    iniciando = true; desenhar();
    for (let i = 0; i < 20; i++){  // até ~40 s para o Plex subir
      await new Promise(ok => setTimeout(ok, 2000));
      const e = await api({acao: 'estado'}); if (e.alcancavel){ iniciando = false; await carregar(); return desenhar(); }
    }
    iniciando = false; st.erro = T('plex.nao_subiu'); return desenhar();
  }
  if (a === 'recarregar'){ st = null; desenhar(); await carregar(); return desenhar(); }
  if (a === 'abrirPlex') return api({acao: 'abrir'});
  if (a === 'conectar'){ const r = await api({acao: 'login'}); if (erro(r)) return; pin = r; desenhar(); window.open(r.link, '_blank'); pinT = setTimeout(verPin, 2500); return; }
  if (a === 'link') return window.open(pin.link, '_blank');
  if (a === 'cancelarPin'){ pin = null; clearTimeout(pinT); return desenhar(); }
  if (a === 'desconectar'){ if (!await window.perguntar(T('plex.desconectar_perg'))) return; await api({acao: 'desconectar'}); secs = cols = null; aberta = null; await carregar(); return desenhar(); }
  if (a === 'atualizar'){
    const sec = b.dataset.sec; ocupado = sec ? 'sec' + sec : 'tudo'; desenhar();
    const r = await api({acao: 'atualizar', secao: sec}); ocupado = ''; if (erro(r)) return desenhar();
    setTimeout(async () => { const s = await api({acao: 'secoes'}); if (s.secoes){ secs = s.secoes; desenhar(); } }, 4000);
    return desenhar();
  }
  if (a === 'fecharCol'){ aberta = null; itens = null; busca = null; faltam = null; return desenhar(); }
  if (a === 'renomear'){
    const nome = await window.perguntarTexto(T('plex.renomear_perg'), c.titulo); if (!nome || nome === c.titulo) return;
    if (erro(await api({acao: 'renomear', colecao: c.id, titulo: nome}))) return; return recarregarCols();
  }
  if (a === 'apagar'){
    if (!await window.perguntar(T('plex.apagar_perg', {nome: c.titulo}))) return;
    if (erro(await api({acao: 'apagar', colecao: c.id}))) return; aberta = null; return recarregarCols();
  }
  if (a === 'tirar'){ if (erro(await api({acao: 'tirar', colecao: c.id, filme: b.dataset.f}))) return; await recarregarCols(); return abrir(c.id); }
  if (a === 'capaFilme' || a === 'capaArquivo' || a === 'capaLink' || a === 'capaBandeira'){
    const corpo = {acao: 'capa', colecao: c.id};
    if (a === 'capaFilme') corpo.filme = b.dataset.f;
    if (a === 'capaArquivo'){ corpo.imagem = await escolherArquivo(); if (!corpo.imagem) return; }
    if (a === 'capaLink'){ corpo.url = await window.perguntarTexto(T('plex.capa_link_perg'), 'https://'); if (!corpo.url || !/^https?:\/\/./.test(corpo.url)) return; }
    if (a === 'capaBandeira'){ try{ corpo.imagem = await capaBandeira(b.dataset.cod, c.titulo); }catch(_){ return window.avisar(T('plex.e_bandeira')); } }
    b.disabled = true; b.textContent = T('ficha.aplicando');
    if (erro(await api(corpo))) return desenhar();
    return setTimeout(recarregarCols, 800);
  }
  if (a === 'bandeiras'){
    ocupado = 'bandeiras'; relatorio = null; desenhar(); await paises();
    const feitas = [], puladas = [], falhas = [];
    for (const x of cols){ const cod = codigoDe(x);
      if (!cod){ puladas.push(x.titulo); continue; }
      try{ const r = await api({acao: 'capa', colecao: x.id, imagem: await capaBandeira(cod, x.titulo)}); if (r.erro) falhas.push([x.titulo, r.erro]); else feitas.push(x.titulo); }
      catch(_){ falhas.push([x.titulo, T('plex.e_bandeira_de', {pais: nomePais(cod)})]); } }
    ocupado = ''; relatorio = {feitas, puladas, falhas}; await recarregarCols(); return;
  }
  if (a === 'fecharRel'){ relatorio = null; return desenhar(); }

  if (a === 'faltam'){
    await paises(); const f = filtrosSec || (filtrosSec = await api({acao: 'filtros', secao}));
    const tem = new Set((itens || []).flatMap(x => x.paises.map(sa)));
    faltam = (f.country || []).map(x => x.nome).filter(n => !tem.has(sa(n))).sort((x, y) => x.localeCompare(y, LOC));
    return desenhar();
  }
  if (a === 'adicionar'){ busca = {texto: '', res: null, marcados: new Set()}; return desenhar(); }
  if (a === 'fecharBusca'){ busca = null; return desenhar(); }
  if (a === 'buscar'){
    lerNova(); const i = $('#pxBusca'); busca.texto = i ? i.value : busca.texto; busca.res = 'carregando'; desenhar();
    const r = await api({acao: 'filmes', secao, busca: busca.texto}); busca.res = r.filmes || []; return desenhar();
  }
  if (a === 'confirmarAdd'){
    if (erro(await api({acao: 'adicionar', colecao: c.id, filmes: [...busca.marcados]}))) return;
    busca = null; await recarregarCols(); return abrir(c.id);
  }
  if (a === 'nova'){ aberta = null; nova = {titulo: '', tipo: 'manual', campo: 'country', valor: ''}; busca = {texto: '', res: null, marcados: new Set()}; desenhar();
    if (!filtrosSec){ filtrosSec = await api({acao: 'filtros', secao}); desenhar(); } return; }
  if (a === 'fecharNova'){ nova = null; busca = null; return desenhar(); }
  if (a === 'criar'){
    lerNova();
    if (!nova.titulo.trim()) return window.avisar(T('plex.e_titulo'));
    const corpo = {acao: 'criar', secao, titulo: nova.titulo};
    if (nova.tipo === 'auto'){ const v = $('#pxValor'); corpo.regra = {campo: nova.campo, valor: v ? v.value : nova.valor}; }
    else { if (!busca || !busca.marcados.size) return window.avisar(T('plex.e_sem_filmes')); corpo.filmes = [...busca.marcados]; }
    b.disabled = true;
    const r = await api(corpo); if (erro(r)){ b.disabled = false; return; }
    nova = null; busca = null; await recarregarCols(); if (r.id) abrir(r.id); return;
  }
});
el.addEventListener('change', async e => {
  if (!visivel()) return;
  const id = e.target.id;
  if (e.target.dataset.pf && busca){
    if (e.target.checked) busca.marcados.add(e.target.dataset.pf); else busca.marcados.delete(e.target.dataset.pf);
    const b = el.querySelector('[data-px="confirmarAdd"]'); if (b){ b.disabled = !busca.marcados.size; b.textContent = T('plex.add_n', {n: busca.marcados.size}); }
    return;
  }
  if (id === 'pxPais'){ const c = cols.find(x => x.id === aberta); await api({acao: 'pais_colecao', colecao: c.id, pais: e.target.value}); c.pais = e.target.value; return desenhar(); }
  if (id === 'pxTitulos'){ await api({acao: 'titulos', valor: e.target.value}); st.titulos = e.target.value; if (aberta) abrir(aberta); return; }
  if (id === 'pxAuto'){ await api({acao: 'auto', valor: e.target.checked}); st.auto = e.target.checked; return; }
  if (id === 'pxSecao'){ secao = e.target.value; aberta = null; filtrosSec = null; cols = null; desenhar(); return recarregarCols(); }
  if (id === 'pxInicio'){ const c = cols.find(x => x.id === aberta); if (erro(await api({acao: 'inicio', secao, colecao: c.id, valor: e.target.checked}))) return; return recarregarCols(); }
  if (id === 'pxTipo' || id === 'pxCampo'){ lerNova(); if (id === 'pxCampo') nova.valor = ''; return desenhar(); }
});
el.addEventListener('keydown', e => { if (visivel() && e.key === 'Enter' && e.target.id === 'pxBusca'){ e.preventDefault(); const b = el.querySelector('[data-px="buscar"]'); if (b) b.click(); } });

window.CCPlex = {async mostrar(){ desenhar(); await Promise.all([carregar(), paises()]); desenhar(); }};
})();
