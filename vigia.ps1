# Kinoglaz Vigia: leva os downloads novos para a pasta Entrada, mesmo com o Kinoglaz fechado.
# Programa leve a parte (so este script, sem .exe). O Kinoglaz registra no Agendador de Tarefas do Windows
# ("Kinoglaz Vigia", ao entrar no Windows) e tira de la quando a opcao "sempre ativa" e desligada.
# Mesmas regras de biblioteca.vigia_entrada: so arquivos soltos na pasta vigiada, mais novos que vigia_desde,
# e so depois do tamanho ficar igual entre duas voltas (download terminado).
param([string]$Dados = (Join-Path $env:LOCALAPPDATA 'Kinoglaz\dados'), [string]$Programa = '')

$ErrorActionPreference = 'Stop'
$mutex = New-Object System.Threading.Mutex($false, 'Local\KinoglazVigia')
if (-not $mutex.WaitOne(0)) { exit }   # ja tem uma vigia rodando
Add-Type -AssemblyName System.IO.Compression.FileSystem

$VIDEO = '.mkv .mp4 .avi .m4v .mov .mpg .mpeg .wmv .ts .webm .m2ts .divx .ogm' -split ' '
$SUB = '.srt .ass .ssa .sub .idx .vtt .sup' -split ' '
$TEMP = '.crdownload .part .tmp .opdownload .download .partial .!qb .!ut' -split ' '
$VIDEOS = 'V' + [char]0xED + 'deos'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$config = Join-Path $Dados 'config.json'
$registro = Join-Path $Dados 'entrada.json'
$pulso = Join-Path $Dados 'vigia.json'
$diario = Join-Path $Dados 'vigia.log'
$tamanhos = @{}
$ultimoPulso = [datetime]::MinValue

