# Kinoglaz

Antes chamado Central de Cinema; o instalador e as pastas ainda usam o nome antigo.

Painel local para cuidar de uma biblioteca de filmes no Windows e no Mac: organiza os filmes que chegam, acha e sincroniza legendas, transcreve com o Whisper, traduz com IA e baixa vídeos. Tudo roda no seu PC, numa janela própria.

## O que faz

- **Biblioteca**: grade de pôsteres com diretor, país e gênero (TMDB), situação das legendas de cada filme, filtros, visões salvas e ações em lote. Na ficha do filme: buscar legenda no OpenSubtitles (pelo código do filme e pela impressão digital do arquivo), verificar e corrigir a sincronia, traduzir, corrigir a correspondência com o TMDB e trocar o pôster.
- **Entrada**: vigia a pasta Downloads e separa vídeos, legendas e .torrent numa pasta de entrada.
- **Organizar**: identifica os filmes novos, dá o nome no padrão `Título (Ano) {tmdb-ID}` e coloca cada um na pasta certa, numa estrutura que você escolhe (por país, década, diretor...). Torrents entram como link e continuam semeando. Tudo pode ser desfeito.
- **Legendar filme**: o Whisper transcreve o áudio e, se você quiser, a IA traduz.
- **Ignorar pendência** (na cena do topo da Biblioteca e na ficha do filme): para o que não precisa de legenda, como um show. O filme sai das pendências, fica marcado e aparece em **Ignorados**; a ficha tem o botão para voltar.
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

## Instalar no Mac (Apple Silicon: M1 ou mais novo, macOS 14 ou mais novo)

1. Baixe o `Central-de-Cinema-...-Mac.dmg` mais novo na página **Releases**, abra e arraste a Central de Cinema para **Aplicativos**.
2. Abra o app. Como ele não tem a assinatura paga da Apple, o macOS avisa que não conseguiu verificar: feche o aviso, vá em **Ajustes do Sistema > Privacidade e Segurança**, desça até Segurança e clique em **Abrir Mesmo Assim**. Só na primeira vez de cada versão.
3. Na primeira vez, o assistente de configuração guia o resto.

O app já traz tudo, sem Homebrew nem Terminal. A transcrição usa o **mlx-whisper**, a versão do Whisper feita para o chip da Apple, e baixa o modelo (1,5 GB) na primeira vez.

Diferenças no Mac: as chaves ficam no **Keychain**; o Subtitle Edit não existe; "abrir em segundo plano" usa um item de início do macOS. Seus dados ficam em `~/Library/Application Support/Central de Cinema`.

O `.dmg` é gerado e testado num Mac do GitHub (`.github/workflows/mac.yml`), mas ainda não foi usado num Mac de uma pessoa. Se algo falhar, o registro de cada tarefa (na Fila) e o arquivo `dados/servidor.log` mostram o erro.

Pelos arquivos do repositório: no Terminal, dentro da pasta, rode `bash instalar.sh` (usa o Homebrew).
