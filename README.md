# Kinoglaz

**Sua coleção de filmes organizada, com legenda certa em todos eles.**

O Kinoglaz cuida da parte chata de ter uma biblioteca de filmes no computador. Ele dá nome e lugar a cada filme que chega, encontra a legenda certa, acerta o tempo dela e, se não existir legenda nenhuma, escreve uma para você. No fim, é só escolher o filme e dar play.

Funciona no Windows e no Mac, em português ou inglês, e tudo fica no seu computador.

![A Biblioteca do Kinoglaz em quatro temas: Mosfilm, Technicolor, Giallo e Neon](docs/kinoglaz-temas.webp)

## Por que usar

- **Chega de pasta bagunçada.** Baixou um filme? O Kinoglaz descobre qual é, dá o nome certo e guarda na pasta certa. Tudo com a sua confirmação, e dá para desfazer.
- **Legenda que funciona de primeira.** Ele procura a legenda pelo próprio arquivo do filme, então acha a versão que combina com o seu vídeo, e confere se ela está no tempo certo.
- **Filme raro também ganha legenda.** Se não existe legenda em lugar nenhum, o app ouve o filme, escreve a legenda e traduz para o seu idioma.
- **Sua coleção bonita de ver.** Pôsteres, diretor, país e gênero de cada filme, num painel que você filtra como quiser.

## O que o Kinoglaz faz

### Biblioteca
Todos os seus filmes numa grade de pôsteres, com diretor, país, ano e gênero. Um carrossel no topo mostra os filmes que precisam de atenção (sem legenda, legenda fora do tempo, legenda só em outro idioma). Filtre por diretor, década, país ou o que quiser, salve suas buscas favoritas e resolva vários filmes de uma vez.

Clicando num filme, você abre a ficha dele: dali dá para buscar legenda, conferir o tempo, traduzir e trocar o pôster.

### Minhas Listas
Traga sua watchlist e suas listas do **Letterboxd**. O Kinoglaz mostra o que você já tem, o que já assistiu e o que ainda falta, com filtros e um carrossel dos filmes que você ainda não tem.

![Minhas Listas: a watchlist do Letterboxd com os filmes que você ainda não tem, no tema Wes Anderson](docs/kinoglaz-listas.webp)

### Organizar
A porta de entrada da coleção. O que você baixa vai sozinho para uma pasta de entrada, e o Kinoglaz identifica cada filme, dá o nome certo e coloca na pasta certa, com as legendas junto. Você escolhe como dividir a coleção (por país, década, diretor...) e vê uma prévia antes de mudar qualquer coisa. Mudou de ideia? É só desfazer.

![Organizar: a estrutura de pastas da coleção com exemplos dos seus próprios filmes, no tema Noir](docs/kinoglaz-organizar.webp)

### Legendas
- **Buscar legenda**: procura no OpenSubtitles, uma das maiores bases de legendas da internet, a que combina exatamente com o seu arquivo.
- **Sincronizar**: legenda adiantada ou atrasada? O app ajusta o tempo sozinho.
- **Legendar filme**: sem legenda nenhuma? O app ouve o filme e escreve a legenda, usando inteligência artificial.
- **Traduzir**: passa a legenda para o seu idioma usando o Claude ou o ChatGPT da sua assinatura, ou um tradutor gratuito.

### Plex
Se você usa o Plex para assistir, o Kinoglaz conversa com ele: avisa quando há filmes novos, atualiza a biblioteca do Plex e cria coleções automáticas por país, diretor, gênero ou década, inclusive com capas de bandeira.

### Baixar vídeo
Guarde vídeos de sites como YouTube e Vimeo, já com as legendas nos seus idiomas.

### E mais
- **12 temas visuais**, de cinemas clássicos a homenagens a séries, correntes cinematográficas e diretores!
- **Tutorial em cada tela**, explicando o que cada botão faz e qual opção escolher.
- **Ingrid**, uma assistente que ajuda a configurar o app no primeiro uso e tira dúvidas sobre a sua biblioteca.

## Como instalar

### Windows 10 ou 11

1. Na página [**Releases**](../../releases/latest), baixe o arquivo `Instalar-Kinoglaz` e abra.
2. O Windows pode avisar "O Windows protegeu o computador". Isso acontece com programas independentes. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. Siga os passos do instalador. Não precisa de senha de administrador, e tudo o que o app precisa já vem junto.
4. Ao abrir pela primeira vez, a Ingrid ajuda você a escolher as pastas e a criar as contas gratuitas de que o app precisa (TMDB, de onde vêm os dados dos filmes, e OpenSubtitles, de onde vêm as legendas).

### Mac (com chip M1 ou mais novo, macOS 14 ou mais novo)

1. Na página [**Releases**](../../releases/latest), baixe o arquivo que termina em `Mac.dmg`, abra e arraste o Kinoglaz para a pasta **Aplicativos**.
2. Abra o app. O Mac vai avisar que não conseguiu verificá-lo. Feche o aviso, sem mandar o app para o Lixo.
3. Vá em **Ajustes do Sistema > Privacidade e Segurança**, desça até **Segurança** e clique em **Abrir Mesmo Assim**. Isso só é preciso na primeira vez de cada versão.

### Para criar legendas

Na primeira vez que você pedir para o app escrever uma legenda, ele baixa o pacote de reconhecimento de fala (cerca de 1,5 GB). Se preferir, baixe antes em **Configurações > Modelo de transcrição > Baixar agora**.

## Como atualizar

Baixe a versão mais nova na página **Releases** e instale por cima. Seus filmes, configurações e contas continuam lá.

O que mudou em cada versão está no [histórico de versões](CHANGELOG.md).

## Privacidade

O Kinoglaz roda inteiro no seu computador. Sua coleção, suas listas e suas senhas não são enviadas para nenhum servidor nosso, e as senhas ficam guardadas de forma protegida pelo próprio Windows ou Mac.

## Créditos

Os dados dos filmes vêm do [TMDB](https://www.themoviedb.org) e as legendas, do [OpenSubtitles](https://www.opensubtitles.com). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.

## Licença

O Kinoglaz é um software proprietário. Os instaladores podem ser baixados e usados livremente para uso pessoal, mas o código-fonte não é público e não pode ser copiado, modificado ou redistribuído. Veja a [licença](LICENSE).
