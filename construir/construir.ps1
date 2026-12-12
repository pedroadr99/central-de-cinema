# Gera o instalador do Windows. Uso, dentro da pasta da Central:
#   powershell -ExecutionPolicy Bypass -File construir\construir.ps1
# Antes de publicar uma versão nova, mude o número no arquivo VERSAO.
# Precisa de: tools\construir-venv (pip install pyinstaller faster-whisper ffsubsync anthropic openai pywebview),
# tools\inno (Inno Setup 6) e tools\pacote (ffmpeg\bin, yt-dlp, deno e alass).
param([switch]$SemInstalador)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot
$v = (Get-Content "$raiz\VERSAO" -Raw).Trim()
$n = (($v -split '\.') + '0', '0', '0')[0..3] -join ', '
@"
VSVersionInfo(ffi=FixedFileInfo(filevers=($n), prodvers=($n)),
  kids=[StringFileInfo([StringTable('041604B0', [
    StringStruct('FileDescription', 'Central de Cinema'), StringStruct('ProductName', 'Central de Cinema'),
    StringStruct('FileVersion', '$v'), StringStruct('ProductVersion', '$v')])]),
  VarFileInfo([VarStruct('Translation', [1046, 1200])])])
"@ | Out-File "$PSScriptRoot\versao.txt" -Encoding utf8
Push-Location $raiz
try {
    & "$raiz\tools\construir-venv\Scripts\python.exe" -m PyInstaller --noconfirm --clean --log-level WARN --distpath "$raiz\saida" --workpath "$raiz\tools\construir-tmp" "$PSScriptRoot\central.spec"
    if ($LASTEXITCODE) { throw 'O PyInstaller falhou.' }
    if (-not $SemInstalador) {
        & "$raiz\tools\inno\ISCC.exe" /Qp "/DVersao=$v" "$PSScriptRoot\instalador.iss"
        if ($LASTEXITCODE) { throw 'O Inno Setup falhou.' }
        Get-Item "$raiz\saida\Instalar-Central-de-Cinema-$v.exe" | Select-Object Name, @{n = 'MB'; e = { [int]($_.Length / 1MB) } }
    }
} finally { Pop-Location }
