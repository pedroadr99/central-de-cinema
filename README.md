# Central de Cinema

Painel local para cuidar de uma biblioteca de filmes no Windows: organiza os filmes que chegam, acha e sincroniza legendas, transcreve com o Whisper, traduz com IA e baixa vídeos. Tudo roda no seu PC, numa janela própria.

## O que faz

- **Biblioteca**: grade de pôsteres com diretor, país e gênero (TMDB), situação das legendas de cada filme, filtros, visões salvas e ações em lote. Na ficha do filme: buscar legenda no OpenSubtitles (pelo código do filme e pela impressão digital do arquivo), verificar e corrigir a sincronia, traduzir, corrigir a correspondência com o TMDB e trocar o pôster.
- **Entrada**: vigia a pasta Downloads e separa vídeos, legendas e .torrent numa pasta de entrada.
- **Organizar**: identifica os filmes novos, dá o nome no padrão `Título (Ano) {tmdb-ID}` e coloca cada um na pasta certa, numa estrutura que você escolhe (por país, década, diretor...). Torrents entram como link e continuam semeando. Tudo pode ser desfeito.
- **Legendar filme**: o Whisper transcreve o áudio e, se você quiser, a IA traduz.
- **Traduzir .srt**, **Sincronizar legenda** (ffsubsync, alass e Whisper), **Baixar vídeo** (yt-dlp) e **Ferramentas** (atualiza os programas).
- **Tutorial** em cada aba, com dicas de uso.

## Instalar (Windows 10 ou 11)

1. Baixe o `Instalar-Central-de-Cinema` mais novo na página **Releases** deste repositório e abra.
   Como o instalador não tem assinatura digital, o Windows pode avisar "O Windows protegeu o computador": clique em **Mais informações** > **Executar assim mesmo**.
2. Siga o instalador. Ele não pede senha de administrador e já traz tudo: FFmpeg, yt-dlp, Deno, alass e ffsubsync.
3. Na primeira vez, o assistente de configuração pergunta as pastas e ensina a criar as chaves grátis do **TMDB** e do **OpenSubtitles**. Claude e ChatGPT traduzem pela sua assinatura, usando os apps oficiais; o Azure Translator tem um plano grátis.

O modelo de transcrição é baixado sozinho na primeira vez que você transcrever um filme, ou antes disso em **Configurações > Modelo de transcrição > Baixar agora**. São cerca de 1,5 GB, ou 2,7 GB com o acelerador de quem tem placa NVIDIA.

Quem já usava a versão em pasta não perde nada: o instalador encontra a instalação antiga e o app copia as configurações, chaves e pôsteres na primeira abertura. A pasta antiga fica como estava.

### Pelos arquivos do repositório

Para mexer no código: clone o repositório, clique com o botão direito em `instalar.ps1` > **Executar com o PowerShell** (ou `powershell -ExecutionPolicy Bypass -File .\instalar.ps1`). Ele baixa tudo para `tools\` e usa o Whisper original. O `construir\construir.ps1` gera o instalador.

## Onde ficam seus dados

No app instalado, tudo o que é seu fica em `%LOCALAPPDATA%\Central de Cinema`, separado do programa. Na versão em pasta, fica em `dados\`, que **nunca vai para o GitHub**: chaves (criptografadas pelo Windows, só valem no seu usuário), configurações, caches, pôsteres e histórico. Os programas baixados ficam em `tools\`, também fora do GitHub.

## Atualizar

Baixe o instalador novo na página **Releases** e abra por cima do antigo: as configurações e o modelo de transcrição continuam lá. O yt-dlp, o FFmpeg e o Deno se atualizam pela aba **Ferramentas**, sem precisar de um instalador novo.

Na versão em pasta: no GitHub Desktop, *Fetch origin* e *Pull*, depois feche a janela e abra de novo.

## Instalar no Mac (Apple Silicon: M1 ou mais novo)

1. Baixe o repositório pelo GitHub Desktop, como no Windows.
2. Abra o **Terminal**, digite `cd ` (com espaço), arraste a pasta do repositório para a janela e tecle Enter. Depois rode:
   `bash instalar.sh`
3. O instalador usa o Homebrew (instala se faltar) para o Python, FFmpeg, yt-dlp e Deno; instala o **mlx-whisper**, a versão do Whisper feita para o chip da Apple; compila o alass; e cria o app **Central de Cinema** em `~/Applications`.
4. Abra o app. Na primeira vez, o assistente de configuração guia o resto.

Diferenças no Mac: as chaves ficam no **Keychain**; a janela abre no Chrome ou Edge em modo app (sem eles, no navegador padrão); o Subtitle Edit não existe; "abrir em segundo plano" usa um item de início do macOS.

A versão para Mac ainda não foi testada num Mac de verdade. Se algo falhar, o registro de cada tarefa (na Fila) e o arquivo `dados/servidor.log` mostram o erro.
