# Instalador da Central de Cinema (Windows)
# Uso: clique com o botão direito neste arquivo > "Executar com o PowerShell"
#   ou, no PowerShell, dentro da pasta:  powershell -ExecutionPolicy Bypass -File .\instalar.ps1
# Baixa tudo o que o app usa para dentro de .\tools (nada é instalado fora desta pasta, exceto o Python,
# se ainda não existir) e cria o atalho na área de trabalho. Pode rodar de novo para consertar ou atualizar.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Central = $PSScriptRoot
$Tools = Join-Path $Central 'tools'
New-Item -ItemType Directory -Force $Tools | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Passo($t){ Write-Host "`n== $t" -ForegroundColor Cyan }
function Baixar($url, $destino){ Invoke-WebRequest -Uri $url -OutFile $destino -UseBasicParsing -Headers @{ 'User-Agent' = 'CentralCinema-instalador' } }
function UltimaVersao($repo, $padrao){
    $r = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -Headers @{ 'User-Agent' = 'CentralCinema-instalador' }
    $a = $r.assets | Where-Object { $_.name -like $padrao } | Select-Object -First 1
    if (-not $a) { throw "Não achei $padrao na última versão de $repo" }
    return $a.browser_download_url
}

# ---------------------------------------------------------------- Python
Passo 'Python'
$py = $null
foreach ($v in '3.11', '3.10', '3.12') {
    try { $p = (& py "-$v" -c 'import sys; print(sys.executable)' 2>$null); if ($LASTEXITCODE -eq 0 -and $p) { $py = $p.Trim(); break } } catch {}
}
if (-not $py) {
    Write-Host 'Instalando o Python 3.11 pelo winget...'
    winget install -e --id Python.Python.3.11 --accept-package-agreements --accept-source-agreements --silent
    $py = (& py -3.11 -c 'import sys; print(sys.executable)').Trim()
}
Write-Host "Usando $py"

function Venv($nome){
    $dir = Join-Path $Tools $nome
    if (-not (Test-Path "$dir\Scripts\python.exe")) { & $py -m venv $dir }
    & "$dir\Scripts\python.exe" -m pip install --upgrade pip --quiet
    return "$dir\Scripts\python.exe"
}

# ---------------------------------------------------------------- Whisper (com placa NVIDIA, se houver)
Passo 'Whisper (transcrição)'
$wpy = Venv 'whisper-venv'
$nvidia = $false
try { & nvidia-smi -L 2>$null | Out-Null; $nvidia = ($LASTEXITCODE -eq 0) } catch {}
if ($nvidia) {
    Write-Host 'Placa NVIDIA encontrada: instalando o PyTorch com CUDA (download grande, alguns minutos).'
    & $wpy -m pip install torch --index-url https://download.pytorch.org/whl/cu121 --quiet
} else {
    Write-Host 'Sem placa NVIDIA: o Whisper vai usar o processador (funciona, mas é bem mais lento).'
    & $wpy -m pip install torch --index-url https://download.pytorch.org/whl/cpu --quiet
}
& $wpy -m pip install openai-whisper --quiet
# janela própria do app, com a barra de título na cor do tema (sem ele, o app abre no Edge)
& $wpy -m pip install pywebview --quiet
New-Item -ItemType Directory -Force (Join-Path $Tools 'modelos') | Out-Null

# ---------------------------------------------------------------- sincronia e tradutores
Passo 'ffsubsync (sincronia)'
$fpy = Venv 'ffsubsync-venv'
& $fpy -m pip install ffsubsync --quiet

Passo 'Tradutores por API (Claude e OpenAI)'
$ipy = Venv 'ia-venv'
& $ipy -m pip install anthropic openai --quiet

# ---------------------------------------------------------------- programas
$tmp = Join-Path $env:TEMP ('central-instalar-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $tmp | Out-Null

Passo 'FFmpeg'
if (-not (Test-Path "$Tools\ffmpeg\bin\ffmpeg.exe")) {
    Baixar 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip' "$tmp\ffmpeg.zip"
    Expand-Archive "$tmp\ffmpeg.zip" "$tmp\ffmpeg" -Force
    $bin = Get-ChildItem "$tmp\ffmpeg" -Recurse -Filter ffmpeg.exe | Select-Object -First 1
    New-Item -ItemType Directory -Force "$Tools\ffmpeg\bin" | Out-Null
    Copy-Item "$($bin.DirectoryName)\*" "$Tools\ffmpeg\bin" -Force
}

Passo 'yt-dlp (baixar vídeos)'
New-Item -ItemType Directory -Force "$Tools\yt-dlp" | Out-Null
if (-not (Test-Path "$Tools\yt-dlp\yt-dlp.exe")) { Baixar 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' "$Tools\yt-dlp\yt-dlp.exe" }

Passo 'Deno (usado pelo yt-dlp no YouTube)'
if (-not (Test-Path "$Tools\deno\deno.exe")) {
    Baixar 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' "$tmp\deno.zip"
    Expand-Archive "$tmp\deno.zip" "$Tools\deno" -Force
}

Passo 'alass (sincronia por trechos)'
if (-not (Test-Path "$Tools\alass\alass-cli.exe")) {
    Baixar (UltimaVersao 'kaegi/alass' '*windows64*.zip') "$tmp\alass.zip"
    Expand-Archive "$tmp\alass.zip" "$tmp\alass" -Force
    $exe = Get-ChildItem "$tmp\alass" -Recurse -Filter 'alass*.exe' | Select-Object -First 1
    New-Item -ItemType Directory -Force "$Tools\alass" | Out-Null
    Copy-Item $exe.FullName "$Tools\alass\alass-cli.exe" -Force
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

# ---------------------------------------------------------------- atalho
Passo 'Atalho na área de trabalho'
$pyw = Join-Path $Tools 'whisper-venv\Scripts\pythonw.exe'
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Central de Cinema.lnk'))
$lnk.TargetPath = $pyw
$lnk.Arguments = '"' + (Join-Path $Central 'servidor.py') + '"'
$lnk.WorkingDirectory = $Central
$lnk.IconLocation = (Join-Path $Central 'icone.ico')
$lnk.Save()
# mesma identidade da janela: dá para fixar na barra de tarefas com o ícone certo
& $wpy (Join-Path $Central 'janela.py') --atalho $lnk.FullName

Write-Host "`nPronto. Abra a Central de Cinema pelo atalho na área de trabalho." -ForegroundColor Green
Write-Host 'Na primeira vez, vá em Configurações: escolha as pastas e cole as suas chaves do TMDB e do OpenSubtitles.'
Write-Host 'O modelo do Whisper (cerca de 1,5 GB) é baixado sozinho na primeira transcrição.'
