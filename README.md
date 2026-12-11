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

1. Baixe este repositório (no GitHub Desktop: *Clone repository*) numa pasta sua, por exemplo `C:\CentralCinema`.
2. Na pasta, clique com o botão direito em `instalar.ps1` > **Executar com o PowerShell**.
   Se o Windows bloquear, abra o PowerShell na pasta e rode:
   `powershell -ExecutionPolicy Bypass -File .\instalar.ps1`
3. O instalador baixa para dentro de `tools\` o Whisper (com a placa NVIDIA, se houver), FFmpeg, yt-dlp, Deno, alass e ffsubsync, e cria o atalho **Central de Cinema** na área de trabalho. Leva alguns minutos; com placa NVIDIA o download é maior.
4. Abra pelo atalho e vá em **Configurações**:
   - escolha as pastas (biblioteca de filmes, Entrada, Downloads);
   - cole a chave do **TMDB** (grátis em themoviedb.org > Configurações > API) e do **OpenSubtitles** (grátis em opensubtitles.com > API consumers);
   - escolha o tradutor. Claude e ChatGPT usam a sua assinatura pelos apps oficiais (Claude Code e Codex); o Azure Translator tem um plano grátis.

O modelo do Whisper (cerca de 1,5 GB) é baixado sozinho na primeira transcrição.

## Onde ficam seus dados

Tudo o que é seu fica em `dados\`, que **nunca vai para o GitHub**: chaves (criptografadas pelo Windows, só valem no seu usuário), configurações, caches, pôsteres e histórico. Os programas baixados ficam em `tools\`, também fora do GitHub.

## Atualizar

No GitHub Desktop, *Fetch origin* e *Pull*. Depois, se o painel estiver aberto, feche a janela e abra de novo. Para atualizar os programas (yt-dlp, FFmpeg, Whisper), use a aba **Ferramentas**.

## Instalar no Mac (Apple Silicon: M1 ou mais novo)

1. Baixe o repositório pelo GitHub Desktop, como no Windows.
2. Abra o **Terminal**, digite `cd ` (com espaço), arraste a pasta do repositório para a janela e tecle Enter. Depois rode:
   `bash instalar.sh`
3. O instalador usa o Homebrew (instala se faltar) para o Python, FFmpeg, yt-dlp e Deno; instala o **mlx-whisper**, a versão do Whisper feita para o chip da Apple; compila o alass; e cria o app **Central de Cinema** em `~/Applications`.
4. Abra o app. Na primeira vez, o assistente de configuração guia o resto.

Diferenças no Mac: as chaves ficam no **Keychain**; a janela abre no Chrome ou Edge em modo app (sem eles, no navegador padrão); o Subtitle Edit não existe; "abrir em segundo plano" usa um item de início do macOS.

A versão para Mac ainda não foi testada num Mac de verdade. Se algo falhar, o registro de cada tarefa (na Fila) e o arquivo `dados/servidor.log` mostram o erro.
