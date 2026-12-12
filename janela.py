"""Janela própria da Central (pywebview, motor do Edge/WebView2), com a barra de título na cor do tema.

Uso: pythonw janela.py URL
     python janela.py --atalho CAMINHO.lnk   (marca o atalho com a identidade do app, para fixar na barra de tarefas)
Se algo falhar (pywebview ou WebView2 ausentes), abre no Edge em modo app, como antes.
"""
import ctypes
import os
import subprocess
import sys
import threading
from pathlib import Path

from caminhos import CENTRAL, DADOS, EXE_JANELA, INSTALADO  # noqa: E402

ICONE = CENTRAL / "icone.ico"
APP_ID = "CentralDeCinema.App"  # identidade na barra de tarefas: igual na janela e nos atalhos
janela = None
hwnd = 0
estado = {"carregou": False, "falha": ""}


def edge_reserva(url):
    for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LOCALAPPDATA")):
        p = Path(base or "") / "Microsoft" / "Edge" / "Application" / "msedge.exe"
        if base and p.exists():
            subprocess.Popen([str(p), f"--app={url}", f"--user-data-dir={DADOS / 'janela'}", "--window-size=1240,860",
                              "--no-first-run", "--no-default-browser-check"])
            return
    import webbrowser
    webbrowser.open(url)


def anotar(texto):
    try:
        (DADOS / "janela.log").write_text(texto, encoding="utf-8")
    except OSError:
        pass


