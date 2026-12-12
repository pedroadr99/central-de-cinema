"""Onde fica cada coisa, rodando pelos arquivos .py ou como app instalado (CentralDeCinema.exe).

Como app instalado:
  programa      a pasta do instalador (o .exe, a interface e tools\\ com FFmpeg, yt-dlp, Deno e alass)
  DADOS         %LOCALAPPDATA%\\Central de Cinema\\dados (chaves, configurações, caches: sobrevivem às atualizações)
  COMPLEMENTOS  %LOCALAPPDATA%\\Central de Cinema\\complementos (modelo de transcrição, baixado sob demanda)
"""
import os
import shutil
import sys
import time
from pathlib import Path

INSTALADO = bool(getattr(sys, "frozen", False))
AQUI = Path(__file__).resolve().parent
CENTRAL = Path(getattr(sys, "_MEIPASS", AQUI)) if INSTALADO else AQUI  # interface, ícone, README
PROGRAMA = Path(sys.executable).resolve().parent if INSTALADO else AQUI
PESSOAL = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Central de Cinema"
DADOS = Path(os.environ.get("CENTRAL_DADOS") or (PESSOAL / "dados" if INSTALADO else AQUI / "dados"))
COMPLEMENTOS = DADOS.parent / "complementos" if INSTALADO else AQUI / "tools" / "complementos"
EXE_JANELA = PROGRAMA / "CentralDeCinema.exe"  # sem janela preta: abre o painel
EXE_MOTOR = PROGRAMA / "CentralMotor.exe"      # o mesmo app em modo texto, para as tarefas da fila
IMPORTAR = DADOS.parent / "importar-de.txt"    # o instalador escreve aqui a pasta da versão antiga, se achar


def versao():
    try:
        return (CENTRAL / "VERSAO").read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def importar_antiga():
    """Primeira abertura do app instalado: copia (não move) os dados de quem já usava a versão em pasta."""
    if not INSTALADO or not IMPORTAR.exists() or (DADOS / "config.json").exists():
        return ""
    antiga = Path(IMPORTAR.read_text(encoding="utf-8-sig").strip())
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
