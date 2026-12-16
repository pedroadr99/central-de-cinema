; Instalador do Kinoglaz (Inno Setup 6). Gerado por construir.ps1.
; Instala só para o usuário atual, sem pedir administrador. As configurações ficam fora da pasta do programa,
; então atualizar ou reinstalar não mexe nelas.
#ifndef Versao
  #define Versao "1.0.0"
#endif
#define Nome "Kinoglaz"
; nome do app até a 1.3.3: o AppId é o mesmo, e preparar.ps1 traz a pasta do programa para o nome novo
#define NomeAntigo "Central de Cinema"

[Setup]
AppId={{7C1E0E2B-5B0D-4F0C-9C55-CE27A1C13E10}
AppName={#Nome}
AppVersion={#Versao}
AppPublisher=Kinoglaz
DefaultDirName={code:PastaDoPrograma}
UsePreviousAppDir=no
UsePreviousGroup=no
DefaultGroupName={#Nome}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=..\saida
OutputBaseFilename=Instalar-Kinoglaz-{#Versao}
SetupIconFile=..\icone.ico
UninstallDisplayIcon={app}\CentralDeCinema.exe
Compression=lzma2/max
SolidCompression=yes
LZMANumBlockThreads=4
WizardStyle=modern
; preparar.ps1 fecha o Kinoglaz antes; se algo ainda prender um arquivo, o instalador fecha sozinho (Gerenciador de Reinício)
CloseApplications=force
CloseApplicationsFilter=*.exe,*.dll,*.pyd
RestartApplications=no

[Languages]
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "area"; Description: "Criar um atalho na área de trabalho"

[InstallDelete]
; numa atualização, tira as bibliotecas da versão anterior antes de copiar as novas
Type: filesandordirs; Name: "{app}\_internal"
; atalhos com o nome antigo
Type: files; Name: "{autodesktop}\{#NomeAntigo}.lnk"; Check: ParaValer
Type: files; Name: "{userprograms}\{#NomeAntigo}\{#NomeAntigo}.lnk"; Check: ParaValer
Type: dirifempty; Name: "{userprograms}\{#NomeAntigo}"; Check: ParaValer

[Dirs]
; a pasta pode já existir (veio renomeada): sem isto a desinstalação a deixaria vazia para trás
Name: "{app}"; Flags: uninsalwaysuninstall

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
Filename: "{app}\CentralDeCinema.exe"; Parameters: "--instalador"; Description: "Abrir o {#Nome}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C taskkill /F /T /IM CentralDeCinema.exe & taskkill /F /T /IM CentralMotor.exe"; Flags: runhidden; RunOnceId: "fechar"
; a Kinoglaz Vigia (programa leve à parte): sai do Agendador de Tarefas; o script se encerra sozinho sem o programa
Filename: "{sys}\schtasks.exe"; Parameters: "/Delete /TN ""Kinoglaz Vigia"" /F"; Flags: runhidden; RunOnceId: "vigia"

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

// A mesma pasta de antes; quem está na pasta padrão com o nome antigo passa para a de nome novo.
function PastaDoPrograma(Param: String): String;
var
  Antes: String;
begin
  Result := ExpandConstant('{localappdata}\Programs\{#Nome}');
  if RegQueryStringValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{7C1E0E2B-5B0D-4F0C-9C55-CE27A1C13E10}_is1',
      'Inno Setup: App Path', Antes) and (Antes <> '') then
    if CompareText(RemoveBackslashUnlessRoot(Antes), ExpandConstant('{localappdata}\Programs\{#NomeAntigo}')) <> 0 then
      Result := Antes;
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
    + ExpandConstant('{app}') + '" -Pessoal "' + ExpandConstant('{localappdata}\{#Nome}') + '" -DestinoAntigo "'
    + ExpandConstant('{localappdata}\Programs\{#NomeAntigo}') + '" -PessoalAntigo "' + ExpandConstant('{localappdata}\{#NomeAntigo}') + '"', '', SW_HIDE, ewWaitUntilTerminated, R);
end;

procedure CurUninstallStepChanged(Passo: TUninstallStep);
begin
  if (Passo = usPostUninstall) and ParaValer then
  begin
    DeleteFile(ExpandConstant('{userstartup}\{#Nome} (segundo plano).lnk'));
    DeleteFile(ExpandConstant('{userstartup}\Kinoglaz Vigia.lnk'));
    DeleteFile(ExpandConstant('{userstartup}\{#NomeAntigo} (segundo plano).lnk'));
  end;
  if (Passo = usPostUninstall) and not UninstallSilent then
    if MsgBox('Apagar também as suas configurações, chaves e o modelo de transcrição?' + #13#10 + #13#10 +
              'Escolha Não se pretende instalar de novo. Os seus filmes e legendas não são tocados em nenhum caso.',
              mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
    begin
      DelTree(ExpandConstant('{localappdata}\{#Nome}'), True, True, True);
      DelTree(ExpandConstant('{localappdata}\{#NomeAntigo}'), True, True, True);
    end;
end;