function Agora { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() / 1000.0 }
function Anotar([string]$t) {
    try {
        if ((Test-Path -LiteralPath $diario) -and (Get-Item -LiteralPath $diario).Length -gt 200KB) { Remove-Item -LiteralPath $diario -Force }
        [IO.File]::AppendAllText($diario, (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $t + "`r`n", $utf8)
    } catch {}
}
function GravarJson([string]$caminho, $dados) {
    $tmp = $caminho + '.vigia.tmp'
    [IO.File]::WriteAllText($tmp, (ConvertTo-Json -InputObject $dados -Depth 5 -Compress), $utf8)
    for ($i = 0; $i -lt 5; $i++) {
        try { Move-Item -LiteralPath $tmp -Destination $caminho -Force; return } catch { Start-Sleep -Milliseconds 200 }
    }
}
function Destino($arq, [string]$raiz) {
    $ext = $arq.Extension.ToLower()
    if ($VIDEO -contains $ext) { return Join-Path $raiz $VIDEOS }
    if ($SUB -contains $ext) { return Join-Path $raiz 'Legendas' }
    if ($ext -eq '.torrent') { return Join-Path $raiz 'Torrents' }
    if ($ext -eq '.zip') {
        try {
            $z = [IO.Compression.ZipFile]::OpenRead($arq.FullName)
            try { $nomes = @($z.Entries | Where-Object { -not $_.FullName.EndsWith('/') } | ForEach-Object { [IO.Path]::GetExtension($_.FullName).ToLower() }) }
            finally { $z.Dispose() }
            $legendas = @($nomes | Where-Object { $SUB -contains $_ }).Count
            $outros = @($nomes | Where-Object { ($SUB -notcontains $_) -and (@('.txt', '.nfo', '.url') -notcontains $_) }).Count
            if ($nomes.Count -and $legendas -and -not $outros) { return Join-Path $raiz 'Legendas' }
        } catch {}
    }
    return $null
}
function NomeLivre([string]$caminho) {
    if (-not (Test-Path -LiteralPath $caminho)) { return $caminho }
    $pasta = Split-Path $caminho; $base = [IO.Path]::GetFileNameWithoutExtension($caminho); $ext = [IO.Path]::GetExtension($caminho)
    for ($n = 2; ; $n++) {
        $c = Join-Path $pasta ("$base ($n)$ext")
        if (-not (Test-Path -LiteralPath $c)) { return $c }
    }
}
function Registrar([string]$de, [string]$para) {
    $lista = @()
    try {
        if (Test-Path -LiteralPath $registro) {
            $lido = ConvertFrom-Json ([IO.File]::ReadAllText($registro, $utf8))   # no PowerShell 5 a lista vem inteira
            $lista = @($lido | ForEach-Object { $_ })
        }
    } catch { $lista = @() }
    $lista += [pscustomobject]@{ de = $de; para = $para; quando = (Agora) }
    if ($lista.Count -gt 300) { $lista = $lista[($lista.Count - 300)..($lista.Count - 1)] }
    GravarJson $registro @($lista)
}

Anotar 'vigia iniciada'
while ($true) {
    Start-Sleep -Seconds 5
    try {
        if ($Programa -and -not (Test-Path -LiteralPath $Programa)) { Anotar 'Kinoglaz desinstalado: vigia encerrada'; break }
        if (-not (Test-Path -LiteralPath $config)) { continue }
        $c = [IO.File]::ReadAllText($config, $utf8) | ConvertFrom-Json
        if ($c.vigia_ativo -eq $false -or $c.vigia_sempre -eq $false) { Anotar 'desligada nas configuracoes: vigia encerrada'; break }
        if (((Get-Date) - $ultimoPulso).TotalSeconds -ge 30) {
            GravarJson $pulso ([pscustomobject]@{ pid = $PID; quando = (Agora) })
            $ultimoPulso = Get-Date
        }
        $raiz = [string]$c.entrada; $origem = [string]$c.vigiar
        if (-not $raiz -or -not $origem -or -not (Test-Path -LiteralPath $origem -PathType Container)) { continue }
        $disco = [IO.Path]::GetPathRoot($raiz)
        if (-not $disco -or -not (Test-Path -LiteralPath $disco)) { continue }
        $desde = 0.0; if ($c.vigia_desde) { $desde = [double]$c.vigia_desde }
        $vistos = @{}
        foreach ($arq in @(Get-ChildItem -LiteralPath $origem -File -Force -ErrorAction SilentlyContinue)) {
            if ($TEMP -contains $arq.Extension.ToLower() -or $arq.Name.StartsWith('~$')) { continue }
            $t = [Math]::Max(([DateTimeOffset]$arq.LastWriteTimeUtc).ToUnixTimeSeconds(), ([DateTimeOffset]$arq.CreationTimeUtc).ToUnixTimeSeconds())
            if ($desde -and $t -lt $desde) { continue }
            $pasta = Destino $arq $raiz
            if (-not $pasta) { continue }
            $k = $arq.FullName; $vistos[$k] = $true
            if ($tamanhos[$k] -ne $arq.Length) { $tamanhos[$k] = $arq.Length; continue }   # ainda baixando
            try {
                [void](New-Item -ItemType Directory -Force -Path $pasta)
                $alvo = NomeLivre (Join-Path $pasta $arq.Name)
                Move-Item -LiteralPath $k -Destination $alvo
                Registrar $k $alvo
                Anotar "$($arq.Name) -> $alvo"
                $tamanhos.Remove($k)
            } catch { }   # em uso pelo navegador: tenta de novo depois
        }
        foreach ($k in @($tamanhos.Keys)) { if (-not $vistos.ContainsKey($k)) { $tamanhos.Remove($k) } }
    } catch {
        Anotar "erro: $($_.Exception.Message)"
        Start-Sleep -Seconds 30
    }
}
try { Remove-Item -LiteralPath $pulso -Force -ErrorAction SilentlyContinue } catch {}
$mutex.ReleaseMutex()
