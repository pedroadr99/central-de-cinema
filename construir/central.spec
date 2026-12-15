# PyInstaller: gera saida/CentralDeCinema com dois programas que dividem os mesmos arquivos.
#   CentralDeCinema.exe  sem janela preta (o que a pessoa abre)
#   CentralMotor.exe     modo texto, usado pela fila (transcrever, traduzir, sincronizar)
from pathlib import Path
from PyInstaller.utils.hooks import collect_all, collect_data_files

RAIZ = Path(SPECPATH).parent
dados = [(str(RAIZ / n), ".") for n in ("interface.html", "icone.ico", "README.md", "VERSAO", "vigia.ps1")]
dados += [(str(RAIZ / "web"), "web")]
binarios, ocultos = [], ["servidor", "janela", "transcrever", "tradutor", "ingrid_chat", "tkinter", "tkinter.filedialog"]
for pacote in ("ffsubsync", "webview", "ctranslate2", "webrtcvad"):
    d, b, h = collect_all(pacote)
    dados += d; binarios += b; ocultos += h
dados += collect_data_files("faster_whisper")

a = Analysis([str(RAIZ / "app.py")], pathex=[str(RAIZ)], binaries=binarios, datas=dados, hiddenimports=ocultos,
             excludes=["torch", "tensorflow", "matplotlib", "PyQt5", "PyQt6", "PySide6", "IPython", "pytest"], noarchive=False)
pyz = PYZ(a.pure)
comum = dict(exclude_binaries=True, icon=str(RAIZ / "icone.ico"), upx=False, version=str(RAIZ / "construir" / "versao.txt"))
janela = EXE(pyz, a.scripts, [], name="CentralDeCinema", console=False, **comum)
motor = EXE(pyz, a.scripts, [], name="CentralMotor", console=True, **comum)
COLLECT(janela, motor, a.binaries, a.datas, upx=False, name="CentralDeCinema")
