# Histórico de versões

Tudo o que mudou no Kinoglaz (antes Central de Cinema), da versão mais nova para a mais antiga. Os instaladores estão na página [Releases](https://github.com/pedroadr99/central-de-cinema/releases).

O formato é inspirado no [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e a numeração segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [3.5.1] - 2026-12-29

Trocar de tema ficou suave, e o Kinoglaz está com um vermelho mais vivo.

### Melhorias

- **Troca de tema sem solavancos.** Quando o tema novo usa outra letra, títulos e botões deslizam até o lugar em vez de pular.
- **Logo mais vivo.** O ícone do app ganhou um vermelho mais aceso, que também aparece no nome do menu nos temas Cinema.

### Correções

- **A Ingrid não sai mais do lugar.** Na configuração inicial, ela mudava de posição e a tela piscava a cada tema. Agora só a roupa muda.

## [3.5.0] - 2026-12-24

A Ingrid agora se veste para cada tema.

### Novidades

- **Um figurino para cada tema.** Mude o visual do app e a Ingrid troca de roupa junto: Mosfilm, Technicolor, Noir, Giallo, Neon, Wes Anderson e The Black Lodge têm cada um o seu, com todas as expressões dela.

### Melhorias

- **Ingrid Clássica de uniforme novo.** Nos temas Cinema, Claro e Escuro, a lanterninha está com um uniforme mais caprichado e uma nova pose de corpo inteiro.

### Correções

- **A Ingrid não falta mais na configuração inicial.** Em computadores ocupados, o assistente podia abrir sem ela.

## [3.4.1] - 2026-12-23

A Ingrid nova agora aparece para quem atualiza o app.

### Correções

- **Ingrid nova para todos.** Quem já usava o Kinoglaz continuava vendo a Ingrid antiga por até uma semana depois de atualizar. Agora o desenho novo aparece na hora.
- **Crédito do Plex.** Os créditos em Configurações agora citam também a marca Plex.

## [3.4.0] - 2026-12-23

A Ingrid está de visual novo, a tradução anda junto com a transcrição, e a pasta Entrada se arruma sozinha.

### Novidades

- **Ingrid de visual novo.** A lanterninha ganhou um desenho mais caprichado, com o cabelo chanel e o uniforme bordô em todos os temas.
- **Traduza um filme enquanto transcreve outro.** As traduções têm uma fila só delas. Em "Legendar filme", a placa de vídeo fica livre para o próximo assim que a transcrição termina.
- **Acabou o limite da IA? Outro tradutor continua.** Se um tradutor parar no meio do filme, o próximo segue do mesmo ponto. A ordem fica em Configurações > Tradutor de legendas, e os serviços pagos só entram se você adicionar.
- **Tradução em pausa, sem perder nada.** Quando nenhum tradutor pode continuar, a tarefa espera na Fila com o que já foi traduzido. Clique em **Continuar** quando quiser.
- **Extras guardados, sobras na Lixeira.** Quando um filme sai da Entrada, os extras vão para a pasta Extras, fora da biblioteca, e imagens e textos do site vão para a Lixeira. O que já tinha ficado para trás aparece no Organizar, com o botão **Limpar**.

### Melhorias

- **Feche o app sem medo.** Uma tradução interrompida volta do ponto em que parou, e não mais do começo.
- **Você escolhe quem traduz.** Em instalações novas, nenhum tradutor vem marcado: escolha entre ChatGPT, Claude, Azure e as APIs na configuração inicial ou em Configurações. Quem já usa o app continua com o seu.
- **Créditos em Configurações.** Veja de onde vêm os dados dos filmes e quais programas livres acompanham o Kinoglaz, com as licenças de cada um.

### Correções

- **Só o Kinoglaz manda no Kinoglaz.** O app agora recusa comandos vindos de sites abertos no navegador. Seus sites e atalhos continuam funcionando como antes.
- **Suas escolhas não se perdem.** Com o computador muito ocupado, o app podia esquecer configurações, chaves e tema. Agora ele espera o arquivo ficar livre.

## [3.3.7] - 2026-12-23

No Organizar, você confirma um filme e já segue para o próximo, sem sair da lista.

### Correções

- **Confirmar um filme atrás do outro.** Ao clicar em "É este" ou escolher outro filme, a tela continua em "Qual é o filme?", com o próximo no lugar. Antes, ela descia sozinha até "Prontos para a biblioteca".

## [3.3.6] - 2026-12-23

O Cinema (Claro) agora usa as mesmas letras do Cinema (Escuro).

### Melhorias

- **Cinema claro e escuro com a mesma cara.** Os títulos têm a mesma fonte e o mesmo tamanho nos dois temas. Ao trocar de um para o outro, só as cores mudam.

## [3.3.5] - 2026-12-23

O Giallo ganhou uma poça de sangue que se espalha atrás dos seus filmes, inspirada no pôster de Suspiria.

### Melhorias

- **Giallo com poça de sangue.** Ao abrir o app ou escolher o tema, o sangue se espalha devagar no fundo da tela e depois para. Ele substitui o fio que escorria ao lado do menu.
- **Textos mais claros no Giallo.** As cores foram ajustadas para continuar fáceis de ler sobre o vermelho.
- **Botão de tema mais limpo.** O círculo de cores saiu, e ficou só o nome do tema.

## [3.3.4] - 2026-12-23

Abrir o Plex junto com o Kinoglaz não mostra mais um erro que passa sozinho.

### Correções

- **Sem erro enquanto o Plex abre.** A aba Plex mostrava "O Plex respondeu com erro 503" até o Plex terminar de carregar. Agora ela diz que está esperando e se atualiza sozinha. O erro só aparece se o Plex demorar mais de 2 minutos.

## [3.3.3] - 2026-12-23

Abra uma coleção do Plex e deslize até os filmes dela.

### Melhorias

- **Coleções do Plex com transição suave.** Ao clicar numa coleção, a tela desliza até os filmes, em vez de saltar. Ao fechar, ela desliza de volta para a coleção em que você clicou.
- **A Ingrid de uniforme bordô.** A lanterninha volta ao uniforme clássico em todos os temas.

## [3.3.2] - 2026-12-23

Clicou numa coleção do Plex, os filmes dela aparecem na sua frente.

### Correções

- **Coleções do Plex abrem onde você vê.** Ao clicar numa coleção no fim da página, a tela só piscava e você tinha de subir para achar os filmes. Agora ela leva você até eles e, ao fechar, volta para a coleção em que você clicou.

## [3.3.1] - 2026-12-22

Os selos chegam aos pôsteres logo que o Plex abre, e cada filme novo vai para a pasta do país certo.

### Correções

- **Selos sem demora.** Se você abria o Kinoglaz antes do Plex, os pôsteres podiam levar 5 minutos para ganhar a faixa. Agora ela aparece segundos depois de o Plex responder.
- **Nenhum pendente fica de fora.** Alguns pôsteres não recebiam a faixa e a aba Plex dizia que o filme não tinha pôster.
- **Filme novo vai para a pasta do próprio país.** Antes, se o único filme da Jordânia estivesse em Qatar, os próximos iam para Qatar também. Os nomes de pasta que você já usa, como USSR, continuam valendo.
- **A lista do Organizar não fica mais para trás.** Às vezes o filme já tinha ido para a biblioteca e continuava aparecendo na lista.

## [3.3.0] - 2026-12-22

Abra o Plex na TV e saiba na hora quais filmes estão prontos para assistir.

### Novidades

- **Selo no pôster dos filmes com pendência.** Uma faixa como "Sem legenda", "Traduzir" ou "Conferir sincronia" aparece em todo o Plex, na TV, no celular e nas coleções. Resolveu ou ignorou a pendência, o pôster original volta. Para usar, ligue a opção na aba Plex.
- **Marque vários filmes de uma vez.** Ao criar uma coleção ou acrescentar filmes, todos aparecem com pôster e caixinha. Filtre por nome, país, diretor ou década e marque todos os que sobrarem.
- **Coleções de países que não existem mais.** O Plex não reconhece países como União Soviética e Tchecoslováquia. Agora a coleção que você criou para um deles pode receber os filmes novos sozinha. Basta abrir a coleção e ligar a opção. O que você tirar à mão não volta.

## [3.2.0] - 2026-12-22

Resolva as pendências de um filme atrás do outro, sem fechar a ficha.

### Novidades

- **Setas na ficha do filme.** Passe para o filme anterior ou o próximo com um clique, ou com as teclas ← e →. No alto da ficha você vê em que ponto está, como "3 de 9".
- **A ordem é a da tela em que você está.** Abriu pelo carrossel, as setas seguem o carrossel. Abriu pela lista da Biblioteca ou de Minhas Listas, seguem a lista, com os filtros e a ordem que você escolheu.

### Melhorias

- Pode mandar transcrever e seguir em frente: o filme sai das pendências, mas a sua sequência continua de onde estava.
- Volte a um filme e os resultados do OpenSubtitles ainda estão lá, sem buscar de novo.
- Ao fechar a ficha, você volta para o filme em que parou.

### Correções

- As setas do carrossel não aparecem mais por cima da ficha aberta.

## [3.1.0] - 2026-12-22

Organizar ficou mais simples, e achar um filme raro agora é questão de copiar um link.

### Novidades

- **Qual é o filme?** Quando o Kinoglaz não reconhece um arquivo, a nova busca aceita o título, o código ou o link da página do filme no TMDB, IMDb, Letterboxd, Wikipédia ou Kinopoisk.
- **Do navegador direto para o app.** Procure no Google, TMDB, IMDb ou Letterboxd pelos botões da busca, copie o link do filme e volte: o Kinoglaz já abre o resultado.
- **Copiar e colar com o botão direito**, em todo o app. Dá também para pesquisar no Google o texto selecionado.

### Melhorias

- O Organizar separa os arquivos em duas listas: os que precisam que você diga qual é o filme e os que estão prontos para a biblioteca. Se o palpite estiver certo, basta clicar em **É este**.
- O botão que leva os filmes para a biblioteca fica sempre à vista, com o total de marcados.
- Cada resultado da busca mostra direção, país e duração, e avisa quando a duração é a mesma do seu arquivo.
- Títulos russos escritos com letras latinas são encontrados mesmo com pequenas diferenças na grafia.
- No menu, **Baixar vídeo** e **Ferramentas** vêm primeiro. Legendar, traduzir e sincronizar ficam em **+ Legendas**.

## [3.0.1] - 2026-12-22

Depois de juntar as partes de um filme, agora é só identificar e enviar para a biblioteca.

### Melhorias

- Em **Minhas Listas**, o carrossel some e volta com suavidade quando você filtra os filmes, e a lista desliza junto.
- Um filme que acabou de ser juntado e já foi reconhecido aparece marcado, pronto para organizar.

### Correções

- No Organizar, marcar um filme antes de identificá-lo podia esconder o botão que o envia para a biblioteca. Agora, assim que você identifica, o botão aparece.
- Ao trocar de aba, a tela anterior podia continuar aparecendo por um tempo, como Minhas Listas no lugar do Organizar. A aba nova agora aparece na hora.

## [3.0.0] - 2026-12-22

O filme veio em duas partes? O Kinoglaz junta para você. E Minhas Listas ganhou uma aba só dela.

### Novidades

- **Juntar partes de um filme.** No Organizar, o Kinoglaz percebe quando um filme chegou dividido, como CD1 e CD2 ou 01 e 02, e oferece juntar tudo num arquivo só.
- Ele não percebeu? Clique em **Escolher partes para juntar** e marque os arquivos na ordem, dois ou mais, mesmo os que ainda não foram identificados.
- Quando as partes têm o mesmo formato, a junção é rápida e não perde qualidade. Se forem diferentes, o app avisa antes que vai precisar converter, o que pode levar horas.
- As legendas de cada parte também viram uma só, com os tempos acertados.
- Os arquivos originais ficam guardados até você conferir o filme e mandar para a Lixeira.
- Prefere não juntar? Mantenha as partes separadas, com os nomes que o Plex reconhece como um filme só.

### Melhorias

- **Minhas Listas** saiu de dentro da Biblioteca e agora tem uma aba própria no menu.

### Correções

- Com várias tarefas ao mesmo tempo, uma delas podia falhar ao salvar os dados. Isso não acontece mais.

## [2.4.14] - 2026-12-22

O Kinoglaz abre inteiro mesmo quando o computador está ocupado.

### Melhorias

- A Ingrid consulta um manual reescrito, em linguagem mais simples, para tirar suas dúvidas sobre o app.

### Correções

- Com o computador sobrecarregado, a tela podia abrir pela metade, sem parte dos botões e das abas. Isso não acontece mais.
- Rolar a página em Configurações não causa mais um erro interno.

## [2.4.13] - 2026-12-22

Clicou, apareceu: sites, pastas e programas agora abrem direto na sua frente.

### Correções

- No Windows, o que você abre pelo Kinoglaz não fica mais escondido atrás da janela do app. Vale para as buscas em sites como o RuTracker, para as pastas e para programas como o qBittorrent.

## [2.4.12] - 2026-12-21

Salve suas configurações sem perder o ponto em que estava.

### Melhorias

- O próprio botão avisa como foi: "Salvando…" e, em seguida, "Salvo". Se algo der errado, você fica sabendo na hora.

### Correções

- Salvar em Configurações não joga mais você de volta para o topo da página.
- No Organizar, a seção Avançado continua aberta depois de salvar as pastas.

## [2.4.11] - 2026-12-21

Minhas Listas abre com uma animação mais limpa.

### Correções

- Os nomes dos filmes não atravessam mais a tela quando o carrossel aparece. Só o filme em destaque, no centro, mostra o título.

## [2.4.10] - 2026-12-20

Listas grandes voltaram a rolar com fluidez.

### Melhorias

- Minhas Listas não engasga mais ao rolar a página ou girar o carrossel, mesmo com centenas de filmes. O app agora desenha só os pôsteres que estão à vista e poupa a placa de vídeo.

## [2.4.9] - 2026-12-20

A Ingrid agora se veste a caráter para cada tema.

### Novidades

- Trocou o tema, a Ingrid troca de roupa. São nove figurinos: Clássica (nos temas Cinema, Cinema Claro, Escuro e Claro), Giallo, Mosfilm, Neon, Noir, The Swan, Technicolor, The Black Lodge e Budapeste.
- Cada figurino vem com todas as expressões dela e com o retrato de corpo inteiro da configuração inicial.
- O fundo do avatar também acompanha as cores do tema.

## [2.4.8] - 2026-12-20

O carrossel ficou igual nas duas abas da Biblioteca.

### Melhorias

- Em Minhas Listas, os pôsteres surgem com a mesma transição suave de Meus filmes, em vez de aparecerem todos de uma vez.

## [2.4.7] - 2026-12-20

Uma abertura mais suave para o carrossel.

### Melhorias

- Os pôsteres surgem aos poucos, do centro para as pontas, em Meus filmes e em Minhas Listas.
- A animação dura o mesmo tempo com dez ou com sessenta filmes.

## [2.4.6] - 2026-12-20

Minhas Listas carrega com mais suavidade e ganha um cabeçalho mais organizado.

### Melhorias

- Cada pôster do carrossel carrega só quando entra na tela, como já acontecia em Meus filmes.
- **Importar de novo** agora fica ao lado da data da última importação, longe dos filtros.

## [2.4.5] - 2026-12-20

Encontre o que quer ver: Minhas Listas ganhou filtros e ordenação.

### Novidades

- Filtre suas listas por diretor, país, década, gênero e idioma.
- Ordene pela ordem da lista, pelos adicionados por último, por título, por ano ou por país.
- O carrossel e os contadores Tenho e Assistido acompanham os filtros e a busca.

### Melhorias

- O carrossel se abre em leque, também em Minhas Listas.
- Alternar entre Meus filmes e Minhas Listas ficou mais fluido.
- A troca de tema não faz mais você esperar: basta clicar, rolar ou digitar para a animação terminar.
- Organizar e Plex aproveitam toda a largura da tela.

## [2.4.4] - 2026-12-20

O que falta na sua coleção, logo no topo de Minhas Listas.

### Novidades

- Um carrossel mostra os filmes da lista escolhida que você ainda não tem. Clique no pôster do centro para abrir a ficha e procurar o filme.
- O carrossel lembra onde você parou em cada lista.

## [2.4.3] - 2026-12-20

Pequenos ajustes de acabamento.

### Melhorias

- No tema Mosfilm, ficou mais fácil ver qual aba está selecionada.

### Correções

- Na configuração inicial, o tema marcado é sempre o que você acabou de escolher.
- Salvar em Configurações não leva mais você até o Tradutor de legendas.
- No Plex, os botões "Capas com bandeira" e "Nova coleção" têm a mesma altura.

## [2.4.2] - 2026-12-20

Um carrossel maior e um espaço para as suas anotações.

### Novidades

- A ficha do filme ganhou o campo **Observações**. Anote o que quiser, como o motivo de ter ignorado uma pendência: o texto é salvo enquanto você digita.

### Melhorias

- O carrossel de pendências tem pôsteres maiores e mostra todos os filmes que precisam de atenção, sem limite de quantidade.

## [2.4.1] - 2026-12-20

Seus atalhos num lugar só e pendências resolvidas direto na ficha do filme.

### Novidades

- **Atalhos** reúne programas, sites e Letterboxd numa única lista em Configurações. Você define a ordem e o que aparece em Abrir, e as mudanças valem ao clicar em Salvar.
- A ficha mostra o andamento da tarefa do filme, com barra de progresso.
- Biblioteca e Minhas Listas guardam o histórico de buscas, que você limpa quando quiser.

### Melhorias

- Clicar no pôster central do carrossel de pendências abre a ficha do filme.
- Os logos dos atalhos agora são coloridos. qBittorrent, Subtitle Edit e Letterboxd também podem ser editados.
- Os botões de busca de Minhas Listas seguem a cor do tema. A escolha de cor por site saiu.
- A troca de tema ficou mais natural, com borda ondulada, e o logo do Mosfilm muda sem atraso. A prévia ao passar o mouse na lista de temas saiu.
- Os avisos da Ingrid somem em 10 segundos. Precisa de mais tempo? Deixe o mouse em cima.
- Os idiomas das legendas aparecem com o nome completo, e a explicação do Whisper em Ferramentas ficou mais clara.

### Correções

- O botão Salvar de Configurações voltou a funcionar.
- O índice de Configurações não encosta mais no título das seções, e o texto dos botões Escolher está centralizado.

## [2.4.0] - 2026-12-19

Procure filmes nos seus sites preferidos, direto do Kinoglaz.

### Novidades

- **Sites de busca**: cadastre os sites em que você procura filmes e escolha o título que funciona melhor em cada um (original ou não, com ou sem ano). bitsearch e RuTracker já vêm prontos, e o logo pode vir do próprio site ou de uma imagem sua.
- **Abrir**: escolha quais programas e sites ficam à mão no canto da tela, e em que ordem.
- **Pastas de países em português**: ative em Estrutura de pastas e use Reorganizar a biblioteca para renomear as que já existem. Você vê tudo antes e pode desfazer.
- **Troca de tema animada**: as cores novas se espalham como tinta a partir do clique. Quem usa movimento reduzido vê a troca na hora.

### Melhorias

- A aba Letterboxd agora se chama **Minhas Listas**, com botões para cada site de busca e os selos Assistido e Ainda não assisti. Para abrir a ficha, basta clicar no pôster.
- A ficha destaca o próximo passo do filme: verificar, usar a legenda corrigida, traduzir ou buscar. Ela também funciona melhor pelo teclado.
- O Organizar já abre com os filmes novos identificados. Se não achar nenhum, mostra quando procurou e quais vídeos deixou de fora.
- Os países aparecem no idioma do app: União Soviética, e não USSR.
- Na Biblioteca, as contagens acompanham a busca e os filtros.
- A roda do mouse volta a rolar a página mesmo sobre o carrossel. Para mudar de filme, deslize na horizontal ou use Shift com a roda.
- O Plex avisa quando termina de atualizar a biblioteca.
- A Fila ocupa menos espaço e mostra as etapas de cada tarefa.
- Em Ferramentas, o botão Atualizar só aparece quando há versão nova.
- Mosfilm e The Black Lodge ficaram mais legíveis.
- Textos mais claros em todo o app: "Traduzir .srt" virou "Traduzir legenda", e cada método de sincronia explica o que resolve.

### Correções

- A Ingrid não cobre mais o botão Desfazer.
- O pôster não some mais do cartão durante a animação da ficha.
- O botão Escolher mostra o texto certo ao alternar entre Legendar filme e Traduzir legenda.

## [2.3.0] - 2026-12-18

Ícone novo para fechar a série 2.2, que trouxe o logotipo atual, a aba Letterboxd, fichas animadas e a escolha do tema logo no início.

### Novidades

- **Novo ícone**: o diafragma branco sobre fundo vermelho, fácil de achar na área de trabalho e na barra de tarefas.

## [2.2.4] - 2026-12-18

O Kinoglaz ganha um logotipo novo e já começa com a sua cara.

### Novidades

- A configuração inicial começa pela escolha do tema, que define o visual do app e o figurino da Ingrid.
- **Logotipo novo**, com um diafragma no lugar do O. Ele segue as cores de cada tema e aparece em cirílico no Mosfilm.

### Melhorias

- O índice de Configurações ficou mais legível ao rolar a página.
- Na aba Letterboxd, **Importar de novo** fica ao lado da busca.
- O menu lateral ficou mais limpo, sem a frase "Tudo roda neste computador".

### Correções

- O pôster encaixa na ficha sem dar um pulo no fim da animação.

## [2.2.3] - 2026-12-18

Navegação mais fluida e visual mais limpo.

### Melhorias

- Trocar entre Meus filmes e Letterboxd não trava mais enquanto as listas carregam.
- O índice de Configurações aparece sem faixas nem linhas sobrando.
- Os logos da lista Abrir acompanham as cores do tema.
- O nome Kinoglaz tem mais espaço entre as letras.

### Correções

- Sumiu o retângulo escuro que aparecia embaixo dos pôsteres do carrossel no The Black Lodge.

## [2.2.2] - 2026-12-18

Fichas e seletores com movimento mais natural.

### Melhorias

- Ao fechar a ficha, o pôster volta para o lugar dele na Biblioteca, com uma animação mais leve e rápida.
- Os seletores se movem com o mesmo efeito de mola nas duas direções.
- Meus filmes / Letterboxd está alinhado com o título e os botões do topo.
- No The Swan, os números cabem na caixa sem diminuir de tamanho.

## [2.2.1] - 2026-12-18

Um novo logo para o Kinoglaz.

### Novidades

- O símbolo de três pétalas chega ao menu e ao ícone do app. Ele segue as cores de cada tema, e no Mosfilm o nome aparece em cirílico (КИНОГЛАЗ).

## [2.2.0] - 2026-12-18

Uma interface mais viva, dos seletores às fichas.

### Novidades

- **Fichas animadas**: o pôster sai da Biblioteca e cresce até virar a ficha do filme.
- **Seletores no estilo do iPhone**: a marcação desliza até a opção escolhida. Em Configurações, ela acompanha a seção que você está lendo.
- **Prévia dos temas**: veja uma miniatura de cada um e passe o mouse para experimentar no app inteiro.
- **Minha atividade no Letterboxd** aparece na ficha de todos os filmes, depois que você importa seus dados.

### Melhorias

- "Quero ver" agora se chama **Letterboxd**, e as fichas têm os mesmos botões, na mesma ordem, nas duas abas.
- A Ingrid responde com base nos seus filmes, no manual, nas configurações e na fila, sempre só para leitura e sem ver suas chaves. A conversa agora é só sobre cinema e o app.
- A Biblioteca ficou mais simples: Legendados e Nacionais continuam em Todos, e o filtro de legenda na imagem saiu.
- Em "Filmes com pendência", o pôster cresce e se ilumina ao passar o mouse.
- O Escuro e o Cinema (Escuro) ganharam tons mais profundos, o Mosfilm traz o nome em cirílico e "O Grande Hotel Budapeste" virou "Wes Anderson".
- Listas, dicas e menus têm o visual do tema, e abrir um fecha o outro.
- A Fila abre com mais suavidade, e em janelas estreitas a página rola por inteiro.
- O tutorial mostra em que passo você está.
- No Mac, os textos falam a língua do Mac (Finder em vez de Explorador), e as legendas abrem no editor padrão.
- O Organizar não tem mais a opção "Criar link" para torrents.

## [2.1.1] - 2026-12-16

Um ajuste no tema The Swan.

### Correções

- Os números digitados e o cursor ficam sempre na mesma linha.

## [2.1.0] - 2026-12-16

Quero ver agora acerta o filme, porque usa a informação do próprio Letterboxd.

### Novidades

- O app identifica cada filme pela página dele no Letterboxd, em vez de adivinhar pelo título. Quando não há certeza, o filme ganha o selo **Conferir**. As correções que você fez continuam valendo.

### Melhorias

- Cartão e ficha mostram o mesmo pôster e o mesmo título, no idioma que você escolheu em Configurações.
- As amostras de cor dos temas refletem melhor cada um deles.
- A caixa de números do The Swan parece um terminal antigo, com letras verdes e cursor piscando.

### Correções

- Clicar num filme não abre mais a ficha de outro. O problema atingia títulos em alfabetos como o chinês, o russo e o árabe, e fazia 84 filmes aparecerem como "Já tenho" sem estar na coleção.
- Uma resposta atrasada do TMDB não troca mais os dados da ficha aberta.

## [2.0.0] - 2026-12-16

O Kinoglaz revisto de ponta a ponta: telas mais simples, tutoriais reescritos e Quero ver completo.

### Novidades

- **Quero ver com fichas completas**: pôster, sinopse, diretor, país, suas reviews do Letterboxd e botões para procurar o filme. Para ver as reviews, importe seus dados mais uma vez.
- **Corrigir correspondência**: o app confundiu o filme? Aponte o certo e ele lembra nas próximas importações.
- Filtros **Tenho / Não tenho** e **Vi / Não vi** e uma lista suspensa para trocar de lista.
- Configurações ganhou um índice no topo e uma seção para a vigia da pasta Downloads.

### Melhorias

- A aba Entrada agora faz parte do **Organizar**: arquivos novos, downloads antigos e últimos movimentos no mesmo lugar, com um botão para abrir a pasta.
- A configuração inicial explica cada programa, traz os links para criar as contas gratuitas e orienta quem nunca organizou uma coleção.
- Os tutoriais foram reescritos, com exemplos tirados do seu próprio app.
- Baixar vídeo traz as legendas nos seus idiomas, e não só em português e inglês.
- As listas suspensas seguem o visual do app em todos os temas.
- "Filmes que precisam de você" virou "Filmes com pendência".
- Giallo e Technicolor ganharam ajustes visuais.

### Correções

- Filmes de título curto, como Days, River e Phoenix, não são mais confundidos com outros.
- Os balões do tutorial aparecem sempre junto do que estão explicando.
- Dá para atualizar com o Kinoglaz aberto: o instalador fecha o app sozinho, sem o erro "msvcp140.dll, acesso negado".

## [1.5.0] - 2026-12-16

Suas listas do Letterboxd dentro do Kinoglaz.

### Novidades

- **Quero ver**: exporte seus dados no Letterboxd (Settings > Data > Export your data), escolha o arquivo .zip e veja sua watchlist e suas listas com pôsteres e contadores.
- Os selos **Já tenho** e **Já vi**, com a sua nota, mostram o que falta. Dá para esconder os que você já assistiu.
- Falta um filme? Procure no bitsearch ou no RuTracker com um clique. Já tem? Abra direto na Biblioteca.
- **Bandeiras históricas** nas capas do Plex: União Soviética, Iugoslávia, Tchecoslováquia, Alemanha Oriental, Zaire e Sérvia e Montenegro.
- Nas coleções do Plex, escolha entre o título do Plex, o da sua biblioteca ou o original.

### Melhorias

- O app reconhece mais nomes de países, e você pode definir o **País da coleção** à mão.
- Ao trocar várias capas de uma vez, um resumo mostra o que mudou, o que foi pulado e o que falhou.
- As coleções abertas ficaram alinhadas e dizem se são automáticas ou manuais.
- Quem escolhe inglês na configuração inicial já começa com o inglês no topo dos idiomas de legenda.

### Correções

- A Sérvia não é mais confundida com a Iugoslávia.

## [1.4.1] - 2026-12-16

Conectar o Plex ficou mais fácil.

### Melhorias

- O Plex está fechado? A aba explica e mostra o botão **Iniciar o Plex**. Assim que ele responde, é só conectar.
- O app encontra o Plex mesmo instalado fora da pasta padrão.
- A conexão com o Plex do seu computador ficou mais confiável, sem passar por proxy e com mais tempo de espera.

### Correções

- A aba não diz mais que o Plex não está instalado quando ele só está fechado.
- O texto do botão **Baixar o Plex Media Server** está centralizado.

## [1.4.0] - 2026-12-15

Cuide do seu Plex sem sair do Kinoglaz.

### Novidades

- **Aba Plex**: conecte uma vez com o código de 4 letras em plex.tv/link. O app nunca vê a sua senha.
- Veja suas bibliotecas, descubra quantos filmes o Plex ainda não encontrou e atualize com um clique.
- Crie coleções à mão ou automáticas, por país, diretor, gênero ou década, e destaque as preferidas na tela inicial do Plex.
- Troque as capas por uma imagem sua, um link, o pôster de um filme ou a bandeira do país.
- O Plex se atualiza sozinho quando você organiza um filme ou termina uma legenda. Se preferir, desligue na própria aba.

### Melhorias

- Ainda não usa o Plex? A aba explica o que ele é e leva ao download. Por isso, ele saiu da lista Abrir.
- Escolha o país dos filmes nacionais numa lista em ordem alfabética.
- Monte a estrutura de pastas a partir de modelos prontos ou crie a sua.
- Trocar o idioma não abre mais a configuração inicial de novo.
- Os botões do Organizar têm o mesmo tamanho.
- A opção Editar layout saiu: cada tema já vem pronto.

### Correções

- O Organizar não mostra mais itens da pasta de torrents quando ela está desligada.

## [1.3.8] - 2026-12-15

O Kinoglaz agora fala inglês e cuida melhor das suas legendas.

### Novidades

- **Português ou inglês**: escolha na configuração inicial e troque quando quiser em **Configurações**.
- **Carrossel de pendências**: os filmes que precisam de atenção aparecem no topo da Biblioteca. Clique no do centro para resolver. Quando está tudo em dia, o carrossel some.
- **País dos filmes nacionais**: diga qual é o seu, e esses filmes deixam de pedir legenda.
- **Escolher o filme**: indique a qual filme pertence uma legenda solta.
- **Excluir**: mande para a Lixeira, direto do Organizar, o que não quer guardar.
- Marcar todos e Desmarcar todos, no Organizar.
- bitsearch e RuTracker entraram na lista Abrir, agora com logos.

### Melhorias

- O Organizar cuida só da pasta Entrada. Outras origens e a opção "Criar link", para quem continua compartilhando torrents, ficam em **Avançado**. Se você usava a pasta de torrents, religue por lá.
- Filmes soviéticos com nome em letras latinas são procurados também em cirílico. Se ainda assim não aparecerem, **Pesquisar no Google** ajuda a descobrir.

### Correções

- A legenda organizada junto com o filme não deixa mais uma cópia na Entrada. Desfazer continua funcionando.
- O contador "Organizar os N marcados" bate com a lista.

## [1.3.7] - 2026-12-15

Seus downloads vão para o lugar certo mesmo com o Kinoglaz fechado.

### Novidades

- **Kinoglaz Vigia**: no Windows, um programa leve liga junto com o computador e leva os downloads novos para a Entrada. Começa a funcionar na primeira vez que você abrir o app depois de instalar.
- Prefere sem? Em **Entrada**, desmarque **Sempre ativa**, e a vigia funciona só com o Kinoglaz aberto.

### Correções

- O Kinoglaz não abre mais sozinho com o Windows, o que levava alguns antivírus a colocar o app em quarentena.

## [1.3.6] - 2026-12-15

O Kinoglaz só abre quando você quer.

### Melhorias

- O app não abre mais sozinho ao ligar o computador, nem para quem tinha essa opção ativa. Para religar, vá em Configurações > Pastas.

## [1.3.5] - 2026-12-14

O tema The Swan ganhou vida, e o Kinoglaz chegou ao Mac com o nome novo.

### Novidades

- Errou os números no The Swan? O placar da estação gira e o "System Failure" toma conta da tela, com som e tudo. Acertou? O tema é seu. Esc ou um clique fora pulam a animação.
- Primeira versão para Mac com o nome Kinoglaz, já com as novidades da 1.3.3 e da 1.3.4.

### Melhorias

- A caixa do The Swan não entrega mais o que digitar.

## [1.3.4] - 2026-12-14

O nome Kinoglaz agora está em todo lugar.

### Melhorias

- Atalho, menu Iniciar, pastas e instalador usam o nome novo. Instale por cima: filmes, chaves, configurações e o modelo de transcrição passam sozinhos.
- O atalho fixado na barra de tarefas continua funcionando. Se ele mostrar o nome antigo, desafixe e fixe de novo.
- No Mac, abra o Kinoglaz, confira se está tudo certo e jogue no Lixo o "Central de Cinema" que ficou em Aplicativos.

## [1.3.3] - 2026-12-14

Temas com mais personalidade.

### Melhorias

- **Escuro** e **Claro** agora são em tons de azul.
- **Technicolor** foi refeito com vermelho, amarelo e azul vibrantes.
- **Giallo** tem sangue escorrendo no alto da tela, e **Neon** ilumina os pôsteres ao passar o mouse.
- Twin Peaks virou **The Black Lodge**, e o **Mosfilm** perdeu a faixa diagonal do fundo.
- No **The Swan**, errar os números mostra SYSTEM FAILURE, o logo da Dharma saiu de trás do texto e os pôsteres voltaram às cores originais.
- As perguntas e os avisos aparecem com o visual do tema, e não mais em janelas do Windows.

## [1.3.2] - 2026-12-14

Sete temas novos para quem ama cinema. Inclui o que estava previsto para a 1.3.1, que não chegou a ser publicada.

### Novidades

- **Correntes do cinema**: Mosfilm, Technicolor, Giallo e Neon se juntam ao Noir.
- **Filmes e séries**: O Grande Hotel Budapeste, Twin Peaks, com a Sala Vermelha ao fundo, e The Swan, de Lost, que só abre com os números certos.

### Melhorias

- Os temas básicos agora se chamam Cinema (Escuro), Cinema (Claro), Escuro e Claro.
- Meia-noite, Ametista, Grafite e Sépia saíram. Quem usava um deles passa para o Cinema (Escuro).

## [1.3.0] - 2026-12-14

A Central de Cinema agora se chama Kinoglaz.

### Novidades

- **Nome, logo e ícone novos**, com um logo que acompanha as cores de cada tema.

### Melhorias

- É o mesmo app de antes: instale por cima e continue de onde parou. O instalador, o atalho e a pasta ainda usam o nome antigo, para você não perder nada na atualização.
- As linhas decorativas abaixo do nome saíram.

## [1.2.5] - 2026-12-13

O Letterboxd a um clique.

### Novidades

- Botão **Letterboxd** no menu, ao lado de Plex, qBittorrent e Subtitle Edit.
- **Ver no Letterboxd**, na ficha, abre direto a página do filme.

## [1.2.4] - 2026-12-13

Ficou mais fácil entender e relatar um erro.

### Novidades

- **Copiar erro**, na Fila, reúne o registro da tarefa, a versão do app e o nome do arquivo para você colar onde quiser.

### Melhorias

- Se o arquivo do filme não tem som, o app diz isso com clareza, sem erro técnico.

## [1.2.3] - 2026-12-13

Baixar legendas não para mais por causa do login.

### Correções

- Quando o acesso ao OpenSubtitles expira, o app entra de novo e repete o download sozinho, sem o erro "invalid token".

## [1.2.2] - 2026-12-12

O app abre mesmo quando o antivírus atrapalha.

### Correções

- Fim da janela em branco, que aparecia quando um antivírus apagava o WebView2, componente do Windows que o app usa para mostrar a tela. Agora o Kinoglaz usa a versão que vem com o Edge.
- Ligar a abertura automática logo depois de instalar não causa mais alarme falso no antivírus. A opção passa a valer na abertura seguinte.

## [1.2.1] - 2026-12-12

O app se recupera sozinho quando o antivírus apaga alguma peça.

### Novidades

- Se o yt-dlp, o Deno ou o FFmpeg sumirem, o app baixa de novo do site oficial e confere o arquivo.
- **Ignorar pendência**: para os filmes que não precisam de legenda. Eles ficam em **Ignorados**, e dá para voltar atrás.

### Melhorias

- A cena do topo destaca o título do filme, com o original embaixo, e a próxima já fica pronta.
- Os filtros e os botões da ficha estão mais bem organizados.

### Correções

- O app não recria mais o atalho de início automático a cada abertura, o que fazia alguns antivírus desconfiarem dele.

## [1.2.0] - 2026-12-12

A Biblioteca agora abre com uma cena de cinema.

### Novidades

- **Cena do próximo filme**: a Biblioteca mostra uma imagem do próximo filme que precisa de você, com o que falta escrito como legenda e os botões para resolver logo abaixo. As cenas vêm dos seus arquivos e ficam só no seu computador.
- **Visual novo** em todas as telas, com letras maiores que funcionam bem em português, russo e grego.

### Melhorias

- Cores novas nos temas Cinema, Escuro e Papel.
- Pôsteres livres de selos, com o título original embaixo. O aviso amarelo só aparece quando falta algo.

## [1.1.0] - 2026-12-12

Um layout novo, com mais espaço para os filmes.

### Novidades

- Cada filme tem a sua própria ficha.
- Temas Noir e Cinemateca e um modo escuro neutro.

### Melhorias

- Marca no topo, Fila que recolhe e Biblioteca mais compacta.

## [1.0.2] - 2026-12-12

O Whisper de volta ao lugar dele.

### Correções

- **Ferramentas** volta a mostrar o Whisper e a situação do modelo de transcrição.

## [1.0.1] - 2026-12-12

Ajuste visual no Organizar.

### Correções

- Campos e botões alinhados na tela **Organizar**.

## [1.0.0] - 2026-12-11

A primeira versão com instalador: baixe, abra e use.

### Novidades

- **Instalador para Windows** com tudo incluído (FFmpeg, yt-dlp, Deno, alass e ffsubsync), sem pedir senha de administrador.
- **App para Mac** com chip da Apple, em .dmg.
- **Transcrição mais rápida**, com o faster-whisper. O modelo é baixado quando você precisar, em **Configurações > Modelo de transcrição**.
- Já vem com Biblioteca, Entrada, Organizar, Legendar filme, Traduzir .srt, Sincronizar legenda, Baixar vídeo, configuração guiada, tutoriais, temas e a Ingrid.
- Quem usava a versão em pasta encontra suas configurações já copiadas na primeira abertura.
