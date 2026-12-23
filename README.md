# Kinoglaz

**Sua coleção de filmes organizada e com a legenda certa, pronta para o play.**

O Kinoglaz é um aplicativo para quem guarda filmes no computador. Ele identifica cada arquivo, põe no lugar certo, encontra a legenda e acerta o tempo dela. Se a legenda não existir, ele cria uma. Você só escolhe o que assistir.

Para Windows e Mac, em português e inglês. Seus filmes ficam no seu computador.

![A Biblioteca do Kinoglaz em quatro temas visuais](docs/kinoglaz-temas.webp)

## Por que usar

- **Adeus, pasta bagunçada.** Cada filme novo ganha o nome certo e vai para a pasta certa. Você confirma antes e pode desfazer depois.
- **Legenda no tempo certo.** O app procura a versão feita para o seu arquivo e corrige as que estão adiantadas ou atrasadas.
- **Filme raro também tem legenda.** Não existe em lugar nenhum? O Kinoglaz ouve o filme, escreve a legenda e traduz para o seu idioma.
- **Do computador para a TV.** Os filmes organizados aparecem no Plex, prontos para ver no sofá.
- **Uma coleção bonita de ver.** Pôster, diretor, país e gênero de cada filme, com filtros para achar o de hoje à noite.

## O que dá para fazer

### Biblioteca
Veja todos os seus filmes em pôsteres e filtre por diretor, década, país e muito mais. O carrossel no topo mostra os que precisam de atenção, como um filme sem legenda ou com a legenda fora do tempo.

Clique num filme para abrir a ficha dele. Ali você busca, sincroniza e traduz a legenda, troca o pôster e faz anotações. Com as setas dos lados (ou as teclas ← e →), você passa para o próximo filme sem fechar a ficha.

### Minhas Listas
Traga as listas de filmes que você já mantém na internet e descubra o que você já tem, o que já viu e o que falta. Achou um filme que quer ver? Procure nos seus sites preferidos com um clique.

![Minhas Listas: os filmes que você quer ver e ainda não tem](docs/kinoglaz-listas.webp)

### Organizar
Os downloads vão sozinhos para a pasta Entrada. O Kinoglaz reconhece cada filme e sugere o nome e o lugar, com as legendas junto. Organize por país, década ou diretor, veja a prévia e confirme. Mudou de ideia? É só desfazer.

![Organizar: a estrutura de pastas da coleção com exemplos dos seus próprios filmes, no tema Noir](docs/kinoglaz-organizar.webp)

### Legendas
- **Buscar legenda**: encontra na internet a que combina com o seu arquivo.
- **Sincronizar**: acerta a legenda adiantada ou atrasada.
- **Legendar filme**: cria a legenda a partir do áudio, com inteligência artificial.
- **Traduzir**: passa a legenda para o seu idioma com o serviço de inteligência artificial que você já usa ou com um tradutor gratuito.

### Ver na TV
**Works with Plex.** O filme que você organiza no Kinoglaz aparece no Plex, com capa e legenda, para assistir na TV, no celular ou no navegador. O Kinoglaz avisa quais filmes o Plex ainda não encontrou, atualiza a biblioteca e cria coleções por país, diretor, gênero ou década, até com bandeiras na capa.

Para usar, você precisa do Plex Media Server instalado e de uma conta no Plex.

### Baixar vídeo
Guarde vídeos da internet no computador, já com as legendas nos seus idiomas. Baixe só o que for seu ou o que você tiver permissão para guardar.

### E mais
- **12 temas visuais**, inspirados em cinemas clássicos, movimentos, diretores e séries.
- **Tutorial em cada tela**, para você saber o que cada botão faz.
- **Ingrid**, a assistente que ajuda na configuração e responde sobre a sua coleção.

## Como instalar

### Windows 10 ou 11

1. Na página [**Releases**](../../releases/latest), baixe o `Instalar-Kinoglaz` e abra.
2. Se aparecer "O Windows protegeu o computador", clique em **Mais informações** e em **Executar assim mesmo**. O aviso é comum em programas independentes.
3. Siga o instalador. Já vem tudo incluído, e não precisa de senha de administrador.
4. Na primeira vez, a Ingrid ajuda você a escolher as pastas e a criar duas contas gratuitas: uma para os dados dos filmes e outra para as legendas.

### Mac (chip M1 ou mais novo, macOS 14 ou mais novo)

1. Na página [**Releases**](../../releases/latest), baixe o arquivo que termina em `Mac.dmg`, abra e arraste o Kinoglaz para **Aplicativos**. Se a versão mais nova ainda não tiver esse arquivo, use a anterior.
2. Abra o app. O Mac vai dizer que não conseguiu verificá-lo: feche o aviso, sem mover para o Lixo.
3. Em **Ajustes do Sistema > Privacidade e Segurança**, desça até **Segurança** e clique em **Abrir Mesmo Assim**. Você faz isso uma vez por versão.

### Para criar legendas

Na primeira legenda, o app baixa o modelo que reconhece as falas (cerca de 1,5 GB, ou 2,7 GB com placa de vídeo compatível). Para adiantar, vá em **Configurações > Modelo de transcrição > Baixar agora**.

## Como atualizar

Baixe a versão mais nova em **Releases** e instale por cima. Filmes, configurações e contas continuam lá. Veja o que mudou no [histórico de versões](CHANGELOG.md).

## Privacidade

O Kinoglaz roda no seu computador e não tem servidor próprio: sua coleção, suas listas e suas senhas não são enviadas para nós. As senhas ficam protegidas pelo próprio Windows ou Mac. A internet serve para buscar informações, legendas e downloads em serviços especializados. Se você traduzir com um serviço online ou conversar com a Ingrid, só o necessário vai para a IA ou o tradutor que você escolheu.

## Créditos

Dados dos filmes: [TMDB](https://www.themoviedb.org). Legendas: [OpenSubtitles](https://www.opensubtitles.com). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.

Plex and Plex Media Server are trademarks of Plex and used under a license. O Kinoglaz é um projeto independente, sem parceria com o Plex nem endosso dele.

O Kinoglaz traz junto programas livres de outros autores. O yt-dlp, o FFmpeg e o alass são distribuídos sob a licença GPLv3. Veja [as licenças e onde baixar o código-fonte de cada um](licencas/LEIA-ME.txt).

## Licença

O Kinoglaz é gratuito para uso pessoal. O código-fonte é fechado e não pode ser copiado, modificado nem redistribuído. Essa regra não vale para os programas de terceiros, que seguem as [próprias licenças](licencas/LEIA-ME.txt). O app é oferecido como está, sem garantia. Leia a [licença](LICENSE).
