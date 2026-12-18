# Kinoglaz

Aplicativo de computador para organizar uma biblioteca de filmes e cuidar das legendas, do arquivo que chega ao filme pronto para assistir. Roda localmente no Windows e no Mac, numa janela própria, sem servidor externo.

![Kinoglaz em quatro temas: Mosfilm, Technicolor, Giallo e Neon](docs/kinoglaz-temas.webp)

> O app se chamava **Central de Cinema** até a versão 1.2.5. Quem atualiza mantém filmes, chaves e configurações.

## Recursos

| Área | O que faz |
| --- | --- |
| **Biblioteca** | Grade de pôsteres com diretor, país e gênero (TMDB), situação das legendas de cada filme, filtros combináveis, visões salvas e ações em lote. A ficha de cada filme busca legendas no OpenSubtitles (pelo código do filme e pela impressão digital do arquivo), verifica e corrige a sincronia, traduz, ajusta a correspondência com o TMDB e troca o pôster. |
| **Quero ver** | Subaba da Biblioteca com a watchlist e as listas do Letterboxd (pelo arquivo de exportação; cada filme é identificado pelo código do TMDB que a página dele no Letterboxd informa): mostra o que você já tem e já viu, abre a ficha de cada filme (com Ver no Letterboxd, Minha atividade e Corrigir correspondência) e procura o resto no bitsearch e no RuTracker. |
| **Organizar** | Mostra o que chegou na pasta Entrada (a vigia tira de Downloads os vídeos, legendas e .torrent; no Windows ela funciona mesmo com o app fechado, e o que ela moveu pode voltar para Downloads). Identifica os filmes novos, renomeia no padrão `Título (Ano) {tmdb-ID}` e move cada um para a estrutura de pastas escolhida (país, década, diretor...). Leva junto as legendas soltas. Toda operação pode ser desfeita. |
| **Plex** | Conecta ao Plex Media Server do computador pelo código do plex.tv (sem senha). Mostra as bibliotecas e os filmes que o Plex ainda não viu, atualiza a varredura e cuida das coleções: criar (à mão ou automática por país, diretor, gênero ou década), renomear, apagar, trocar a capa (inclusive pela bandeira do país, com bandeiras de países que não existem mais) e mostrar na tela inicial. |
| **Legendar filme** | Transcreve o áudio com o Whisper e, se desejado, traduz a legenda com IA. |
| **Traduzir .srt** | Traduz legendas pelo Claude ou ChatGPT da sua assinatura, pelo Azure Translator ou por APIs pagas. |
| **Sincronizar legenda** | Ajusta o tempo da legenda ao filme com ffsubsync, alass ou uma referência gerada pelo Whisper. |
| **Baixar vídeo** | Baixa vídeos de qualquer site suportado pelo yt-dlp, com as legendas publicadas pelo site nos seus idiomas. |
| **Configurações** | Pastas, vigia de Downloads, idiomas, chaves e tradutor, com um índice no topo. |
| **Ferramentas** | Mostra e atualiza os programas de apoio (FFmpeg, yt-dlp, Deno, modelo do Whisper). |

Também inclui temas visuais, um tutorial em cada aba e a Ingrid, assistente que acompanha a configuração inicial.

## Instalação

### Windows 10 ou 11

1. Na página [**Releases**](../../releases/latest), baixe o arquivo `Instalar-Kinoglaz` e abra.
2. O instalador não tem assinatura digital paga, então o Windows pode mostrar "O Windows protegeu o computador". Clique em **Mais informações** > **Executar assim mesmo**.
3. Siga o instalador. Ele não pede senha de administrador e já traz FFmpeg, yt-dlp, Deno, alass e ffsubsync.
4. Na primeira abertura, o assistente de configuração pede as pastas e mostra como criar as chaves gratuitas do **TMDB** e do **OpenSubtitles**.

### Mac com Apple Silicon (M1 ou mais novo, macOS 14 ou mais novo)

1. Na página [**Releases**](../../releases/latest), baixe o arquivo que termina em `Mac.dmg`, abra e arraste o Kinoglaz para **Aplicativos**.
2. Abra o app. Como ele não tem a assinatura paga da Apple, o macOS avisa que não conseguiu verificá-lo. Feche o aviso sem mover o app para o Lixo.
3. Em **Ajustes do Sistema > Privacidade e Segurança**, desça até Segurança e clique em **Abrir Mesmo Assim**. Isso só é preciso na primeira vez de cada versão.

No Mac, a transcrição usa o **mlx-whisper**, feito para o chip da Apple. As chaves ficam no **Keychain** e o Subtitle Edit não está disponível.

### Modelo de transcrição

O modelo do Whisper é baixado na primeira transcrição, ou antes, em **Configurações > Modelo de transcrição > Baixar agora**. São cerca de 1,5 GB, ou 2,7 GB com o pacote de aceleração para placas NVIDIA.

