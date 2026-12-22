# Histórico de versões

Todas as mudanças de cada versão publicada do Kinoglaz (antes Central de Cinema), da mais nova para a mais antiga.
Os instaladores de cada versão ficam na página [Releases](https://github.com/pedroadr99/central-de-cinema/releases).
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e a numeração segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [2.4.13] - 2026-12-22

Esta versão faz o que você abre pelo Kinoglaz aparecer na frente.

- **Correção**: no Windows, ao buscar um filme num site, como o RuTracker, o navegador abre na frente do Kinoglaz, e não mais atrás. O mesmo vale para os outros sites, as pastas e os programas abertos pelo app.

## [2.4.12] - 2026-12-21

Esta versão mantém você no mesmo lugar da página ao salvar.

- **Correção**: em Configurações, clicar em Salvar não leva mais a página para cima. No Organizar, salvar as pastas não fecha mais o Avançado.
- **Botões de salvar**: em Configurações e no Organizar, o próprio botão mostra "Salvando…" e depois "Salvo". Se algo falhar, o app avisa.

## [2.4.11] - 2026-12-21

Esta versão corrige a entrada do carrossel de Minhas Listas.

- **Correção**: ao abrir Minhas Listas, os nomes dos filmes não saem mais voando do centro para os lados. Só o filme do meio mostra o nome, como deve ser.

## [2.4.10] - 2026-12-20

Esta versão deixa as Minhas Listas fluidas de novo.

- **Desempenho**: em Minhas Listas, rolar a página e mover o carrossel não engasgam mais em listas grandes. O carrossel mantinha todos os pôsteres da lista ativos na placa de vídeo; agora ficam só os que aparecem e os vizinhos.

## [2.4.9] - 2026-12-20

Esta versão veste a Ingrid de acordo com o tema.

- **Ingrid**: cada tema tem agora o seu figurino, em todas as expressões e no retrato de corpo inteiro da configuração inicial: Clássica (Cinema, Cinema Claro, Escuro e Claro), Giallo, Mosfilm, Neon, Noir, The Swan, Technicolor, The Black Lodge e Budapeste. Ao trocar o tema, ela troca de roupa junto. O círculo do avatar ganhou um fundo nas cores do tema.

## [2.4.8] - 2026-12-20

Esta versão iguala a entrada do carrossel nas duas abas da Biblioteca.

- **Carrossel**: em Minhas Listas, os pôsteres agora aparecem com o mesmo fade suave de Meus filmes, em vez de surgirem de uma vez.

## [2.4.7] - 2026-12-20

Esta versão deixa a entrada do carrossel mais calma.

- **Carrossel**: ao aparecer, os pôsteres surgem do centro para as bordas, aos poucos, com fade e crescendo levemente. O tempo total é o mesmo com poucos ou muitos filmes, e os pôsteres das pontas também entram por último, em vez de já estarem lá. Vale para Meus filmes e Minhas Listas.

## [2.4.6] - 2026-12-20

Esta versão acerta a entrada do carrossel das Minhas Listas e arruma o cabeçalho da aba.

- **Carrossel das Minhas Listas**: surge como o de Meus filmes. Cada pôster só é carregado quando entra na tela e aparece aos poucos, em vez de todos estourarem de uma vez.
- **Importar de novo**: saiu da barra de filtros e virou um link ao lado da data da importação, no cabeçalho das Minhas Listas.

## [2.4.5] - 2026-12-20

Esta versão traz filtros e ordenação nas Minhas Listas e deixa as animações mais leves.

- **Minhas Listas**: filtros de diretor, país, década, gênero e idioma, como em Meus filmes, e ordenação pela ordem da lista, pelos adicionados por último, por título, ano ou país. O carrossel e os contadores de Tenho e Assistido seguem os filtros e a busca.
- **Carrossel**: ao aparecer, os pôsteres se abrem em leque, também nas Minhas Listas.
- **Seletor Meus filmes / Minhas Listas**: a pílula desliza sem engasgar ao trocar de aba.
- **Troca de tema**: clicar, rolar ou usar o teclado durante a tinta termina a animação na hora, e o clique vale no tema novo.
- **Organizar e Plex**: o conteúdo ocupa a largura toda da tela, como na Biblioteca.

## [2.4.4] - 2026-12-20

Esta versão leva o carrossel para as Minhas Listas.

- **Minhas Listas**: um carrossel no topo mostra os filmes da lista escolhida que você ainda não tem na biblioteca. Ele muda junto com a lista, guarda o filme do meio de cada lista, e o pôster do meio abre a ficha para buscar o filme.

## [2.4.3] - 2026-12-20

Esta versão traz correções de acabamento pedidas depois da 2.4.2.

- **Configuração inicial**: ao escolher um tema, a marcação passa para o tema clicado (antes ficava um clique atrás).
- **Configurações**: clicar em Salvar mantém a página onde ela estava, sem pular para o Tradutor de legendas.
- **Plex**: os botões "Capas com bandeira" e "Nova coleção" têm a mesma altura.
- **Mosfilm**: os seletores de abas têm mais contraste, com trilho escuro e a opção escolhida em creme.

## [2.4.2] - 2026-12-20

Esta versão deixa o carrossel de pendências maior e traz um campo de observações na ficha do filme.

- **Pendências**: os pôsteres do carrossel cresceram (o do meio passou de 220 para 250 px), todos os filmes com pendência ficam no carrossel, sem o limite de 4 de cada lado, e os das pontas somem aos poucos num fade nas laterais.
- **Ficha do filme**: novo campo Observações, para anotar o que quiser sobre o filme, como o motivo de uma pendência ignorada. Ele salva sozinho enquanto você digita.

## [2.4.1] - 2026-12-20

Esta versão traz as correções pedidas depois da 2.4.0: atalhos num lugar só, pendências resolvidas na ficha e acabamento.

- **Atalhos**: Sites de busca e Abrir viraram uma seção só nas Configurações. Programas (escolhidos pelo .exe), Letterboxd e sites ficam na mesma lista, com ordem e "Mostrar em Abrir", e as mudanças só valem ao clicar em Salvar. Os logos são coloridos, baixados do serviço de ícones do Google ou do próprio site, e qBittorrent, Subtitle Edit e Letterboxd também podem ser editados.
- **Minhas Listas**: os botões de busca usam a cor de destaque do tema, e a escolha de cor por site saiu.
- **Pendências**: clicar no pôster do meio abre a ficha do filme, e a ficha mostra a tarefa dele na fila com uma barra de andamento.
- **Temas**: a tinta tem borda ondulada, como líquido, e desacelera no fim. A prévia ao passar o mouse na lista de temas saiu. As imagens e fontes dos temas ficam prontas desde a abertura, então o logo do Mosfilm troca sem atraso.
- **Busca**: a Biblioteca e as Minhas Listas têm um histórico de buscas no visual do tema, com "Limpar histórico", no lugar da lista do navegador.
- **Ingrid**: o menu e a conversa abrem como balão, e os avisos somem em 10 segundos, com uma barrinha do tempo que pausa com o mouse em cima.
- **Legendas**: as listas de idioma mostram o nome por extenso, e a frase sobre o Whisper em Ferramentas ficou mais clara.
- **Correções**: o botão Salvar das Configurações volta a salvar, o índice das Configurações deixa folga acima da seção e o texto dos botões Escolher fica centralizado.

## [2.4.0] - 2026-12-19

Esta versão traz os sites de busca cadastráveis, a troca de tema como tinta e as melhorias da revisão de design.

- **Sites de busca**: em Configurações e na configuração inicial você cadastra os sites onde procura filmes, com nome, cor, endereço de busca e o título que funciona melhor em cada um (título ou título original, com ou sem ano). O logo vem do próprio site, pelo botão Atualizar logo, ou de uma imagem do computador; sem logo, aparece a inicial na cor do site. bitsearch e RuTracker já vêm cadastrados.
- **Abrir**: em Configurações você escolhe quais programas e sites aparecem no canto da tela e em que ordem.
- **Minhas Listas**: a aba Letterboxd passa a se chamar Minhas Listas. Os botões de busca são os sites cadastrados, cada um na sua cor, e saiu o Abrir na biblioteca (clicar no pôster já abre a ficha). Os selos viram Assistido e Ainda não assisti.
- **Ficha do filme**: o botão em destaque é o que resolve a pendência do filme (Verificar, Usar a corrigida, Traduzir ou Buscar). O teclado fica preso na ficha aberta e volta ao pôster ao fechar, e o pôster não some mais do cartão durante a animação.
- **Organizar**: a Entrada é lida sozinha ao abrir a aba. Quando nada é identificado, a tela diz quando foi a última procura e quais vídeos não pareciam filmes.
- **Países**: aparecem no idioma do app nos cartões, na ficha, no carrossel e no filtro (União Soviética em vez de USSR). Nova opção Países nas pastas, na Estrutura de pastas, para deixar as pastas em português; o Reorganizar a biblioteca mostra antes e renomeia as que já existem, com Desfazer.
- **Biblioteca**: as contagens de Todos, Sem legenda e Conferir sincronia seguem a busca e os filtros. A rodinha do mouse sobre o carrossel volta a rolar a página; para trocar de filme, use o gesto horizontal ou Shift com a rodinha.
- **Plex**: o botão Atualizar gira enquanto o Plex varre a biblioteca e mostra um aviso no fim.
- **Temas**: o tema novo se espalha como tinta a partir do clique (instantâneo com movimento reduzido). Logo alinhado no Mosfilm, amarelo mais legível sobre o vermelho do Mosfilm e status com cor própria no The Black Lodge.
- **Fila**: mais estreita nas abas da Oficina, com as etapas numa trilha fina de progresso.
- **Ferramentas**: o botão Atualizar some quando a ferramenta está em dia, e a versão do FFmpeg aparece limpa.
- **Textos**: Traduzir .srt virou Traduzir legenda, os métodos de sincronia dizem o que resolvem, a ficha do filme nacional diz que ele não precisa de legenda e o app se chama Kinoglaz em todas as mensagens.
- **Correções**: a Ingrid no canto não cobre mais o Desfazer, e o botão Escolher troca de texto ao mudar entre Legendar filme e Traduzir legenda.

## [2.3.0] - 2026-12-18

Esta versão fecha a série 2.2 (seletores no estilo do iPhone, aba Letterboxd, fichas com o pôster que voa, prévia dos temas, logotipo novo e a escolha do tema na configuração inicial) e troca o ícone do app.

- **Ícone do app**: o diafragma branco sobre um quadrado vermelho de cantos arredondados, na área de trabalho, na barra de tarefas, na janela, no instalador e na aba. Ele substitui o diafragma vermelho sem fundo da 2.2.4.

## [2.2.4] - 2026-12-18

- **Configuração inicial**: o primeiro passo agora é escolher o tema, porque ele define o visual do app e o figurino da Ingrid. Depois vem o idioma.
- **Logotipo novo**: o nome com o diafragma no lugar do O, em PNG de alta resolução. As letras e o diafragma seguem as cores de cada tema, e o Mosfilm mostra a versão em cirílico. O ícone do app e o da aba passam a ser o diafragma.
- **Ficha do filme**: o pôster pousa no lugar certo ao abrir, sem o pulo no fim da animação.
- **Configurações**: o índice do topo, quando gruda ao rolar, tem fundo de ponta a ponta e mais espaço antes do conteúdo.
- **Letterboxd**: o botão Importar de novo fica ao lado da busca.
- **Menu lateral**: saiu a frase "Tudo roda neste computador".

## [2.2.3] - 2026-12-18

- **Meus filmes / Letterboxd**: a troca entre as duas abas ficou fluida; a pílula do seletor não trava mais enquanto o Letterboxd carrega.
- **Filmes com pendência**: sumiu o retângulo escuro que sobrava embaixo dos pôsteres do carrossel (aparecia no The Black Lodge).
- **Configurações**: o índice do topo aparece limpo, sem faixa nem linha dupla; o fundo e a sombra só surgem quando ele gruda no alto ao rolar.
- **Logo**: as letras do nome ficaram mais espaçadas (Kinoglaz e Киноглаз).
- **Lista Abrir**: os logos dos sites e programas agora são de uma cor só e seguem a cor de cada tema.

## [2.2.2] - 2026-12-18

- **Ficha do filme**: ao fechar pelo ×, o pôster agora encolhe de volta para o cartão (antes repetia a animação de abrir), e o fechamento ficou mais leve e rápido.
- **Seletores**: o efeito de mola acontece nos dois sentidos (antes só ao voltar para Meus filmes) em todos os seletores, e Meus filmes / Letterboxd ficou na altura dos botões do topo, alinhado com o título.
- **The Swan**: a caixa dos números ficou mais larga; os números certos cabem sem a letra diminuir.

## [2.2.1] - 2026-12-18

- **Logo novo**: o símbolo de três pétalas, com o nome em letras próprias, no menu lateral e no ícone do app. As pétalas e o nome seguem as cores de cada tema; no Mosfilm o nome aparece em cirílico (КИНОГЛАЗ).

## [2.2.0] - 2026-12-18

- **Seletores no estilo do iPhone**: Meus filmes / Letterboxd (antes "Quero ver"), as situações da Biblioteca e o índice de Configurações viram um trilho com uma pílula que desliza até a opção escolhida e assenta com um leve efeito de mola. Em Configurações, a pílula acompanha a seção que está na tela, e a barra do índice não deixa mais aparecer nada por cima ao rolar.
- **Biblioteca**: Legendados e Nacionais saíram do menu (continuam em Todos) e o filtro de legenda na imagem saiu. Em "Filmes com pendência", o pôster sob o mouse cresce e acende, a rolagem ficou mais animada e a seção não tem mais fundo próprio.
- **Fichas**: abrir um filme faz o pôster sair do cartão e crescer até a ficha (e voltar ao fechar). As fichas da Biblioteca e do Letterboxd têm os mesmos botões, na mesma ordem, e **Minha atividade no Letterboxd** aparece em todas quando o export do Letterboxd foi importado.
- **Temas**: miniatura de cada tema (uma janelinha do app nas cores dele) e prévia ao passar o mouse: o app inteiro muda na hora e volta ao tirar o mouse. Escuro mais perto do preto, Cinema (Escuro) com bordô mais fechado e tons mais escuros, Mosfilm com o nome em cirílico (Киноглаз), "O Grande Hotel Budapeste" virou "Wes Anderson".
- **Listas suspensas** e seletor de tema com o mesmo visual. Os pop-ups se fecham um ao outro: abrir a Fila fecha a lista de temas, e o mesmo vale para o menu da Ingrid.
- **Fila**: a gaveta desliza mais suave e as tarefas entram uma depois da outra; em janela estreita, a página rola inteira (antes o formulário e a Fila dividiam a altura e cada um rolava num pedaço).
- **Tutorial**: barrinhas de progresso no alto, uma por passo, e o balão e o destaque deslizam de um passo para o outro.
- **Ingrid**: conversa só sobre o app e cinema (a opção Livre saiu). Antes de responder, ela consulta uma pasta só de leitura com todos os filmes, o manual do app, as configurações (sem as chaves) e a fila, e pode olhar a pasta da biblioteca. Já está pronta para o figurino de cada tema assim que as imagens chegarem.
- **Organizar**: saiu o "Criar link" para torrents que continuam semeando.
- **Mac**: textos próprios onde o Windows não se aplica (Finder, vigia dentro do app) e as legendas abrem no editor padrão do Mac.
- **Acabamento**: separadores "|" no lugar de "·", dicas com o visual do tema no lugar da caixinha preta do sistema, e texto centralizado nos botões de link (como os das chaves na configuração inicial).

## [2.1.1] - 2026-12-16

- **The Swan**: a caixa dos números não quebra mais a linha. O ">:", os números e o cursor de bloco ficam sempre numa linha só, com o cursor logo depois do último número; se o texto não couber, as letras diminuem.

## [2.1.0] - 2026-12-16

- **Quero ver revisado**:
  - a ficha abria outro filme. A causa: na comparação com a Biblioteca, títulos escritos só em outro alfabeto (chinês, russo, árabe...) viravam um texto vazio, e todo filme com título assim "batia" com qualquer outro do mesmo ano (Live Your Strength abria Hinterland, Come and See abria Phenomena). Isso fazia 84 filmes aparecerem como "Já tenho" sem ter. Agora só conta como "Já tenho" quando o código do TMDB é o mesmo;
  - o filme certo vem do próprio Letterboxd: o app lê a página de cada filme (pelo link do export) e pega o código do TMDB que o Letterboxd mostra, em vez de adivinhar pelo título. Quando a página não informa, o filme é achado por título e ano e ganha o selo **Conferir**. Suas correções manuais continuam valendo por cima;
  - a ficha usa o mesmo pôster e o mesmo título do cartão, e os dois seguem o idioma de títulos e de pôsteres das Configurações (antes a ficha vinha com título e pôster em português). Para os filmes que você já tem, o cartão mostra o título e o pôster da Biblioteca;
  - uma resposta atrasada do TMDB não cai mais na ficha de outro filme.
- **Temas**: a bolinha do botão de tema e as amostras na lista de temas têm 1, 2 ou 3 faixas, nas proporções de cada tema: The Swan preto e verde, The Black Lodge branco, preto e bordô, Mosfilm vermelho (80%) e amarelo, Noir preto, cinza e branco.
- **The Swan**: a caixa dos números parece um terminal antigo, com letras de pixel em verde fósforo, linhas de varredura e cursor de bloco piscando. Ao errar, o relógio mostra 108:00 parado por um instante e as plaquinhas giram mais rápido.

## [2.0.0] - 2026-12-16

A 2.0 fecha a fase 1: o app foi revisado aba por aba, com textos e tutoriais reescritos, a aba Entrada incorporada ao Organizar e a subaba Quero ver completa.

- **Quero ver**:
  - clicar em qualquer filme abre a ficha (pôster, sinopse, diretor, país), com **Ver no Letterboxd**, **Minha atividade no Letterboxd** (todas as suas reviews e registros do filme; precisa importar o export de novo uma vez) e os botões de busca;
  - **Corrigir correspondência** com o TMDB, como na Biblioteca. A correção fica guardada e vale nas próximas importações;
  - o casamento automático com o TMDB ficou mais rigoroso (título parecido e ano a no máximo 1 de distância) e é refeito uma vez: filmes de título curto como Days, River ou Phoenix não caem mais em outro filme;
  - lista suspensa no lugar dos botões de listas, filtros **Tenho / Não tenho** e **Vi / Não vi**, cartões alinhados e bitsearch e RuTracker do mesmo tamanho, lado a lado.
- **Aba Entrada incorporada**: o que está na pasta Entrada, os arquivos antigos de Downloads e os últimos movimentos (com Devolver para Downloads) agora ficam num bloco do **Organizar**. Ligar e desligar a vigia foi para **Configurações**.
- **Organizar**: "Arquivos novos - Filmes e Legendas" e botão **Abrir a pasta Entrada** no topo.
- **Configurações**: índice no topo para ir direto a cada seção, e a nova seção Vigia da pasta Downloads.
- **Biblioteca**: "Filmes com pendência" no lugar de "Filmes que precisam de você"; as subabas ficam abaixo dos botões do topo.
- **Listas suspensas** com o visual do app em todas as abas e temas (inclusive a sugestão de idioma em Legendar e Sincronizar).
- **Configuração inicial**: um **?** explica cada programa; qBittorrent e Plex deixam de ser opcionais; links para criar as contas e chaves do TMDB, OpenSubtitles e Azure; orientação para quem nunca organizou uma biblioteca; a pasta de legendas virou "Legendas de trabalho", com a explicação; o país nacional e o passo do Plex (como ver na TV) foram reescritos.
- **Tutoriais**: revisados em todas as abas. Os balões ficam presos ao elemento certo (antes alguns apareciam soltos no canto) e todos têm a mesma borda; o caminho da biblioteca e a estrutura de pastas aparecem como estão no seu app; Sincronizar e Baixar vídeo explicam melhor cada opção; Legendar tem texto próprio no Mac (chip da Apple); sem exemplos de filmes soviéticos.
- **Baixar vídeo**: as legendas baixadas seguem os seus idiomas aceitos (antes eram sempre português e inglês).
- **Temas**: no Giallo o sangue escorre pela borda entre o menu e o conteúdo, sem cobrir nada; no Technicolor saíram as faixas de cor acima do logo.
- **Instalador**: fecha o Kinoglaz sozinho e espera os arquivos ficarem livres antes de instalar por cima (corrige o erro "msvcp140.dll, acesso negado" ao instalar com o app aberto).

## [1.5.0] - 2026-12-16

- **Quero ver, com o Letterboxd**: nova subaba da Biblioteca, ao lado de Meus filmes. Exporte os seus dados no Letterboxd (Settings > Data > Export your data) e escolha o .zip:
  - a Watchlist e cada lista sua aparecem com pôster, título original e contadores (na lista, não tenho, já tenho, já vi), que também servem de filtro;
  - selos **Já tenho** (comparando com a biblioteca) e **Já vi** com a sua nota, e a opção de esconder os já vistos;
  - para o que falta, botões que procuram no bitsearch (título e ano) e no RuTracker (título original); para o que já tem, **Abrir na biblioteca**.
- **Plex, países das coleções**: mais nomes reconhecidos (Holanda, Congo RD, Emirados Árabes, Bósnia, Palestina, USSR/URSS e outros), Sérvia não confunde mais com a Iugoslávia, e cada coleção ganha a lista **País da coleção** para escolher à mão ou dizer que não é de país.
- **Bandeiras de países que não existem mais**: União Soviética, Iugoslávia, Tchecoslováquia, Alemanha Oriental, Zaire e Sérvia e Montenegro vêm no app (Wikimedia Commons, domínio público).
- **Capas em lote com relatório**: no fim aparecem as coleções trocadas, as puladas (com o motivo) e as que falharam.
- **Coleção aberta alinhada**: os botões dos filmes ficam todos na mesma altura, e o contador diz "1 filme · automática" ou "21 filmes · manual" (em inglês, "films · smart").
- **Título dos filmes nas coleções**: escolha na aba Plex entre o título do Plex, o mesmo da biblioteca do Kinoglaz ou o original.
- **Configuração inicial em inglês**: escolher English já deixa o inglês no topo dos idiomas de legenda (antes começava pelo português).

## [1.4.1] - 2026-12-16

- **Plex parado agora é reconhecido**: se o Plex Media Server está instalado mas fechado, a aba Plex explica o que ele é e mostra o botão **Iniciar o Plex**. Ele abre o programa e, quando o Plex responde, aparece o **Conectar**. Antes a aba dizia que o Plex não estava instalado.
- **Plex instalado fora da pasta padrão** (por exemplo, na pasta Aplicativos ou só com o atalho de iniciar com o Windows) também é encontrado.
- O Plex do computador é chamado sem passar por proxy, com mais tempo para responder.
- O botão **Baixar o Plex Media Server** ficou com o texto centralizado.

## [1.4.0] - 2026-12-15

- **Aba Plex**: o Kinoglaz conversa com o Plex Media Server do seu computador. Conecte uma vez com o código de 4 letras em plex.tv/link (o app nunca vê a sua senha) e, sem abrir o Plex:
  - veja cada biblioteca de filmes, com as pastas, o total, a última varredura e quantos filmes organizados o Plex ainda não viu, e atualize com um clique;
  - cuide das coleções: crie escolhendo os filmes ou automáticas por país, diretor, gênero ou década; renomeie, apague, ponha e tire filmes;
  - troque a capa por um arquivo, um link, o pôster de um dos filmes ou a bandeira do país (uma coleção ou todas as de país de uma vez);
  - mostre a coleção na tela inicial do Plex e veja quais países da biblioteca faltam numa coleção.
- **Plex atualizado sozinho**: depois de organizar um filme ou terminar uma legenda, o Plex varre só aquela pasta. Dá para desligar na aba Plex.
- **Sem o Plex instalado**, a aba explica o que é e mostra o botão para baixar. O Plex saiu da lista Abrir (agora tem aba própria).
- **País dos filmes nacionais numa lista suspensa** com todos os países, em ordem alfabética, igual em Configurações e na configuração inicial.
- **Estrutura de pastas por listas suspensas**: escolha o Modelo (por país, década / país, por diretor ou personalizado) e acrescente níveis pela lista Adicionar nível.
- **Botões do Organizar do mesmo tamanho** em todos os itens.
- **Trocar o idioma em Configurações** só recarrega a tela, sem reabrir a configuração inicial.
- **Itens de torrents com link** não aparecem mais no Organizar quando essa origem está desligada.
- **Editar layout saiu**: os temas ficam como estão; vale o tema escolhido.

## [1.3.8] - 2026-12-15

- **Kinoglaz em inglês**: o primeiro passo da configuração inicial pergunta o idioma (Português ou English). Dá para trocar depois em **Configurações**. Todos os textos ficam em arquivos por idioma, então outras línguas podem vir depois.
- **Carrossel de pendências no topo da Biblioteca**: os pôsteres dos filmes que precisam de você, lado a lado. Clique no do meio para ver o que falta e resolver ali mesmo. Quando não falta nada, ele some.
- **País dos filmes nacionais**: escolha em Configurações (ou na configuração inicial) de que país são os seus filmes nacionais. Eles não entram nas checagens de legenda.
- **Organizar lê só a Entrada e move tudo**: o "Criar link" (para quem continua semeando torrents) e outras pastas de origem foram para **Avançado**, no fim da aba. Se você tinha a pasta de torrents com link, ela fica desligada (dá para religar lá).
- **Legendas no Organizar**: cada legenda solta da Entrada aparece como item, com o botão **Escolher o filme** para dizer à mão de qual filme ela é. Dá para ocultar as legendas pela própria aba ou em Configurações.
- **Legenda movida, não copiada**: a legenda que vai junto do filme sai da Entrada. Antes ficava uma cópia lá, que voltava a cada "Procurar filmes novos". Desfazer continua funcionando.
- **Marcar todos e Desmarcar todos** no Organizar, e o contador "Organizar os N marcados" agora bate com a lista.
- **Excluir** no Organizar: manda para a Lixeira o arquivo (ou a pasta do filme) que você não quer mais.
- **Filmes soviéticos com nome latinizado**: quando a busca normal não tem certeza, o app procura também pelo nome em cirílico ("Formula radugi" vira "Формула радуги"). Se ainda assim não achar, o botão **Pesquisar no Google** abre a busca com o nome do arquivo.
- **Lista Abrir com logos**, um embaixo do outro, e com dois sites novos: bitsearch e RuTracker.

## [1.3.7] - 2026-12-15

- **Kinoglaz Vigia, à parte**: no Windows, a vigia da pasta Downloads agora é um programa leve separado, que liga junto com o Windows e leva os arquivos novos para a Entrada mesmo com o Kinoglaz fechado. O Kinoglaz em si não abre mais sozinho (isso fazia alguns antivírus porem o app em quarentena a cada reinício).
- Vem ligada. Para desligar, vá em **Entrada** e desmarque **Sempre ativa**: aí a vigia só funciona com o Kinoglaz aberto.
- A vigia à parte começa a valer na primeira vez que você abrir o Kinoglaz depois de instalar.

## [1.3.6] - 2026-12-15

- **O Kinoglaz não abre mais sozinho quando o computador liga.** Quem tinha essa opção ligada fica com ela desligada depois de atualizar. Ela continua em Configurações > Pastas, para quem quiser que a vigia da Entrada funcione sem abrir o app.

## [1.3.5] - 2026-12-14

- **The Swan com a falha animada**: ao errar os números, o placar de plaquinhas da estação gira, para nos hieróglifos e a tela se enche de "System Failure", com o som das plaquinhas. Acertando, aparece "Executado." e o tema muda. A caixinha não diz mais o que digitar. Esc ou um clique fora pulam a animação.
- Primeira versão de Mac com o nome Kinoglaz (inclui tudo da 1.3.3 e da 1.3.4).

## [1.3.4] - 2026-12-14

- **Kinoglaz em todo lugar**: o atalho da área de trabalho, o menu Iniciar, a pasta do programa, a pasta de dados e o instalador agora usam o nome novo. Instale por cima: filmes, chaves, configurações e o modelo de transcrição passam sozinhos.
- O atalho fixado na barra de tarefas continua funcionando, mas pode mostrar o nome antigo com o app fechado. Para trocar, desafixe e fixe de novo.
- No Mac, depois de abrir o Kinoglaz e conferir, jogue no Lixo o "Central de Cinema" que ficou em Aplicativos.

## [1.3.3] - 2026-12-14

- **Escuro e Claro em azuis**: o Escuro usa azuis quase pretos e o Claro, azuis claros, no lugar do preto e do cinza.
- **Technicolor** refeito com as três cores puras do processo: vermelho, amarelo e azul, bem saturadas.
- **Giallo** com sangue escorrendo no alto da tela e borda vermelha nos pôsteres. **Neon** com borda neon ao passar o mouse nos pôsteres.
- O tema Twin Peaks agora se chama **The Black Lodge**. No **The Swan**, errar os números mostra SYSTEM FAILURE, o logo da Dharma não fica mais atrás do texto e os pôsteres voltam às cores originais.
- **Mosfilm** sem a faixa diagonal no fundo.
- As perguntas e avisos do app (como "Transcrever este filme?") agora aparecem numa caixa com as cores do tema, no lugar da janela do Windows.

## [1.3.2] - 2026-12-14

Inclui as novidades da 1.3.1, cuja montagem foi cancelada antes da publicação.

- **Temas novos de correntes do cinema**: Mosfilm (vermelho soviético), Technicolor, Giallo e Neon, ao lado do Noir.
- **Temas de filmes e séries**: O Grande Hotel Budapeste, Twin Peaks (com a Sala Vermelha de fundo) e The Swan, de Lost. O The Swan só abre com os números certos.
- Os temas básicos agora se chamam Cinema (Escuro), Cinema (Claro), Escuro e Claro.
- Meia-noite, Ametista, Grafite e Sépia saíram. Quem usava um deles volta para o Cinema (Escuro).

## [1.3.0] - 2026-12-14

- **O app agora se chama Kinoglaz**, com logo e ícone novos. O logo no menu acompanha as cores de cada tema.
- As linhas decorativas abaixo do nome saíram de todos os temas.
- É o mesmo app de antes: instale por cima e filmes, chaves e configurações continuam lá. O instalador, o atalho e a pasta do programa ainda se chamam "Central de Cinema", para a atualização não perder nada.

## [1.2.5] - 2026-12-13

- Botão **Letterboxd** no menu, junto de Plex, qBittorrent e Subtitle Edit. Abre o site no seu navegador.
- **Ver no Letterboxd**, na ficha de cada filme: vai direto para a página dele.

## [1.2.4] - 2026-12-13

- **Copiar erro**, na Fila: copia o registro da tarefa, com a versão do app e o arquivo, para você colar onde quiser.
- Quando o arquivo do filme vem sem som, a Central avisa isso com clareza, em vez de mostrar um erro técnico.

## [1.2.3] - 2026-12-13

- **"OpenSubtitles: invalid token" ao baixar legenda.** Quando o login guardado perde a validade, a Central entra de novo sozinha e repete o download.

## [1.2.2] - 2026-12-12

- **Janela em branco ao abrir.** Acontecia quando um antivírus apagava um arquivo do próprio Windows (o WebView2). A Central agora usa a cópia que vem com o Edge e, se nem essa existir, abre pelo Edge.
- A opção de abrir junto com o Windows, quando ligada logo depois de instalar, passa a valer na abertura seguinte. Isso evita o alarme falso do antivírus.

## [1.2.1] - 2026-12-12

- **Programas que somem voltam sozinhos.** Se um antivírus apagar o yt-dlp, o Deno ou o FFmpeg, a Central baixa de novo do site oficial e confere o arquivo.
- O app não regrava mais o atalho de início automático a cada abertura, o que fazia antivírus desconfiarem da instalação.
- **Ignorar pendência**, na cena do topo e na ficha: para o que não precisa de legenda. O filme fica marcado em **Ignorados**, e dá para desfazer.
- A cena mostra o título do filme em destaque e o original embaixo. As próximas cenas são preparadas antes.
- Filtros e botões da ficha reorganizados.

## [1.2.0] - 2026-12-12

- **A Biblioteca abre com uma cena do próximo filme que precisa de você.** A legenda amarela diz o que falta, e os botões logo abaixo resolvem. As cenas são tiradas dos seus próprios arquivos e ficam só no seu computador.
- Visual novo em todas as telas, com letras maiores que escrevem bem em português, russo e grego.
- Cores novas nos temas Cinema, Escuro e Papel.
- Pôsteres sem selo por cima, com o título original embaixo. O aviso amarelo aparece só quando falta algo.

## [1.1.0] - 2026-12-12

- Layout novo: marca no topo, Fila recolhível, Biblioteca mais compacta e ficha própria para cada filme.
- Temas Noir e Cinemateca, e um modo escuro neutro.

## [1.0.2] - 2026-12-12

- O Whisper volta a aparecer em **Ferramentas**, com a situação do modelo de transcrição.

## [1.0.1] - 2026-12-12

- Campos e botões alinhados na tela **Organizar**.

## [1.0.0] - 2026-12-11

Primeira versão com instalador.

- Instalador do Windows que já traz FFmpeg, yt-dlp, Deno, alass e ffsubsync, sem pedir senha de administrador.
- App de Mac para Apple Silicon, em .dmg.
- Transcrição com faster-whisper, mais rápida e com o mesmo modelo; o modelo é baixado sob demanda em **Configurações > Modelo de transcrição**.
- Quem usava a versão em pasta tem as configurações copiadas na primeira abertura.
- Já incluía Biblioteca, Entrada, Organizar, Legendar filme, Traduzir .srt, Sincronizar legenda, Baixar vídeo, assistente de configuração, tutoriais, temas e a Ingrid.