def motor_da_janela():
    """Pasta do WebView2 a usar: "" = a normal do Windows; None = não há nenhuma que funcione.
    Um antivírus pode apagar o msedgewebview2.exe e deixar o resto, e aí a janela fica em branco.
    O Edge guarda uma cópia igual, também assinada pela Microsoft, em EdgeCore."""
    def versoes(pasta):
        achadas = [p.parent for p in pasta.glob("*/msedgewebview2.exe") if p.parent.name[:1].isdigit()]
        return sorted(achadas, key=lambda p: [int(n) if n.isdigit() else 0 for n in p.name.split(".")])
    bases = [Path(os.environ[v]) / "Microsoft" for v in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA") if os.environ.get(v)]
    if any(versoes(b / "EdgeWebView" / "Application") for b in bases):
        return ""
    for b in bases:
        if achadas := versoes(b / "EdgeCore"):
            return str(achadas[-1])
    return None


def vigiar_motor(motor, espera=30):
    """Se o WebView2 falhar ou não carregar a tela, fecha a janela vazia; main() abre a Central no Edge."""
    from webview.platforms import edgechromium
    original = edgechromium.EdgeChrome.on_webview_ready

    def desistir(motivo):
        if estado["carregou"] or estado["falha"]:
            return
        estado["falha"] = motivo
        janela.destroy()

    def pronto(self, sender, args):
        if args.IsSuccess:
            return original(self, sender, args)
        threading.Thread(target=desistir, args=(str(args.InitializationException),), daemon=True).start()

    def carregou():
        estado["carregou"] = True
        anotar(f"ok, motor: {motor or 'do Windows'}")

    edgechromium.EdgeChrome.on_webview_ready = pronto
    janela.events.loaded += carregou
    relogio = threading.Timer(espera, desistir, args=(f"a tela não carregou em {espera} s",))
    relogio.daemon = True
    janela.events.shown += relogio.start
    janela.events.closed += relogio.cancel


def cor_hex(h):
    h = (h or "").strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return None
    try:
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    except ValueError:
        return None


def pintar_barra(cor):
    """Windows 11: cor da barra, do texto e botões claros/escuros (DWM)."""
    rgb = cor_hex(cor)
    if not hwnd or not rgb or os.name != "nt":
        return False
    r, g, b = rgb
    claro = (0.299 * r + 0.587 * g + 0.114 * b) > 150
    dwm = ctypes.windll.dwmapi
    def atributo(a, v):
        x = ctypes.c_int(v)
        return dwm.DwmSetWindowAttribute(ctypes.c_void_p(hwnd), a, ctypes.byref(x), 4)
    atributo(20, 0 if claro else 1)                      # modo escuro dos botões
    atributo(35, r | (g << 8) | (b << 16))               # cor da barra (COLORREF)
    atributo(36, 0x1A1A1A if claro else 0xFFFFFF)        # cor do título
    atributo(34, 0xFFFFFFFE)                             # sem borda colorida
    return True


def gravar_propriedades(loja, valores):
    """Grava propriedades System.AppUserModel.* num IPropertyStore (janela ou atalho)."""
    import uuid
    class Chave(ctypes.Structure):
        _fields_ = [("fmtid", ctypes.c_byte * 16), ("pid", ctypes.c_uint32)]
    class Valor(ctypes.Structure):  # PROPVARIANT com texto (VT_LPWSTR = 31)
        _fields_ = [("vt", ctypes.c_ushort), ("r", ctypes.c_ushort * 3), ("texto", ctypes.c_wchar_p), ("resto", ctypes.c_void_p)]
    vt = ctypes.cast(ctypes.cast(loja, ctypes.POINTER(ctypes.c_void_p))[0], ctypes.POINTER(ctypes.c_void_p))
    definir = ctypes.WINFUNCTYPE(ctypes.HRESULT, ctypes.c_void_p, ctypes.POINTER(Chave), ctypes.POINTER(Valor))(vt[6])
    confirmar = ctypes.WINFUNCTYPE(ctypes.HRESULT, ctypes.c_void_p)(vt[7])
    soltar = ctypes.WINFUNCTYPE(ctypes.c_ulong, ctypes.c_void_p)(vt[2])
    fmtid = (ctypes.c_byte * 16).from_buffer_copy(uuid.UUID("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3").bytes_le)
    try:
        for pid, texto in valores:
            definir(loja, ctypes.byref(Chave(fmtid, pid)), ctypes.byref(Valor(31, (0, 0, 0), texto, None)))
        confirmar(loja)
    finally:
        soltar(loja)


def abrir_loja(funcao, *args):
    import uuid
    ctypes.windll.ole32.CoInitialize(None)
    iid = ctypes.create_string_buffer(uuid.UUID("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99").bytes_le, 16)
    loja = ctypes.c_void_p()
    funcao.restype = ctypes.HRESULT
    funcao(*args, iid, ctypes.byref(loja))
    return loja


def identificar_janela():
    """Ao fixar na barra de tarefas, o Windows usa este nome, ícone e comando, e não os do Python."""
    exe = Path(sys.executable).with_name("pythonw.exe")
    comando, icone = f'"{exe}" "{CENTRAL / "servidor.py"}"', ICONE
    if INSTALADO:
        comando, icone = f'"{EXE_JANELA}"', EXE_JANELA
    loja = abrir_loja(ctypes.windll.shell32.SHGetPropertyStoreForWindow, ctypes.c_void_p(hwnd))
    gravar_propriedades(loja, [(2, comando), (4, "Central de Cinema"),
                               (3, f"{icone},0"), (5, APP_ID)])


def identificar_atalho(lnk):
    loja = abrir_loja(ctypes.windll.shell32.SHGetPropertyStoreFromParsingName, ctypes.c_wchar_p(str(lnk)), None, 2)
    gravar_propriedades(loja, [(5, APP_ID)])


class Api:
    def cor_barra(self, cor):
        return pintar_barra(cor)


def ao_mostrar():
    global hwnd
    try:
        hwnd = int(janela.native.Handle.ToInt64())
    except Exception:
        hwnd = ctypes.windll.user32.FindWindowW(None, "Central de Cinema") if os.name == "nt" else 0
    if hwnd and os.name == "nt" and ICONE.exists():
        u = ctypes.windll.user32
        u.LoadImageW.restype = ctypes.c_void_p
        for tipo, tam in ((1, 32), (0, 16)):  # ICON_BIG, ICON_SMALL
            h = u.LoadImageW(None, str(ICONE), 1, tam * 2 if tipo else tam, tam * 2 if tipo else tam, 0x10)
            if h:
                u.SendMessageW(ctypes.c_void_p(hwnd), 0x80, tipo, ctypes.c_void_p(h))
    if hwnd and os.name == "nt":
        try:
            identificar_janela()
        except OSError:
            pass  # só afeta o ícone ao fixar
    pintar_barra("#120a0e")


def main():
    global janela
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
    try:
        if os.name == "nt":  # a barra de tarefas mostra o ícone da Central, não o do Python
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
            motor = motor_da_janela()
            if motor is None:
                raise RuntimeError("o WebView2 não está neste computador")
        import webview
        webview.settings["ALLOW_DOWNLOADS"] = True
        janela = webview.create_window("Central de Cinema", url, js_api=Api(), width=1240, height=860,
                                       min_size=(900, 600), background_color="#120a0e", text_select=True)
        janela.events.shown += ao_mostrar
        if os.name == "nt":
            if motor:
                webview.settings["WEBVIEW2_RUNTIME_PATH"] = motor
            vigiar_motor(motor)
        webview.start(private_mode=False, storage_path=str(DADOS / "janela-webview"))
    except Exception as e:
        anotar(f"{type(e).__name__}: {e}")
        if not hwnd:  # a janela não chegou a abrir: usa o Edge
            edge_reserva(url)
            return
    if estado["falha"]:
        anotar("aberta pelo Edge: " + estado["falha"])
        edge_reserva(url)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--atalho":
        identificar_atalho(sys.argv[2])
    else:
        main()
