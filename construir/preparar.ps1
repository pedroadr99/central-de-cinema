# Chamado pelo instalador antes de copiar os arquivos (nada aqui apaga dados):
#  1. fecha a Central que estiver aberta (instalada ou a versão antiga, em pasta). A fila é retomada ao abrir de novo;
#  2. se houver uma versão antiga em pasta, anota onde ela está para o app copiar as configurações.
param([string]$Destino, [string]$Pessoal, [switch]$SoProcurar)
$ErrorActionPreference = 'SilentlyContinue'
$antiga = ''
$ws = New-Object -ComObject WScript.Shell
$lugares = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Startup'), [Environment]::GetFolderPath('Programs'))
foreach ($l in $lugares) {
    foreach ($f in Get-ChildItem $l -Filter 'Central de Cinema*.lnk') {
        if ($ws.CreateShortcut($f.FullName).Arguments -match '"([^"]+)\\servidor\.py"' -and (Test-Path "$($Matches[1])\dados\config.json")) { $antiga = $Matches[1]; break }
    }
    if ($antiga) { break }
}
$alvos = @()
foreach ($p in Get-CimInstance Win32_Process) {
    $c = [string]$p.CommandLine
    if ($p.ExecutablePath -and $Destino -and $p.ExecutablePath.StartsWith("$Destino\", 'OrdinalIgnoreCase') -and $p.Name -like 'Central*.exe') { $alvos += $p }
    elseif ($antiga -and $p.Name -like 'python*.exe' -and ($c.Contains("$antiga\servidor.py") -or $c.Contains("$antiga\janela.py"))) { $alvos += $p }
}
if ($SoProcurar) { "antiga=$antiga"; $alvos | ForEach-Object { "fecharia $($_.ProcessId) $($_.CommandLine)" }; return }
foreach ($p in $alvos) { taskkill /T /F /PID $p.ProcessId | Out-Null }
if ($alvos) { Start-Sleep -Milliseconds 800 }
if ($antiga -and -not (Test-Path "$Pessoal\dados\config.json")) {
    New-Item -ItemType Directory -Force $Pessoal | Out-Null
    [IO.File]::WriteAllText("$Pessoal\importar-de.txt", $antiga, (New-Object Text.UTF8Encoding $false))
}
exit 0
