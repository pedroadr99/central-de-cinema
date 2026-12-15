// Tutorial de cada aba: uma sequência de balões, começando pela visão geral, depois cada bloco, e no fim as recomendações de uso.
(() => {
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const dica = (t, x) => ({dica: true, titulo: t, texto: x});

const SYNC_CENARIOS = [
  dica('Qual método usar para sincronizar', `<ul>
    <li><b>Legenda baixada que “bate com o arquivo”</b>: quase sempre já está certa. Verificar leva segundos.</li>
    <li><b>Atrasada ou adiantada por igual, ou de outra velocidade</b> (23,976 × 25 quadros): o <b>ffsubsync</b> resolve.</li>
    <li><b>Começa certa e desanda no meio</b> (cena cortada, outra edição do filme): o <b>alass</b>, que corrige por trechos.</li>
    <li><b>Nada deu certo, ou o áudio tem muita música e pouca fala</b>: Whisper como referência. É o mais preciso, mas demora mais ou menos o tempo do filme.</li>
    <li><b>Último recurso</b>: abrir no Subtitle Edit e ajustar à mão.</li></ul>`),
  dica('Filme sem legenda em lugar nenhum', `Se o filme não tem legenda nem no OpenSubtitles (um soviético raro, por exemplo), o Whisper vai ter que rodar de qualquer jeito.
    Então rode <b>Legendar filme</b> direto: ele transcreve e já traduz. A legenda feita pelo Whisper já nasce sincronizada, e a transcrição fica guardada:
    se um dia aparecer uma legenda melhor, a sincronia pelo Whisper usa essa transcrição e não precisa rodar de novo.`),
];
const FLUXO = dica('O caminho de um filme novo', `<ol>
  <li>O download cai em Downloads e a <b>Entrada</b> separa sozinha.</li>
  <li>Em <b>Organizar</b>, o app identifica o filme, dá o nome certo e põe na pasta da biblioteca.</li>
  <li>Na <b>Biblioteca</b>, o carrossel no topo mostra os filmes que precisam de você.</li>
  <li><b>Buscar no OpenSubtitles</b> procura pelo código do filme e pela impressão digital do arquivo, então acha mesmo com título estrangeiro.</li>
  <li><b>Verificar</b> compara com o áudio e já corrige a sincronia.</li>
  <li>Só tem legenda no idioma original? <b>Traduzir</b>. Não tem nada? <b>Legendar</b> com o Whisper.</li></ol>`);
const TRADUTORES = dica('Qual tradutor usar', `As opções <b>pela sua assinatura</b> (Claude e ChatGPT) não custam nada além do plano que você já paga e entendem o contexto do filme, então costumam ficar mais naturais.
  O <b>Azure</b> é grátis até 2 milhões de caracteres por mês (uns 70 filmes) e é bom como reserva. As <b>APIs pagas</b> cobram por uso. Os tempos das falas nunca saem do PC: só o texto vai para o tradutor.`);

const PASSOS = {
  biblioteca: [
    {titulo: 'Biblioteca', texto: 'Todos os filmes de D:\\FILMES, com pôster, diretor e país vindos do TMDB, e a situação das legendas de cada um. Clique num pôster para abrir a ficha do filme.'},
    {sel: '.faixa .palco', titulo: 'Filmes que precisam de você', texto: 'Os pôsteres no topo são os filmes com algo faltando, um ao lado do outro. Passe com as setas, arrastando, com a rodinha do mouse ou com ← e →. Clique no pôster do meio: embaixo aparece o que falta e os botões que resolvem. “Ignorar pendência” é para o que não precisa de legenda: o filme sai do carrossel e fica em Ignorados. Quando não falta nada, o carrossel some.'},
    {sel: '#bLer', titulo: 'Ler biblioteca', texto: 'Relê as pastas. Faça depois de mexer em arquivos fora do app. A primeira leitura demora alguns minutos; as próximas são rápidas.'},
    {sel: '[data-bloco="pendencias"]', titulo: 'Pendências', texto: 'Quantos filmes estão em cada situação. Clique numa delas para filtrar: aparecem botões para resolver todos de uma vez (verificar, buscar legendas, traduzir, transcrever). Os filmes nacionais (do país escolhido em Configurações) ficam fora das checagens.'},
    {sel: '[data-bloco="visoes"]', titulo: 'Visões salvas', texto: 'Guarde uma combinação de filtros com um nome (por exemplo “Soviéticos sem legenda”) para voltar a ela com um clique.'},
    {sel: '[data-bloco="filtros"]', titulo: 'Filtros', texto: 'Diretor, país, década, gênero, idioma original, qualidade e legenda na imagem. A busca acha o filme por qualquer título (inglês, português ou original).'},
    {sel: '[data-bloco="grade"]', titulo: 'Os filmes', texto: 'O aviso embaixo do pôster aparece só quando falta algo. Na ficha você busca legendas, verifica a sincronia, traduz, corrige a correspondência com o TMDB e troca o pôster.'},
    FLUXO, ...SYNC_CENARIOS,
  ],
  entrada: [
    {titulo: 'Entrada', texto: 'A vigia da pasta Downloads. Tudo que chega (vídeo, legenda, .torrent) vai sozinho para D:\\Entrada, separado por tipo, para a pasta Downloads não virar bagunça.'},
    {sel: '[data-bloco="ent-liga"]', titulo: 'Ligar e desligar', texto: 'Ligada, ela só mexe em arquivos novos e espera o download terminar. Com ela ligada o app continua rodando em segundo plano quando você fecha a janela.'},
    {sel: '[data-bloco="ent-antigos"]', titulo: 'Arquivos antigos', texto: 'O que já estava em Downloads antes de você ligar a vigia. Abra a lista e escolha o que mover.'},
    {sel: '.pastas3', titulo: 'O que está na Entrada', texto: 'Os vídeos daqui aparecem em Organizar, prontos para ir para a biblioteca. As legendas soltas também: vão para junto do filme certo.'},
    {sel: '[data-bloco="ent-movs"]', titulo: 'Últimos movimentos', texto: 'Tudo que a vigia moveu. Se algo não devia ter saído de Downloads, devolva com um clique.'},
    dica('Dica', 'Deixe a vigia ligada e “Abrir com o Windows” marcado em Configurações. Assim nada fica perdido em Downloads, mesmo com o painel fechado.'),
  ],
  organizar: [
    {titulo: 'Organizar', texto: 'O que o FileBot fazia, agora dentro do app: identifica cada filme que chegou, dá o nome no padrão da sua biblioteca e coloca na pasta certa. Nada se move sem você confirmar, e tudo pode ser desfeito.'},
    {sel: '[data-oa="identificar"]', titulo: 'Procurar filmes novos', texto: 'Olha a Entrada e as outras pastas de origem. Identifica pelo código do TMDB no nome, pela impressão digital do arquivo (OpenSubtitles) e pelo nome e ano.'},
    {sel: '[data-bloco="org-novos"]', titulo: 'Filmes novos', texto: '“Certo” e “provável” já vêm marcados. “Conferir” vem desmarcado: veja se é o filme certo ou clique em “Não é este” e escolha na busca do TMDB. Cada um mostra para onde vai e quais legendas leva junto.'},
    {sel: '[data-bloco="org-estrutura"]', titulo: 'Estrutura de pastas', texto: 'Como a biblioteca é dividida: por país (o seu formato atual), década, diretor, gênero... A prévia mostra o resultado com filmes seus enquanto você digita.'},
    {sel: '[data-bloco="org-reorg"]', titulo: 'Reorganizar a biblioteca', texto: 'Aplica a estrutura aos filmes que já estão lá. Mostra a lista do que mudaria antes de mover. As sincronias verificadas e as correções vão junto.'},
    {sel: '[data-bloco="org-origens"]', titulo: 'De onde vêm os filmes', texto: 'Pastas que o organizador olha. Para a pasta de torrents use “Criar link”: o filme aparece na biblioteca sem sair do lugar, e o torrent continua semeando sem ocupar espaço a mais.'},
    {sel: '[data-bloco="org-hist"]', titulo: 'Histórico', texto: 'Cada vez que você organiza vira um lote. “Desfazer” devolve tudo para onde estava.'},
    dica('Dica', 'Depois de organizar, o Plex acha o filme na próxima varredura. Se um filme ficou com a correspondência errada, corrija na ficha da Biblioteca: o app guarda a correção e, em “Reorganizar”, acerta o código na pasta.'),
  ],
  legendar: [
    {titulo: 'Legendar filme', texto: 'Para filme sem legenda nenhuma: o Whisper ouve o áudio e escreve a legenda no idioma falado, usando a placa de vídeo. Depois, se você quiser, o tradutor passa para o português.'},
    {sel: '#arquivos', titulo: 'Filmes', texto: 'Escolha um ou mais filmes. Cada um vira uma tarefa na Fila, uma depois da outra.'},
    {sel: '#idioma', titulo: 'Idioma falado', texto: 'Começa vazio e é preenchido sozinho quando você escolhe o filme (pelo TMDB ou pela faixa de áudio). Informar o idioma deixa o Whisper mais preciso; vazio, ele detecta.'},
    {sel: '#traduzirJunto', titulo: 'Só transcrever ou também traduzir', texto: 'Desmarcado, o app só transcreve no idioma original. A transcrição fica guardada e serve depois para sincronizar qualquer legenda desse filme.'},
    {sel: '#motor', titulo: 'Tradutor', texto: 'Qual serviço traduz. O padrão vem de Configurações.'},
    {sel: '#g-copiar', titulo: 'Ao lado do filme', texto: 'Copia a legenda traduzida para a pasta do filme como “.por.srt”, que o Plex reconhece. Nunca sobrescreve.'},
    {sel: '.fila', titulo: 'Fila', texto: 'Acompanhe aqui. O Whisper leva mais ou menos o tempo do filme; dá para cancelar e tentar de novo.'},
    SYNC_CENARIOS[1], TRADUTORES,
  ],
  traduzir: [
    {titulo: 'Traduzir .srt', texto: 'Para quando você já tem uma legenda em outro idioma (inglês, russo...) e quer em português.'},
    {sel: '#arquivos', titulo: 'Legendas', texto: 'Uma ou mais legendas .srt. A tradução sai ao lado de cada uma, como “nome.ptbr.srt”.'},
    {sel: '#motor', titulo: 'Tradutor', texto: 'Qual serviço traduz.'},
    {sel: '#origem', titulo: 'Idiomas', texto: 'O idioma da legenda (vazio = detectar) e para qual idioma traduzir.'},
    TRADUTORES,
    dica('Dica', 'Para filmes que já estão na Biblioteca é mais fácil pela ficha do filme: “Traduzir para Português” já coloca o resultado na pasta com o nome certo.'),
  ],
  sincronizar: [
    {titulo: 'Sincronizar legenda', texto: 'Acerta o tempo de uma legenda pelo áudio do filme. Aqui cada método gera um arquivo separado para você comparar; na Biblioteca, “Verificar” escolhe sozinho e já corrige.'},
    {sel: '#syVideo', titulo: 'Filme', texto: 'O arquivo do filme. O idioma falado é preenchido sozinho.'},
    {sel: '#syLegs', titulo: 'Legendas', texto: 'Uma ou mais legendas do mesmo filme.'},
    {sel: '#syFf', titulo: 'ffsubsync', texto: 'Desloca a legenda inteira e acerta a velocidade. Resolve atraso fixo e diferença de quadros por segundo.'},
    {sel: '#syAl', titulo: 'alass', texto: 'Corrige por trechos: resolve legendas que desandam no meio do filme.'},
    {sel: '#syWh', titulo: 'Whisper como referência', texto: 'Compara com a transcrição do Whisper em vez do som. O mais preciso e o mais demorado. Se o filme já foi transcrito antes, usa a transcrição guardada.'},
    ...SYNC_CENARIOS,
  ],
  baixar: [
    {titulo: 'Baixar vídeo', texto: 'Baixa vídeos do YouTube, Vimeo e da maioria dos sites, com o yt-dlp.'},
    {sel: '#url', titulo: 'Links', texto: 'Um por linha. Se for playlist, marque a opção abaixo.'},
    {sel: '#pasta', titulo: 'Salvar em', texto: 'Com a vigia da Entrada ligada, o padrão já é a Entrada.'},
    {sel: '#formato', titulo: 'Qualidade', texto: 'O app prefere MP4, que toca em qualquer lugar e no Plex.'},
    dica('Dica', 'Se um site parar de funcionar, atualize o yt-dlp na aba Ferramentas: os sites mudam com frequência.'),
  ],
  ferramentas: [
    {titulo: 'Ferramentas', texto: 'Os programas que o app usa por baixo (yt-dlp, FFmpeg, Whisper...) e as versões de cada um.'},
    {sel: '#ferr', titulo: 'Versões', texto: 'Quando aparece uma versão nova, o botão Atualizar baixa do site oficial.'},
    {sel: '#atuTudo', titulo: 'Atualizar tudo', texto: 'Atualiza tudo de uma vez. O Whisper é atualizado sem mexer no motor da placa de vídeo.'},
  ],
  config: [
    {titulo: 'Configurações', texto: 'Pastas, idiomas, chaves dos serviços e tradutor. As chaves ficam criptografadas pelo Windows, só para o seu usuário.'},
    {sel: '[data-bloco="cfg-pastas"]', titulo: 'Pastas', texto: 'Onde ficam a biblioteca, a Entrada e a pasta que a vigia olha.'},
    {sel: '[data-bloco="cfg-idiomas"]', titulo: 'Idiomas aceitos', texto: 'Um filme com legenda num destes idiomas não aparece como pendência. O primeiro é para onde as traduções vão.'},
    {sel: '[data-bloco="cfg-chaves"]', titulo: 'Chaves', texto: 'TMDB (pôsteres e dados dos filmes) e OpenSubtitles (legendas). Os pontinhos mostram que a chave já está guardada; para trocar, cole a nova.'},
    {sel: '[data-bloco="cfg-titulos"]', titulo: 'Títulos', texto: 'Em que idioma os títulos aparecem na Biblioteca.'},
    {sel: '[data-bloco="cfg-tradutor"]', titulo: 'Tradutor', texto: 'O tradutor padrão, o teste de cada um e o modelo de IA.'},
    TRADUTORES,
  ],
};

let passos = [], i = 0;
function visivel(n){ return n && n.offsetParent !== null && n.getBoundingClientRect().height > 0; }
function alvo(p){
  if (!p.sel) return null;
  let n = document.querySelector(p.sel);
  if (n && n.matches('input[type=checkbox]')) n = n.closest('label') || n;
  return visivel(n) ? n : null;
}
function fechar(){ ['tutFundo', 'tutBalao'].forEach(id => { const n = document.getElementById(id); if (n) n.remove(); }); document.removeEventListener('keydown', tecla); }
function tecla(e){ if (e.key === 'Escape') fechar(); if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); }
function ir(d){ i = Math.max(0, Math.min(passos.length - 1, i + d)); mostrar(); }
function mostrar(){
  const p = passos[i], n = alvo(p);
  let fundo = $('#tutFundo'), bal = $('#tutBalao');
  if (!fundo){ fundo = document.createElement('div'); fundo.id = 'tutFundo'; document.body.appendChild(fundo); fundo.onclick = fechar; }
  if (!bal){ bal = document.createElement('div'); bal.id = 'tutBalao'; document.body.appendChild(bal);
    bal.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'x') fechar(); else if (b.dataset.t === '+' && i === passos.length - 1) fechar(); else ir(b.dataset.t === '+' ? 1 : -1); }; }
  const ing = window.Ingrid && window.Ingrid.ativa();
  const expr = i === 0 ? 'feliz' : i === passos.length - 1 ? 'comemorando' : p.dica ? 'pensando' : 'explicando';
  bal.className = (p.dica ? 'dica' : '') + (ing ? ' com-ing' : '');
  bal.innerHTML = (ing ? `<div class="ing-lado">${window.Ingrid.avatar(expr)}</div><div class="ing-corpo">` : '') + `<div class="tt">${ing ? '' : p.dica ? '💡 ' : ''}${esc(p.titulo)}<span>${ing ? 'Ingrid · ' : ''}${i + 1} de ${passos.length}</span></div>
    <div class="tx">${p.dica ? p.texto : esc(p.texto)}</div>
    <div class="tb"><button data-t="x" class="mini">Fechar</button><span style="flex:1"></span>
      ${i ? '<button data-t="-" class="mini">Anterior</button>' : ''}<button data-t="+" class="btn2 forte">${i === passos.length - 1 ? 'Concluir' : 'Próximo'}</button></div>` + (ing ? '</div>' : '');
  if (n){
    n.scrollIntoView({block: 'center', behavior: 'instant'});
    const r = n.getBoundingClientRect(), m = 6;
    Object.assign(fundo.style, {left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + 2 * m + 'px', height: r.height + 2 * m + 'px'});
    fundo.className = 'foco';
    const bw = Math.min(ing ? Math.max(440, Math.min(innerWidth * .34, 660)) : 380, innerWidth - 24), bh = bal.offsetHeight;
    let top = r.bottom + 14, left = Math.min(Math.max(12, r.left), innerWidth - bw - 12);
    if (top + bh > innerHeight - 12) top = Math.max(12, r.top - bh - 14);
    if (top < 12 || (top + bh > r.top && top < r.bottom)){ top = Math.max(12, Math.min(innerHeight - bh - 12, r.top)); left = r.right + 14 + bw < innerWidth ? r.right + 14 : Math.max(12, r.left - bw - 14); }
    Object.assign(bal.style, {top: top + 'px', left: left + 'px', width: bw + 'px', transform: ''});
  } else {
    fundo.className = 'geral'; fundo.removeAttribute('style');
    Object.assign(bal.style, {top: '50%', left: '50%', width: Math.min(ing ? Math.max(480, Math.min(innerWidth * .38, 720)) : 460, innerWidth - 24) + 'px', transform: 'translate(-50%,-50%)'});
  }
}
function iniciar(){
  const v = window.CC.vista;
  passos = (PASSOS[v] || [{titulo: 'Tutorial', texto: 'Esta aba ainda não tem tutorial.'}]).filter(p => !p.sel || alvo(p));
  i = 0; fechar(); document.addEventListener('keydown', tecla); mostrar();
}
const bt = document.createElement('button');
bt.className = 'ghost'; bt.id = 'tutorial'; bt.textContent = 'Tutorial'; bt.title = 'Explica cada parte desta aba, com dicas de uso';
$('header').appendChild(bt);
bt.onclick = iniciar;
addEventListener('resize', () => { if ($('#tutBalao')) mostrar(); });
// ?tutorial=N abre o tutorial da aba já no passo N (útil para prints)
{ const n = new URLSearchParams(location.search).get('tutorial'); if (n != null) setTimeout(() => { iniciar(); i = Math.min(passos.length - 1, +n || 0); mostrar(); }, 900); }
})();
