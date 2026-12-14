"""Onde fica cada coisa, rodando pelos arquivos .py ou como app instalado (Windows ou Mac).

Como app instalado:
  programa      a pasta do instalador (o .exe, a interface e tools\\ com FFmpeg, yt-dlp, Deno e alass)
  DADOS         %LOCALAPPDATA%\\Kinoglaz\\dados (chaves, configurações, caches: sobrevivem às atualizações)
                No Mac: ~/Library/Application Support/Kinoglaz
  COMPLEMENTOS  %LOCALAPPDATA%\\Kinoglaz\\complementos (modelo de transcrição, baixado sob demanda)
"""
import os
import re
import shutil
import sys
import time
from pathlib import Path

INSTALADO = bool(getattr(sys, "frozen", False))
AQUI = Path(__file__).resolve().parent
CENTRAL = Path(getattr(sys, "_MEIPASS", AQUI)) if INSTALADO else AQUI  # interface, ícone, README
PROGRAMA = Path(sys.executable).resolve().parent if INSTALADO else AQUI
MAC = sys.platform == "darwin"
NOME_ANTIGO = "Central de Cinema"  # nome do app até a 1.3.3
_trava = None


def _pasta_pessoal():
    """%LOCALAPPDATA%\\Kinoglaz. Quem vem da 1.3.3 ou anterior tem a pasta com o nome antigo: aqui ela é renomeada
    (nada é copiado nem apagado). Se estiver em uso, o app segue com ela e tenta de novo na próxima abertura."""
    global _trava
    base = (Path.home() / "Library" / "Application Support" if MAC else Path(os.environ.get("LOCALAPPDATA") or Path.home()))
    nova, velha = base / "Kinoglaz", base / NOME_ANTIGO
    if not INSTALADO or os.environ.get("CENTRAL_DADOS"):
        return nova
    if os.environ.get("CENTRAL_PESSOAL"):  # tarefas da fila e janela: a mesma pasta de quem as abriu
        return Path(os.environ["CENTRAL_PESSOAL"])
    if velha.is_dir() and not velha.is_symlink() and not (nova / "dados").exists():
        for _ in range(8):  # logo depois de atualizar, a janela antiga ainda pode estar soltando os arquivos
            try:
                if nova.is_dir():
                    nova.rmdir()  # só sai se estiver vazia
                velha.rename(nova)
                break
            except OSError:
                if not velha.is_dir() or (nova / "dados").exists():  # outra cópia do app acabou de renomear
                    break
                time.sleep(0.5)
        else:
            if velha.is_dir():
                nova = velha
                if not MAC:  # aberto enquanto o app rodar: impede outra cópia de renomear a pasta no meio do uso
                    try:
                        _trava = open(velha / "em-uso.lock", "w")
                    except OSError:
                        pass
        if MAC and nova.is_dir() and not velha.exists():  # um painel da versão anterior ainda aberto continua gravando no lugar certo
            try:
                velha.symlink_to(nova, target_is_directory=True)
            except OSError:
                pass
    os.environ["CENTRAL_PESSOAL"] = str(nova)
    return nova


PESSOAL = _pasta_pessoal()
DADOS = Path(os.environ.get("CENTRAL_DADOS") or (PESSOAL / "dados" if INSTALADO else AQUI / "dados"))
COMPLEMENTOS = DADOS.parent / "complementos" if INSTALADO else AQUI / "tools" / "complementos"
_EXE = "" if MAC else ".exe"
EXE_JANELA = PROGRAMA / f"CentralDeCinema{_EXE}"  # sem janela preta: abre o painel
EXE_MOTOR = PROGRAMA / f"CentralMotor{_EXE}"      # o mesmo app em modo texto, para as tarefas da fila
IMPORTAR = DADOS.parent / "importar-de.txt"    # o instalador escreve aqui a pasta da versão antiga, se achar


def versao():
    try:
        return (CENTRAL / "VERSAO").read_text(encoding="utf-8").strip()
    except OSError:
        return ""


# No Mac o app não pode mudar por dentro (quebra a assinatura), então as ferramentas que se atualizam
# saem de um pacote do próprio app para a pasta pessoal na primeira abertura.
FERRAMENTAS = DADOS.parent / "ferramentas" if MAC else PROGRAMA / "tools"


def preparar_ferramentas():
    import zipfile
    pacote = CENTRAL / "ferramentas.zip"
    if not (INSTALADO and MAC and pacote.exists()):
        return
    with zipfile.ZipFile(pacote) as z:
        for i in z.infolist():
            alvo = FERRAMENTAS / i.filename
            if i.is_dir() or alvo.exists():
                continue
            alvo.parent.mkdir(parents=True, exist_ok=True)
            parte = alvo.with_name(f"{alvo.name}.{os.getpid()}.parte")
            with z.open(i) as de, open(parte, "wb") as para:
                shutil.copyfileobj(de, para, 1 << 20)
            parte.chmod(0o755)
            parte.replace(alvo)


def pasta_do_instalar_sh():
    """Mac: pasta da versão instalada pelo instalar.sh, lida do app que ele criou em ~/Applications."""
    for nome in ("Kinoglaz", NOME_ANTIGO):
        try:
            t = (Path.home() / "Applications" / f"{nome}.app" / "Contents" / "MacOS" / "central").read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if m := re.search(r'^cd "(.+)"$', t, re.M):
            return m.group(1)
    return ""


def importar_antiga():
    """Primeira abertura do app instalado: copia (não move) os dados de quem já usava a versão em pasta."""
    if not INSTALADO or (DADOS / "config.json").exists():
        return ""
    if IMPORTAR.exists():
        antiga = IMPORTAR.read_text(encoding="utf-8-sig").strip()
    else:
        antiga = pasta_do_instalar_sh() if MAC and "CENTRAL_DADOS" not in os.environ else ""
    if not antiga:
        return ""
    antiga = Path(antiga)
    origem = antiga / "dados"
    if not (origem / "config.json").exists():
        return ""
    provisorio = DADOS.with_name("dados-importando")
    shutil.rmtree(provisorio, ignore_errors=True)
    # fora: perfis das janelas (grandes e recriados sozinhos) e temporários
    shutil.copytree(origem, provisorio, ignore=lambda pasta, nomes: [
        n for n in nomes if Path(pasta) == origem and (n in ("janela", "janela-webview", "tmp") or n.endswith((".log", ".tmp")))])
    if DADOS.exists():  # só caches de uma abertura sem configuração; guarda por garantia
        DADOS.rename(DADOS.with_name(f"dados-anterior-{int(time.time())}"))
    provisorio.rename(DADOS)
    (DADOS / "pasta-antiga.txt").write_text(str(antiga), encoding="utf-8")
    IMPORTAR.unlink(missing_ok=True)
    return str(antiga)


def pasta_antiga():
    """Pasta da versão anterior, para continuar usando os atalhos (Plex, qBittorrent...) que ficavam nela."""
    try:
        return Path((DADOS / "pasta-antiga.txt").read_text(encoding="utf-8").strip())
    except OSError:
        return None


if INSTALADO:
    importar_antiga()
