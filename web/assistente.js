// Assistente de primeira configuração: aparece sozinho na primeira vez e pode ser reaberto em Configurações.
(() => {
const $ = s => document.querySelector(s);
const {api, esc} = window.CC;
const mac = /Mac/i.test(navigator.platform);
let cfg = null, progs = [], passo = 0, s = {};

const MOTORES = [
  ['claude_cli', 'Claude pela sua assinatura', 'Usa o Claude Code que vem com o app do Claude (claude.ai/download). Abra o app uma vez e entre com a sua conta. Não cobra nada além do seu plano.'],
  ['codex_cli', 'ChatGPT pela sua assinatura', 'Usa o Codex do ChatGPT (chatgpt.com/codex). Instale, entre com a sua conta uma vez e pronto. Não cobra nada além do seu plano.'],
  ['azure', 'Microsoft Azure Translator', 'Grátis até 2 milhões de caracteres por mês (uns 70 filmes). Crie um recurso “Translator” no portal do Azure, plano F0, e cole a chave e a região abaixo.'],
  ['claude_api', 'Claude pela API (paga)', 'Cobra por uso. Chave em console.anthropic.com.'],
  ['openai_api', 'OpenAI pela API (paga)', 'Cobra por uso. Chave em platform.openai.com.'],
];
const TITULOS = [['en', 'Inglês'], ['pt', 'Português'], ['original', 'Título original']];
const POSTERS = [['original', 'Idioma original do filme'], ['en', 'Inglês'], ['pt', 'Português']];
// passo a passo para criar cada chave (fica recolhido até a pessoa abrir)
const GUIAS = {
  tmdb: ['Como criar a chave do TMDB (grátis, uns 3 minutos)', [
    'Crie uma conta em <b>themoviedb.org</b> (Entrar → Cadastre-se) e confirme o e-mail.',
    'Clique na sua foto no canto de cima → <b>Configurações</b> → <b>API</b> no menu da esquerda.',
    'Em “Pedir uma chave de API”, escolha <b>Developer</b> e aceite os termos.',
    'No formulário, marque uso <b>Pessoal</b>. Nome do aplicativo: “Kinoglaz”. No campo URL pode pôr qualquer endereço (o do seu Letterboxd, por exemplo). Preencha o resumo com uma frase e envie.',
    'Na mesma página aparece a <b>Chave da API</b> (uma sequência curta de letras e números). Copie e cole aqui.']],
  os: ['Como criar a chave do OpenSubtitles (grátis, uns 2 minutos)', [
    'Use o <b>opensubtitles.com</b> (o .com, não o .org). Crie a conta e confirme o e-mail.',
    'Entre e abra <b>opensubtitles.com/consumers</b> (ou: sua foto → API consumers).',
    'Clique em <b>New consumer</b>, dê um nome (“Kinoglaz”) e salve.',
    'Copie a <b>API Key</b> que aparece no consumer criado e cole aqui. Não é o token, é a API Key.',
    'Usuário e senha logo abaixo são os mesmos da conta: com eles a cota diária de downloads aumenta.']],
  azure: ['Como criar a chave do Azure Translator (grátis até 2 milhões de caracteres por mês)', [
    'Entre em <b>portal.azure.com</b> com uma conta Microsoft. Se for a primeira vez, crie a assinatura gratuita. A Microsoft pede um cartão só para confirmar a identidade; o plano F0 não cobra nada.',
    'No topo, clique em <b>Criar um recurso</b>, procure <b>Tradutor</b> (Translator) e clique em <b>Criar</b>.',
    'Assinatura: a sua. Grupo de recursos: <b>Criar novo</b>, com qualquer nome (ex.: cinema). Região: <b>Brazil South</b>. Nome: qualquer um, ex.: central-cinema. Tipo de preço: <b>Free F0</b>.',
    'Clique em <b>Revisar + criar</b> e depois em <b>Criar</b>. Espere aparecer “A implantação foi concluída” e clique em <b>Ir para o recurso</b>.',
    'No menu da esquerda, abra <b>Chaves e Ponto de Extremidade</b>. Copie a <b>Chave 1</b> e cole aqui. Em região, escreva o que aparece em “Local/Região”, sem espaços: <b>brazilsouth</b>.']],
};
function guia(id){
  const g = GUIAS[id]; if (!g) return '';
  return `<details class="guia"><summary>${g[0]}</summary><ol>${g[1].map(x => `<li>${x}</li>`).join('')}</ol></details>`;
}

function campoPasta(k, rotulo, ajuda){
  return `<div class="campo"><label>${rotulo}</label><div class="lin"><input type="text" data-k="${k}" value="${esc(s[k] || '')}"><button class="mini" data-pasta="${k}">Escolher…</button></div>
    ${ajuda ? `<small>${ajuda}</small>` : ''}</div>`;
}
function chave(id, rotulo, ajuda, teste){
  const tem = cfg.tem[id];
  return `<div class="campo"><label>${rotulo} ${tem ? '<span class="guardada">✓ guardada</span>' : ''}</label><div class="lin">
    <input type="password" data-seg="${id}" class="${tem ? 'tem' : ''}" placeholder="${tem ? '••••••••••••••••' : 'Cole aqui'}" autocomplete="off">
    ${teste ? `<button class="mini" data-teste="${teste}">Testar</button>` : ''}</div><small>${ajuda}</small></div>`;
}

const PASSOS = [
  {t: 'Bem-vindo ao Kinoglaz', h: () => `<p>Em alguns minutos vamos deixar tudo pronto: onde ficam seus filmes, como os downloads chegam, as chaves dos serviços e o tradutor de legendas.</p>
    <p>O caminho de um filme novo fica assim:</p>
    <ol><li>O download cai em Downloads e a <b>Entrada</b> separa vídeos, legendas e torrents.</li>
      <li>O <b>Organizar</b> identifica o filme, dá o nome certo e coloca na pasta da biblioteca.</li>
      <li>A <b>Biblioteca</b> mostra o que falta: legenda, sincronia ou tradução, e resolve com um clique.</li></ol>
    <p style="color:var(--mute)">Dá para pular agora e voltar depois em Configurações > Assistente de configuração.</p>`},
  {t: 'Programas', h: () => `<p>O que o app usa e o que já está neste computador:</p>
    <div class="progs">${progs.map(p => `<div class="prog ${p.ok ? 'ok' : ''}"><span>${p.ok ? '✓' : '○'}</span><b>${esc(p.nome)}</b>
      ${p.ok ? '<small>instalado</small>' : p.via === 'instalador' ? `<small>falta: rode o ${mac ? 'instalar.sh' : 'instalar.ps1'} de novo</small>` :
        `<a href="${esc(p.link)}" target="_blank" class="mini">Baixar</a>`}</div>`).join('')}</div>
    <p style="color:var(--mute);font-size:13px">Só os da parte de cima são obrigatórios. Para traduzir, basta um dos tradutores. qBittorrent e Plex são opcionais.</p>`},
  {t: 'Pastas', h: () => `${campoPasta('biblioteca', 'Biblioteca de filmes', 'Onde os filmes ficam organizados (e onde o Plex vai olhar).')}
    ${campoPasta('entrada', 'Entrada', 'Uma pasta de passagem: os arquivos novos chegam aqui antes de ir para a biblioteca. O app cria as subpastas Vídeos, Legendas e Torrents.')}
    ${campoPasta('vigiar', 'Pasta de Downloads', 'A pasta onde o navegador salva os downloads. A vigia pega o que chegar aqui.')}
    ${campoPasta('legendas', 'Legendas feitas pelo app', 'Onde ficam as transcrições do Whisper e as traduções feitas fora da Biblioteca.')}`},
  {t: 'Torrents', h: () => `<label class="chk"><input type="checkbox" id="asTor" ${s.usaTorrent ? 'checked' : ''}><span>Eu baixo filmes por torrent</span></label>
    <div id="asTorBox" class="${s.usaTorrent ? '' : 'hide'}">
    ${campoPasta('torrents', 'Pasta onde o qBittorrent salva os downloads', 'O Organizar olha esta pasta e coloca os filmes na biblioteca como link: o arquivo não sai do lugar e o torrent continua semeando, sem ocupar espaço a mais. Precisa estar no mesmo disco da biblioteca.')}
    <div class="passo-a-passo"><b>No qBittorrent</b>, em ${mac ? 'qBittorrent > Preferências' : 'Ferramentas > Opções'} > Downloads:
      <ol><li>Em <b>Salvar arquivos em</b>, coloque <code>${esc(s.torrents || '(a pasta acima)')}</code>.</li>
        <li>Em <b>Monitorar pastas para .torrent</b>, adicione <code>${esc((s.entrada || '') + (mac ? '/' : '\\') + 'Torrents')}</code>. Assim, o .torrent que você baixa no navegador começa sozinho.</li></ol></div></div>`},
  {t: 'Como organizar a biblioteca', h: () => `<p>Dentro da biblioteca, cada filme fica numa pasta <b>Título (Ano) {tmdb-código}</b>, o formato que o Plex reconhece. Acima dela, você escolhe como dividir:</p>
    <div class="chips">${[['{pais}', 'Por país'], ['{decada}', 'Por década'], ['{decada}/{pais}', 'Década e país'], ['{diretor}', 'Por diretor'], ['{genero}', 'Por gênero'], ['', 'Tudo junto, sem divisão']].map(([v, n]) =>
      `<span class="chip ${s.estrutura === v ? 'on' : ''}" data-estr="${esc(v)}">${n}</span>`).join('')}</div>
    <p class="exemplo">Exemplo: <code>${esc(exemploEstrutura())}</code></p>
    <p style="color:var(--mute);font-size:13px">Dá para mudar depois na aba Organizar, que também reorganiza os filmes que já estão lá.</p>`},
  {t: 'Idiomas', h: () => `<div class="campo"><label>Idiomas de legenda que você aceita</label>
      <div class="idiomas">${s.aceitos.map((c, i) => `<span class="chip on" data-tira="${c}"><b>${i + 1}</b>${esc(cfg.nomes_idiomas[c] || c)}<i>×</i></span>`).join('')}</div>
      <select id="asAdd"><option value="">+ Adicionar idioma</option>${Object.entries(cfg.nomes_idiomas).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).filter(([c]) => !s.aceitos.includes(c)).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select>
      <small>Um filme com legenda num destes idiomas não aparece como pendência. O primeiro é o idioma para onde as traduções vão.</small></div>
    <div class="campo"><label>Idioma dos títulos dos filmes</label><div class="lin"><select data-k="idioma_titulos">${TITULOS.map(([v, n]) => `<option value="${v}" ${s.idioma_titulos === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <div class="campo"><label>Idioma dos pôsteres</label><div class="lin"><select data-k="idioma_posters">${POSTERS.map(([v, n]) => `<option value="${v}" ${s.idioma_posters === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <small>Quando não existir pôster nesse idioma, aparece o do idioma original.</small></div>
    <div class="campo"><label>De que país são os seus filmes nacionais?</label><div class="lin">${window.CCPaises ? window.CCPaises.campo(s.pais_nacional, 'data-pais') : ''}</div>
      <small>Os filmes desse país ficam em Nacionais e não entram nas checagens de legenda. Escolha “Nenhum” para conferir todos.</small></div>`},
  {t: 'Chaves dos serviços', h: () => `<p>As duas são grátis e ficam guardadas criptografadas ${mac ? 'no Keychain do Mac' : 'pelo Windows'}, só para o seu usuário.</p>
    ${chave('tmdb', 'TMDB', 'Pôster, diretor, país e identificação dos filmes. Crie a conta em themoviedb.org > Configurações > API e copie a “chave da API”.', 'tmdb')}${guia('tmdb')}
    ${chave('os_chave', 'OpenSubtitles: chave da API', 'Para buscar legendas. Crie a conta em opensubtitles.com > Perfil > API consumers > New consumer.', 'os')}${guia('os')}
    <div class="campo"><label>OpenSubtitles: usuário</label><div class="lin"><input type="text" data-k="os_usuario" value="${esc(s.os_usuario || '')}" autocomplete="off"></div></div>
    ${chave('os_senha', 'OpenSubtitles: senha', 'Com usuário e senha, a cota diária de downloads é maior.', '')}
    <div class="msg" id="asMsg"></div>`},
  {t: 'Tradutor de legendas', h: () => `<div class="motores">${MOTORES.map(([v, n, a]) => `<label class="motor ${s.tradutor === v ? 'on' : ''}"><input type="radio" name="asMotor" value="${v}" ${s.tradutor === v ? 'checked' : ''}>
      <span><b>${n}</b><small>${a}</small></span>${['claude_cli', 'codex_cli'].includes(v) ? `<button class="mini" data-teste="${v}">Testar</button>` : ''}</label>`).join('')}</div>
    <div id="asAzure" class="${s.tradutor === 'azure' ? '' : 'hide'}">${chave('azure', 'Azure: chave', 'Portal do Azure > seu recurso Translator > Chaves e ponto de extremidade.', 'azure')}${guia('azure')}
      <div class="campo"><label>Azure: região</label><div class="lin"><input type="text" data-k="azure_regiao" value="${esc(s.azure_regiao || '')}" placeholder="ex.: brazilsouth"></div></div></div>
    <div id="asApi">${s.tradutor === 'claude_api' ? chave('anthropic', 'Claude API: chave', '', 'claude_api') : ''}${s.tradutor === 'openai_api' ? chave('openai', 'OpenAI API: chave', '', 'openai_api') : ''}</div>
    <div class="msg" id="asMsg"></div>`},
  {t: 'Plex (opcional)', h: () => `<p>O Plex é o que mostra os filmes bonitos na TV, no celular e no navegador. Se você usa:</p>
    <ol><li>No Plex, vá em <b>Configurações > Gerenciar > Bibliotecas > Adicionar biblioteca</b>, escolha <b>Filmes</b>.</li>
      <li>Adicione a pasta <code>${esc(s.biblioteca || '')}</code>.</li>
      <li>Em <b>Configurações > Biblioteca</b>, ligue <b>Atualizar a biblioteca automaticamente</b>. Assim, todo filme que o Organizar colocar lá aparece sozinho.</li></ol>
    <p style="color:var(--mute);font-size:13px">O Plex reconhece as legendas que o app coloca ao lado do filme (como “Filme (2019).por.srt”).</p>`},
  {t: 'Tudo pronto', h: () => `<label class="chk"><input type="checkbox" id="asVigia" ${s.vigia_ativo ? 'checked' : ''}><span>Ligar a vigia da pasta Downloads<small>Os arquivos novos vão sozinhos para a Entrada. Só mexe no que chegar daqui para frente.</small></span></label>
    ${mac ? `<label class="chk"><input type="checkbox" id="asInicio" ${s.iniciar_com_windows ? 'checked' : ''}><span>Abrir em segundo plano quando o Mac ligar<small>Para a vigia funcionar mesmo com a janela fechada.</small></span></label>`
      : `<label class="chk"><input type="checkbox" id="asSempre" ${s.vigia_sempre ? 'checked' : ''}><span>Manter a vigia sempre ativa, mesmo com o Kinoglaz fechado<small>Um programa leve à parte, que liga junto com o Windows. O Kinoglaz em si não abre sozinho.</small></span></label>`}
    <label class="chk"><input type="checkbox" id="asLer" checked><span>Ler a biblioteca agora<small>Na primeira vez leva alguns minutos: o app busca pôster, diretor e país de cada filme.</small></span></label>
    <p>Cada aba tem um botão <b>Tutorial</b> que explica tudo, com dicas de uso.</p>`},
];

// falas da Ingrid em cada passo (expressão, texto)
const FALAS = [
  ['feliz', 'Oi! Eu sou a Ingrid, a lanterninha do Kinoglaz. Em uns cinco minutos eu deixo a sua biblioteca pronta.'],
  ['explicando', 'Primeiro, os bastidores. O que tem ✓ já está no lugar. Se aparecer Baixar, é só clicar que eu espero aqui. Dos tradutores, basta um.'],
  ['explicando', 'Agora, onde mora cada coisa. Já deixei sugestões. A Entrada é a sala de espera: os arquivos passam por ela e seguem para a biblioteca.'],
  ['pensando', 'Você baixa por torrent? Se sim, me diz onde o qBittorrent salva os filmes. Eu mostro o que ajustar lá, e o torrent continua semeando.'],
  ['pensando', 'Como você gosta de achar os seus filmes? Por país, por década, por diretor... Embaixo eu mostro como fica o caminho de um filme.'],
  ['explicando', 'Em que idiomas você aceita legenda? O primeiro da lista é o favorito: é para ele que eu traduzo quando faltar. E me diga de que país são os seus filmes nacionais: esses eu não confiro.'],
  ['atenta', 'Hora das chaves. As duas são grátis, e eu mostro o caminho para criar cada uma. Aperte Testar, que eu confiro na hora.'],
  ['explicando', 'Quem vai traduzir as suas legendas? Se você já assina o Claude ou o ChatGPT, dá para usar a assinatura. Se não, o Azure tem um plano grátis.'],
  ['feliz', 'Tem Plex na TV? Então vale um minutinho: o filme organizado aparece sozinho no sofá. Se não usa, pode pular sem culpa.'],
  ['comemorando', 'Pronto, as luzes já vão apagar! Se tiver dúvida, o botão Tutorial de cada aba me chama de volta. Bom filme!'],
];
function falaIngrid(){
  if (!window.Ingrid || !window.Ingrid.ativa()) return '';
  const [e, f] = FALAS[passo] || FALAS[0];
  const img = passo === 0 ? '<img class="ing-corpo-img" src="/web/ingrid/corpo.webp" alt="Ingrid">' : window.Ingrid.avatar(e, 'grande');
  return `<div class="as-ing">${img}<div class="ing-fala balao"><b>Ingrid</b>${f}</div></div>`;
}

function exemploEstrutura(){
  const sep = mac ? '/' : '\\';
  const v = {'{pais}': 'Czechoslovakia', '{decada}': '1960s', '{diretor}': 'Věra Chytilová', '{genero}': 'Comédia', '{ano}': '1966'};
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
  const origens = [{pasta: (s.entrada || '') + (mac ? '/' : '\\') + 'Vídeos', modo: 'mover'}];
  if (s.usaTorrent && s.torrents) origens.push({pasta: s.torrents, modo: 'link'});
  d.organizar_origens = origens;
  if (fim){ d.configurado = true; d.vigia_ativo = s.vigia_ativo; d.vigia_sempre = s.vigia_sempre; if (mac) d.iniciar_com_windows = s.iniciar_com_windows; }
  cfg = await api('/api/config', d);
  s.segredos = {};
}
function desenhar(){
  let j = $('#assistente');
  if (!j){ j = document.createElement('div'); j.id = 'assistente'; j.className = 'fundo'; document.body.appendChild(j); j.addEventListener('click', clique); j.addEventListener('change', mudou); }
  const p = PASSOS[passo];
  j.innerHTML = `<div class="ficha assist"><div class="as-top"><span>Configuração inicial · ${passo + 1} de ${PASSOS.length}</span>
      <div class="as-barra"><i style="width:${(passo + 1) / PASSOS.length * 100}%"></i></div><button class="mini" data-as="pular">${passo === PASSOS.length - 1 ? 'Fechar' : 'Pular por agora'}</button></div>
    ${falaIngrid()}<h2>${p.t}</h2><div class="as-corpo">${p.h()}</div>
    <div class="lin as-bts">${passo ? '<button class="mini" data-as="voltar">Voltar</button>' : ''}<span style="flex:1"></span>
      <button class="btn2 forte" data-as="seguir">${passo === 0 ? 'Começar' : passo === PASSOS.length - 1 ? 'Concluir' : 'Próximo'}</button></div></div>`;
}
async function clique(e){
  const b = e.target.closest('[data-as], [data-pasta], [data-estr], [data-teste], [data-tira]'); if (!b) return;
  if (b.dataset.pasta){ lerTela(); const r = await api('/api/escolher', {tipo: 'pasta', inicial: s[b.dataset.pasta] || ''}); const c = (r.caminhos || [])[0]; if (c){ s[b.dataset.pasta] = c; desenhar(); } return; }
  if (b.dataset.estr != null){ lerTela(); s.estrutura = b.dataset.estr; return desenhar(); }
  if (b.dataset.tira){ lerTela(); if (s.aceitos.length > 1) s.aceitos = s.aceitos.filter(c => c !== b.dataset.tira); return desenhar(); }
  if (b.dataset.teste){
    e.preventDefault(); await salvar(false);
    const m = $('#asMsg') || b.closest('.as-corpo').appendChild(Object.assign(document.createElement('div'), {className: 'msg', id: 'asMsg'}));
    m.textContent = 'Testando…'; m.className = 'msg';
    const r = await api('/api/testar', {servico: b.dataset.teste}); m.textContent = r.msg; m.className = 'msg ' + (r.ok ? 'ok' : 'err'); return;
  }
  const a = b.dataset.as;
  if (a === 'pular'){ lerTela(); $('#assistente').remove(); return; }
  if (a === 'voltar'){ lerTela(); passo--; return desenhar(); }
  if (a === 'seguir'){
    if (passo > 0) await salvar(passo === PASSOS.length - 1);
    if (passo === PASSOS.length - 1){
      const ler = $('#asLer') && $('#asLer').checked;
      $('#assistente').remove();
      if (ler) await api('/api/biblioteca/ler', {});
      window.CC.mostrar('biblioteca'); return;
    }
    passo++; if (PASSOS[passo].t === 'Programas') await carregarProgs(); desenhar();
  }
}
function mudou(e){
  if (e.target.id === 'asAdd' && e.target.value){ lerTela(); s.aceitos.push(e.target.value); return desenhar(); }
  if (e.target.id === 'asTor' || e.target.name === 'asMotor'){ lerTela(); desenhar(); }
}
async function carregarProgs(){ try{ progs = (await api('/api/programas')).programas; } catch(_){ progs = []; } }
async function abrir(){
  cfg = await api('/api/config');
  const torr = (cfg.organizar_origens || []).find(o => o.modo === 'link');
  s = {biblioteca: cfg.biblioteca, entrada: cfg.entrada, vigiar: cfg.vigiar, legendas: cfg.legendas, os_usuario: cfg.os_usuario,
    tradutor: cfg.tradutor, azure_regiao: cfg.azure_regiao, idioma_titulos: cfg.idioma_titulos || 'en', idioma_posters: cfg.idioma_posters || 'original', aceitos: [...cfg.idiomas_aceitos],
    estrutura: cfg.estrutura ?? '{pais}', usaTorrent: !!torr, torrents: torr ? torr.pasta : '', vigia_ativo: cfg.vigia_ativo,
    iniciar_com_windows: !!cfg.atalho_inicio, vigia_sempre: cfg.vigia_sempre !== false, segredos: {}, pais_nacional: cfg.pais_nacional ?? 'BR'};
  passo = 0; await carregarProgs(); desenhar();
}
window.CCAssistente = abrir;
window.CCGuia = guia;
const pedido = new URLSearchParams(location.search).get('assistente');
if (pedido != null) abrir().then(async () => { passo = Math.max(0, Math.min(PASSOS.length - 1, +pedido || 0)); if (PASSOS[passo].t === 'Programas') await carregarProgs(); desenhar(); });
else api('/api/config').then(c => { if (c && c.configurado === false) abrir(); }).catch(() => {});
})();
// ?vista=biblioteca abre direto numa aba (útil para prints e atalhos)
{ const v = new URLSearchParams(location.search).get('vista'); if (v && window.CC && window.CC.mostrar) setTimeout(() => window.CC.mostrar(v), 300); }
