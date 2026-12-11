"""Janela própria da Central (pywebview, motor do Edge/WebView2), com a barra de título na cor do tema.

Uso: pythonw janela.py URL
Se algo falhar (pywebview ou WebView2 ausentes), abre no Edge em modo app, como antes.
"""
import ctypes
import os
import subprocess
import sys
from pathlib import Path

CENTRAL = Path(__file__).resolve().parent
DADOS = Path(os.environ.get("CENTRAL_DADOS") or CENTRAL / "dados")
ICONE = CENTRAL / "icone.ico"
janela = None
hwnd = 0


def edge_reserva(url):
    for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LOCALAPPDATA")):
        p = Path(base or "") / "Microsoft" / "Edge" / "Application" / "msedge.exe"
        if base and p.exists():
            subprocess.Popen([str(p), f"--app={url}", f"--user-data-dir={DADOS / 'janela'}", "--window-size=1240,860",
                              "--no-first-run", "--no-default-browser-check"])
            return
    import webbrowser
    webbrowser.open(url)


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
    pintar_barra("#120a0e")


def main():
    global janela
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
    try:
        if os.name == "nt":  # a barra de tarefas mostra o ícone da Central, não o do Python
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("CentralDeCinema.Painel")
        import webview
        webview.settings["ALLOW_DOWNLOADS"] = True
        janela = webview.create_window("Central de Cinema", url, js_api=Api(), width=1240, height=860,
                                       min_size=(900, 600), background_color="#120a0e", text_select=True)
        janela.events.shown += ao_mostrar
        webview.start(private_mode=False, storage_path=str(DADOS / "janela-webview"))
    except Exception as e:
        try:
            (DADOS / "janela.log").write_text(f"{type(e).__name__}: {e}", encoding="utf-8")
        except OSError:
            pass
        if not hwnd:  # a janela não chegou a abrir: usa o Edge
            edge_reserva(url)


if __name__ == "__main__":
    main()