## Atualização

Baixe o instalador mais novo na página **Releases** e instale por cima da versão atual. Configurações, chaves e o modelo de transcrição são mantidos. FFmpeg, yt-dlp e Deno também se atualizam pela aba **Ferramentas**, sem precisar de um instalador novo.

As novidades de cada versão estão no [CHANGELOG](CHANGELOG.md).

## Dados e privacidade

Tudo roda no seu computador. Os dados pessoais ficam separados do programa e nunca vão para o repositório:

| Sistema | Pasta de dados |
| --- | --- |
| Windows | `%LOCALAPPDATA%\Kinoglaz` |
| Mac | `~/Library/Application Support/Kinoglaz` |
| Código-fonte (desenvolvimento) | `dados\`, dentro da pasta do repositório |

Ali ficam chaves de API e a permissão do Plex (criptografadas pelo Windows ou guardadas no Keychain), configurações, caches, pôsteres e histórico. Os programas baixados ficam em `tools\`, também fora do repositório.

## Estrutura do projeto

### Aplicativo

| Arquivo | Função |
| --- | --- |
| `servidor.py` | Servidor local (http://127.0.0.1:8765) com a fila de tarefas: transcrição, tradução, sincronização e downloads. É o ponto de entrada no código-fonte. |
| `app.py` | Ponto de entrada do app instalado. O mesmo executável abre o painel, a janela ou o motor de tarefas, conforme o argumento. |
| `janela.py` | Janela própria do app (pywebview), com a barra de título na cor do tema. Se faltar algo, abre no Edge. |
| `biblioteca.py` | Biblioteca, vigia da Entrada, Configurações e integrações com TMDB e OpenSubtitles. |
| `plex.py` | Conversa com o Plex Media Server local (http://127.0.0.1:32400): login pelo código do plex.tv, bibliotecas, coleções, capas e atualização automática depois de organizar ou legendar. |
| `letterboxd.py` | Lê o .zip de exportação do Letterboxd (watchlist, listas, vistos e notas), busca cada filme no TMDB e compara com a biblioteca. |
| `organizador.py` | Identifica os filmes e as legendas que chegam na Entrada (também pelo nome em outro alfabeto), renomeia e organiza as pastas, com histórico para desfazer. |
| `transcrever.py` | Transcrição com faster-whisper (Windows) ou mlx-whisper (Mac). |
| `tradutor.py` | Tradução de legendas .srt por Claude, ChatGPT, Azure Translator ou APIs pagas. |
| `cena.py` | Extrai uma cena do vídeo (`/api/cena`). Desde a 1.3.8 o topo da Biblioteca é o carrossel de pendências; fica para os testes do Mac. |
| `complementos.py` | Baixa sob demanda o modelo de transcrição e o pacote NVIDIA, conferindo a soma SHA-256. |
| `caminhos.py` | Define onde ficam programa, dados e ferramentas em cada sistema, e migra os dados do nome antigo. |
| `ingrid_chat.py` | Conversa com a Ingrid pela assinatura do Claude ou do ChatGPT. A IA lê (sem alterar nada) uma pasta de consulta refeita a cada conversa, com a biblioteca, o manual e a fila, e a própria pasta dos filmes. |
| `textos.py` | `t('chave')` do lado Python: lê os textos do idioma escolhido em `web/i18n/`. |
| `vigia.ps1` | Kinoglaz Vigia: leva os downloads novos para a Entrada no Windows, mesmo com o app fechado. |
| `interface.html` | Página principal da interface. |
| `VERSAO` | Número da versão atual. Mudá-lo publica uma versão nova. |

### Interface (`web/`)

| Arquivo | Função |
| --- | --- |
| `extra.js`, `extra.css` | Biblioteca, Organizar (com a Entrada) e Configurações. |
| `listas.js` | Listas suspensas e sugestões com o visual do app, em todos os temas. |
| `seletor.js` | Seletores no estilo do iPhone: a pílula desliza até a opção escolhida (Meus filmes / Letterboxd, situações da Biblioteca, índice de Configurações). |
| `voo.js` | Abertura da ficha: o pôster sai do cartão clicado e cresce até a ficha, e volta ao fechar. |
| `dica.js` | Dicas (tooltips) com o visual do tema no lugar da caixinha do sistema. |
| `letterboxd.js` | Subaba Quero ver da Biblioteca. |
| `bandeiras/` | Bandeiras de países que não existem mais (Wikimedia Commons, domínio público; créditos em `bandeiras/CREDITOS.md`). |
| `plex.js` | Aba Plex. As capas com bandeira são montadas aqui (bandeiras de flagcdn.com). |
| `redesign.js`, `redesign.css` | Estrutura visual: marca no topo, troca rápida de tema, Fila recolhível e paletas dos temas. |
| `temas.css`, `visual.css` | Variáveis de cor, tipografia, cards, ícones e animações. |
| `temas-imagens.css`, `temas/` | Temas com imagens (The Black Lodge, The Swan, Mosfilm). |
| `assistente.js` | Assistente de primeira configuração. |
| `tutorial.js` | Tutorial de cada aba. |
| `ingrid.js`, `ingrid/` | Ingrid: avatar, falas e imagens. Figurino por tema em `ingrid/<tema>/` (Cinema, Cinema (Claro), Escuro e Claro usam `ingrid/classica/`). |
| `i18n.js`, `i18n/pt.json`, `i18n/en.json` | Todos os textos da interface, um arquivo por idioma, lidos por `t('chave')`. Falta uma chave no en.json? Vale o português. Uma chave `<chave>@mac` substitui a original no Mac. |
| `paises.json` | Lista de países (lista suspensa do país dos filmes nacionais e nomes das coleções de país). |
| `logos/` | Ícones dos programas e sites da lista Abrir: SVG de uma cor só, pintado na cor do tema (Letterboxd, qBittorrent e Subtitle Edit vêm do Simple Icons, CC0; bitsearch, Plex e RuTracker foram desenhados para o app). |
| `icones.js`, `icone.png` | Ícones do menu e ícone do app (o diafragma do logotipo). |
| `logo/` | Logotipo em PNG de alta resolução, separado em duas máscaras do mesmo tamanho: letras (`*-letras.png`, pintadas com `--ink`) e diafragma (`*-diafragma.png`, pintado com `--seat`). `lat-` é o latino e `cir-` o cirílico do tema Mosfilm. |
| `fontes/` | Fontes Sofia Sans (licença OFL, em `fontes/OFL.txt`). |

### Montagem e publicação

| Arquivo | Função |
| --- | --- |
| `instalar.ps1`, `instalar.sh` | Preparam o ambiente para rodar pelo código-fonte no Windows e no Mac. |
| `construir/construir.ps1` | Gera o instalador do Windows (PyInstaller + Inno Setup). |
| `construir/central.spec`, `construir/central_mac.spec` | Receitas do PyInstaller para Windows e Mac. |
| `construir/instalador.iss`, `construir/preparar.ps1` | Instalador do Windows e a etapa que fecha o app e migra versões antigas. |
| `construir/testar_windows.py`, `construir/testar_mac.py`, `construir/teste_comum.py` | Testes automáticos do app pronto, rodados no GitHub Actions. |
| `construir/testar_textos.py` | Confere se pt.json e en.json têm as mesmas chaves e se não sobrou texto fixo nas telas. Roda em qualquer PC. |
| `construir/testar_quero_ver.py` | Confere o Quero ver numa pasta de dados (`CENTRAL_DADOS`): cada filme do Letterboxd abre a ficha certa, com o mesmo título e pôster do cartão. |
| `construir/requisitos_windows.txt` | Versões fixas das bibliotecas Python do instalador do Windows. |
| `construir/notas.md`, `construir/leia_mac.txt` | Texto da página Releases da versão atual e instruções que acompanham o .dmg. |
| `.github/workflows/windows.yml` | Monta, testa e publica o instalador do Windows a cada versão nova. |
| `.github/workflows/mac.yml`, `codemagic.yaml` | Montam, testam e publicam o app de Mac (GitHub Actions e, como alternativa, Codemagic). |
| `gerar_icone.py`, `icone.ico` | Gera `icone.ico` e `web/icone.png` a partir do diafragma do logotipo (`web/logo/lat-diafragma.png`). |

## Desenvolvimento

**Windows:** clone o repositório e rode `powershell -ExecutionPolicy Bypass -File .\instalar.ps1` (ou clique com o botão direito no arquivo > **Executar com o PowerShell**). Ele baixa as dependências para `tools\` e cria o atalho. Para gerar o instalador, use `construir\construir.ps1`.

**Mac:** no Terminal, dentro da pasta, rode `bash instalar.sh` (usa o Homebrew).

Para publicar uma versão, altere `VERSAO`, acrescente as novidades no `CHANGELOG.md` e em `construir/notas.md` e envie para a branch `main`. O GitHub Actions monta, testa e publica os instaladores. As regras para mensagens de commit estão em [CONTRIBUTING.md](CONTRIBUTING.md).

## Programas de terceiros

O Kinoglaz usa e distribui [FFmpeg](https://ffmpeg.org), [yt-dlp](https://github.com/yt-dlp/yt-dlp), [Deno](https://deno.com), [alass](https://github.com/kaegi/alass), [ffsubsync](https://github.com/smacke/ffsubsync), [faster-whisper](https://github.com/SYSTRAN/faster-whisper) e [mlx-whisper](https://github.com/ml-explore/mlx-examples), cada um com sua própria licença. Os dados de filmes vêm do [TMDB](https://www.themoviedb.org) e as legendas, do [OpenSubtitles](https://www.opensubtitles.com). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
