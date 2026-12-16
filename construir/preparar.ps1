# Chamado pelo instalador antes de copiar os arquivos (nada aqui apaga dados):
#  1. fecha a Central que estiver aberta (instalada ou a versão antiga, em pasta). A fila é retomada ao abrir de novo;
#  2. se houver uma versão antiga em pasta, anota onde ela está para o app copiar as configurações;
#  3. se o programa estiver na pasta com o nome antigo (até a 1.3.3), passa a pasta para o nome novo e corrige o
#     atalho fixado na barra de tarefas. A pasta de dados quem renomeia é o app, ao abrir (caminhos.py).
param([string]$Destino, [string]$Pessoal, [string]$DestinoAntigo, [string]$PessoalAntigo,
      [string]$Fixados = "$env:APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar", [switch]$SoProcurar)
$ErrorActionPreference = 'SilentlyContinue'
$antiga = ''
$ws = New-Object -ComObject WScript.Shell
$lugares = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Startup'), [Environment]::GetFolderPath('Programs'))
foreach ($l in $lugares) {
    foreach ($f in Get-ChildItem $l -Filter '*.lnk' | Where-Object { $_.Name -like 'Central de Cinema*' -or $_.Name -like 'Kinoglaz*' }) {
        if ($ws.CreateShortcut($f.FullName).Arguments -match '"([^"]+)\\servidor\.py"' -and (Test-Path "$($Matches[1])\dados\config.json")) { $antiga = $Matches[1]; break }
    }
    if ($antiga) { break }
}
$alvos = @()
$pastas = @($Destino, $DestinoAntigo) | Where-Object { $_ }
foreach ($p in Get-CimInstance Win32_Process) {
    $c = [string]$p.CommandLine
    $exe = [string]$p.ExecutablePath
    if ($exe -and ($pastas | Where-Object { $exe.StartsWith("$_\", 'OrdinalIgnoreCase') })) { $alvos += $p }  # qualquer programa da pasta (app, motor, ffmpeg...)
    elseif ($p.Name -in @('CentralDeCinema.exe', 'CentralMotor.exe')) { $alvos += $p }  # mesmo quando o Windows não mostra o caminho
    elseif ($antiga -and $p.Name -like 'python*.exe' -and ($c.Contains("$antiga\servidor.py") -or $c.Contains("$antiga\janela.py"))) { $alvos += $p }
}
if ($SoProcurar) { "antiga=$antiga"; $alvos | ForEach-Object { "fecharia $($_.ProcessId) $($_.CommandLine)" }; return }
foreach ($p in $alvos) { taskkill /T /F /PID $p.ProcessId | Out-Null }
if ($alvos) {
    # espera o Windows soltar os arquivos (até 15 s): sem isso a cópia pode falhar com "acesso negado" (ex.: msvcp140.dll)
    foreach ($i in 1..30) {
        Start-Sleep -Milliseconds 500
        $resta = Get-CimInstance Win32_Process | Where-Object { $_.Name -in @('CentralDeCinema.exe', 'CentralMotor.exe') -or
            ($_.ExecutablePath -and ($pastas | Where-Object { ([string]$_.ExecutablePath).StartsWith("$_\", 'OrdinalIgnoreCase') })) }
        if (-not $resta) { break }
        foreach ($p in $resta) { taskkill /T /F /PID $p.ProcessId | Out-Null }
    }
    $dll = Join-Path $Destino '_internal\msvcp140.dll'
    foreach ($i in 1..20) {  # o arquivo pode ficar preso mais um instante depois que o processo some
        if (-not (Test-Path $dll)) { break }
        try { $f = [IO.File]::Open($dll, 'Open', 'ReadWrite', 'None'); $f.Close(); break } catch { Start-Sleep -Milliseconds 500 }
    }
}
if ($antiga -and -not (Test-Path "$Pessoal\dados\config.json") -and -not ($PessoalAntigo -and (Test-Path "$PessoalAntigo\dados\config.json"))) {
    New-Item -ItemType Directory -Force $Pessoal | Out-Null
    [IO.File]::WriteAllText("$Pessoal\importar-de.txt", $antiga, (New-Object Text.UTF8Encoding $false))
}
if ($DestinoAntigo -and $Destino -and (Test-Path "$DestinoAntigo\CentralDeCinema.exe") -and -not (Test-Path $Destino)) {
    foreach ($i in 1..20) {  # o Windows demora um pouco a soltar os arquivos de um programa recém-fechado
        try { [IO.Directory]::Move($DestinoAntigo, $Destino); break } catch { Start-Sleep -Milliseconds 500 }
    }
}
if ($DestinoAntigo -and $Destino) {
    foreach ($f in Get-ChildItem $Fixados -Filter '*.lnk') {
        $a = $ws.CreateShortcut($f.FullName)
        if ($a.TargetPath -ne "$DestinoAntigo\CentralDeCinema.exe") { continue }
        $a.TargetPath = "$Destino\CentralDeCinema.exe"
        $a.WorkingDirectory = $Destino
        if ($a.IconLocation -like "$DestinoAntigo\*") { $a.IconLocation = $a.IconLocation.Replace($DestinoAntigo, $Destino) }
        $a.Save()
    }
}
exit 0
