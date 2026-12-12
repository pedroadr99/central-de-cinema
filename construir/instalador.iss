; Instalador da Central de Cinema (Inno Setup 6). Gerado por construir.ps1.
; Instala só para o usuário atual, sem pedir administrador. As configurações ficam fora da pasta do programa,
; então atualizar ou reinstalar não mexe nelas.
#ifndef Versao
  #define Versao "1.0.0"
#endif
#define Nome "Central de Cinema"

[Setup]
AppId={{7C1E0E2B-5B0D-4F0C-9C55-CE27A1C13E10}
AppName={#Nome}
AppVersion={#Versao}
AppPublisher=Central de Cinema
DefaultDirName={localappdata}\Programs\{#Nome}
DefaultGroupName={#Nome}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=..\saida
OutputBaseFilename=Instalar-Central-de-Cinema-{#Versao}
SetupIconFile=..\icone.ico
UninstallDisplayIcon={app}\CentralDeCinema.exe
Compression=lzma2/max
SolidCompression=yes
LZMANumBlockThreads=4
WizardStyle=modern
CloseApplications=no

[Languages]
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "area"; Description: "Criar um atalho na área de trabalho"

[InstallDelete]
; numa atualização, tira as bibliotecas da versão anterior antes de copiar as novas
Type: filesandordirs; Name: "{app}\_internal"

[Files]
Source: "preparar.ps1"; Flags: dontcopy
Source: "..\saida\CentralDeCinema\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; as ferramentas se atualizam sozinhas pelo app: uma reinstalação não volta para versões antigas
Source: "..\tools\pacote\ffmpeg\*"; DestDir: "{app}\tools\ffmpeg"; Flags: onlyifdoesntexist recursesubdirs
Source: "..\tools\pacote\yt-dlp\*"; DestDir: "{app}\tools\yt-dlp"; Flags: onlyifdoesntexist
Source: "..\tools\pacote\deno\*"; DestDir: "{app}\tools\deno"; Flags: onlyifdoesntexist
Source: "..\tools\pacote\alass\*"; DestDir: "{app}\tools\alass"; Flags: onlyifdoesntexist

[Icons]
Name: "{group}\{#Nome}"; Filename: "{app}\CentralDeCinema.exe"; AppUserModelID: "CentralDeCinema.App"; Check: ParaValer
Name: "{autodesktop}\{#Nome}"; Filename: "{app}\CentralDeCinema.exe"; AppUserModelID: "CentralDeCinema.App"; Tasks: area; Check: ParaValer

[Run]
Filename: "{app}\CentralDeCinema.exe"; Parameters: "--instalador"; Description: "Abrir a {#Nome}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C taskkill /F /T /IM CentralDeCinema.exe & taskkill /F /T /IM CentralMotor.exe"; Flags: runhidden; RunOnceId: "fechar"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\tools"

[Code]
// "/teste" na linha de comando: instala sem fechar a Central em uso e sem criar atalhos (para testar o pacote)
function ParaValer: Boolean;
var
  I: Integer;
begin
  Result := True;
  for I := 1 to ParamCount do
    if CompareText(ParamStr(I), '/teste') = 0 then
      Result := False;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  R: Integer;
begin
  Result := '';
  if not ParaValer then
    Exit;
  ExtractTemporaryFile('preparar.ps1');
  Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{tmp}\preparar.ps1') + '" -Destino "'
    + ExpandConstant('{app}') + '" -Pessoal "' + ExpandConstant('{localappdata}\Central de Cinema') + '"', '', SW_HIDE, ewWaitUntilTerminated, R);
end;

procedure CurUninstallStepChanged(Passo: TUninstallStep);
begin
  if (Passo = usPostUninstall) and ParaValer then
    DeleteFile(ExpandConstant('{userstartup}\{#Nome} (segundo plano).lnk'));
  if (Passo = usPostUninstall) and not UninstallSilent then
    if MsgBox('Apagar também as suas configurações, chaves e o modelo de transcrição?' + #13#10 + #13#10 +
              'Escolha Não se pretende instalar de novo. Os seus filmes e legendas não são tocados em nenhum caso.',
              mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      DelTree(ExpandConstant('{localappdata}\Central de Cinema'), True, True, True);
end;
