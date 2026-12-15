# PyInstaller no Mac (Apple Silicon): gera saida/Kinoglaz.app. Rodado por .github/workflows/mac.yml.
from pathlib import Path
from PyInstaller.utils.hooks import collect_all

RAIZ = Path(SPECPATH).parent
VERSAO = (RAIZ / "VERSAO").read_text(encoding="utf-8").strip()
dados = [(str(RAIZ / n), ".") for n in ("interface.html", "icone.ico", "README.md", "VERSAO")]
dados += [(str(RAIZ / "web"), "web"), (str(RAIZ / "tools" / "ferramentas.zip"), ".")]
binarios, ocultos = [], ["servidor", "janela", "transcrever", "tradutor", "ingrid_chat"]
for pacote in ("ffsubsync", "webview", "mlx", "mlx_whisper", "tiktoken", "certifi"):  # certifi: cacert.pem para o https
    d, b, h = collect_all(pacote)
    dados += d; binarios += b; ocultos += h
ocultos = [h for h in ocultos if "torch" not in h and not h.startswith(("mlx.distributed", "mlx._distributed"))]

a = Analysis([str(RAIZ / "app.py")], pathex=[str(RAIZ)], binaries=binarios, datas=dados, hiddenimports=ocultos,
             excludes=["torch", "tensorflow", "matplotlib", "tkinter", "PyQt5", "PyQt6", "PySide6", "IPython", "pytest",
                       "faster_whisper", "ctranslate2"], noarchive=False)
pyz = PYZ(a.pure)
comum = dict(exclude_binaries=True, upx=False, target_arch="arm64")
janela = EXE(pyz, a.scripts, [], name="CentralDeCinema", console=False, **comum)
motor = EXE(pyz, a.scripts, [], name="CentralMotor", console=True, **comum)
pasta = COLLECT(janela, motor, a.binaries, a.datas, upx=False, name="CentralDeCinema")
BUNDLE(pasta, name="Kinoglaz.app", icon=str(RAIZ / "tools" / "icone.icns"),
       bundle_identifier="com.centraldecinema.app", version=VERSAO, info_plist={
           "CFBundleExecutable": "CentralDeCinema", "CFBundleDisplayName": "Kinoglaz",
           "LSBackgroundOnly": False, "LSMinimumSystemVersion": "14.0", "NSHighResolutionCapable": True,
           "NSAppTransportSecurity": {"NSAllowsLocalNetworking": True},
           "NSAppleEventsUsageDescription": "Para mostrar a janela de escolher pastas e arquivos na frente das outras.",
           "NSDownloadsFolderUsageDescription": "Para a Entrada juntar os filmes e legendas que você baixa.",
           "NSDesktopFolderUsageDescription": "Para abrir filmes e legendas que estejam na Mesa.",
           "NSDocumentsFolderUsageDescription": "Para abrir filmes e legendas que estejam em Documentos.",
           "NSRemovableVolumesUsageDescription": "Para cuidar dos filmes que ficam num HD externo.",
           "NSNetworkVolumesUsageDescription": "Para cuidar dos filmes que ficam num disco de rede."})
