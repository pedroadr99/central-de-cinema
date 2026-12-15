## Novidades da 1.3.7

- **Kinoglaz Vigia, à parte**: no Windows, a vigia da pasta Downloads agora é um programa leve separado, que liga junto com o Windows e leva os arquivos novos para a Entrada mesmo com o Kinoglaz fechado. O Kinoglaz em si não abre mais sozinho (era isso que fazia o antivírus do Surfshark pôr o app em quarentena a cada reinício).
- Vem ligada. Para desligar, vá em **Entrada** e desmarque **Sempre ativa**: aí a vigia só funciona com o Kinoglaz aberto.
- A vigia à parte começa a valer na primeira vez que você abrir o Kinoglaz depois de instalar.

## Novidades da 1.3.6

- **O Kinoglaz não abre mais sozinho quando o computador liga.** Quem tinha essa opção ligada fica com ela desligada depois de atualizar. Ela continua em Configurações > Pastas, para quem quiser que a vigia da Entrada funcione sem abrir o app.

## Novidades da 1.3.5

- **The Swan com a falha animada**: ao errar os números, o placar de plaquinhas da estação gira, para nos hieróglifos e a tela se enche de "System Failure", com o som das plaquinhas. Acertando, aparece "Executado." e o tema muda. A caixinha não diz mais o que digitar. Esc ou um clique fora pulam a animação.
- Primeira versão de Mac com o nome Kinoglaz (inclui tudo da 1.3.3 e da 1.3.4).

## Novidades da 1.3.4

- **Kinoglaz em todo lugar**: o atalho da área de trabalho, o menu Iniciar, a pasta do programa, a pasta de dados e o instalador agora usam o nome novo. Instale por cima: filmes, chaves, configurações e o modelo de transcrição passam sozinhos.
- O atalho fixado na barra de tarefas continua funcionando, mas pode mostrar o nome antigo com o app fechado. Para trocar, desafixe e fixe de novo.
- No Mac, depois de abrir o Kinoglaz e conferir, jogue no Lixo o "Central de Cinema" que ficou em Aplicativos.

## Novidades da 1.3.3

- **Escuro e Claro em azuis**: o Escuro usa azuis quase pretos e o Claro, azuis claros, no lugar do preto e do cinza.
- **Technicolor** refeito com as três cores puras do processo: vermelho, amarelo e azul, bem saturadas.
- **Giallo** com sangue escorrendo no alto da tela e borda vermelha nos pôsteres. **Neon** com borda neon ao passar o mouse nos pôsteres.
- O tema Twin Peaks agora se chama **The Black Lodge**. No **The Swan**, errar os números mostra SYSTEM FAILURE, o logo da Dharma não fica mais atrás do texto e os pôsteres voltam às cores originais.
- **Mosfilm** sem a faixa diagonal no fundo.
- As perguntas e avisos do app (como "Transcrever este filme?") agora aparecem numa caixa com as cores do tema, no lugar da janela do Windows.

## Novidades da 1.3.2

- **Temas novos de correntes do cinema**: Mosfilm (vermelho soviético), Technicolor, Giallo e Neon, ao lado do Noir.
- **Temas de filmes e séries**: O Grande Hotel Budapeste, Twin Peaks (com a Sala Vermelha de fundo) e The Swan, de Lost. O The Swan só abre com os números certos.
- Os temas básicos agora se chamam Cinema (Escuro), Cinema (Claro), Escuro e Claro.
- Meia-noite, Ametista, Grafite e Sépia saíram. Quem usava um deles volta para o Cinema (Escuro).

## Novidades da 1.3.0

- **O app agora se chama Kinoglaz**, com logo e ícone novos. O logo no menu acompanha as cores de cada tema.
- As linhas decorativas abaixo do nome saíram de todos os temas.
- É o mesmo app de antes: instale por cima e filmes, chaves e configurações continuam lá. O instalador, o atalho e a pasta do programa ainda se chamam "Central de Cinema", para a atualização não perder nada.

## Novidades da 1.2.5

- Botão **Letterboxd** no menu, junto de Plex, qBittorrent e Subtitle Edit. Abre o site no seu navegador.
- **Ver no Letterboxd**, na ficha de cada filme: vai direto para a página dele.

## Novidades da 1.2.4

- **Copiar erro**, na Fila: copia o registro da tarefa, com a versão do app e o arquivo, para você colar onde quiser.
- Quando o arquivo do filme vem sem som, a Central avisa isso com clareza, em vez de mostrar um erro técnico.

## Correção da 1.2.3

- **"OpenSubtitles: invalid token" ao baixar legenda.** Quando o login guardado perde a validade, a Central entra de novo sozinha e repete o download.

## Correção da 1.2.2

- **Janela em branco ao abrir.** Acontecia quando um antivírus apagava um arquivo do próprio Windows (o WebView2). A Central agora usa a cópia que vem com o Edge e, se nem essa existir, abre pelo Edge.
- A opção de abrir junto com o Windows, quando ligada logo depois de instalar, passa a valer na abertura seguinte. Isso evita o alarme falso do antivírus.

## Novidades da 1.2.1

- **Programas que somem voltam sozinhos.** Se um antivírus apagar o yt-dlp, o Deno ou o FFmpeg, a Central baixa de novo do site oficial e confere o arquivo.
- O app não regrava mais o atalho de início automático a cada abertura, o que fazia antivírus desconfiarem da instalação.
- **Ignorar pendência**, na cena do topo e na ficha: para o que não precisa de legenda. O filme fica marcado em **Ignorados**, e dá para desfazer.
- A cena mostra o título do filme em destaque e o original embaixo. As próximas cenas são preparadas antes.
- Filtros e botões da ficha reorganizados.

Quer voltar ao visual de antes da 1.2? Baixe a [versão 1.1.0](https://github.com/pedroadr99/central-de-cinema/releases/tag/v1.1.0). Antes de instalar, desinstale o Kinoglaz sem apagar as configurações e renomeie a pasta `%LOCALAPPDATA%\Kinoglaz` para `Central de Cinema`.

## Windows 10 ou 11

1. Em **Assets**, logo abaixo, baixe o arquivo `Instalar-Kinoglaz` e abra.
2. Se o Windows avisar "O Windows protegeu o computador", clique em **Mais informações** > **Executar assim mesmo**. O aviso aparece porque o instalador não tem assinatura digital paga.
3. Siga o instalador. Quem já usa o app pode instalar por cima: as configurações, as chaves e o modelo continuam lá.

## Mac com Apple Silicon (M1 ou mais novo, macOS 14 ou mais novo)

1. Em **Assets**, baixe o arquivo que termina em `Mac.dmg`, abra e arraste o Kinoglaz para **Aplicativos**.
2. Abra o app e feche o aviso do macOS, sem mover o app para o Lixo.
3. Vá em **Ajustes do Sistema > Privacidade e Segurança**, desça até Segurança e clique em **Abrir Mesmo Assim**. Só na primeira vez de cada versão.

Na primeira abertura, o assistente de configuração guia o resto. O modelo de transcrição (cerca de 1,5 GB, ou 2,7 GB com placa NVIDIA) é baixado na primeira transcrição.
