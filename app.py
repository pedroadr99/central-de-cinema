"""Entrada do app instalado. O mesmo programa faz tudo, conforme o primeiro argumento:

  CentralDeCinema.exe                     abre o painel (igual a servidor.py)
  CentralDeCinema.exe --janela URL        só a janela
  CentralMotor.exe --transcrever ...      transcrever.py     (tarefas da fila, com saída em texto)
  CentralMotor.exe --tradutor ...         tradutor.py
  CentralMotor.exe --ffsubsync ...        ffsubsync

No Mac é igual, sem o ".exe", com uma diferença: o processo que o Finder abre é a própria janela (senão, clicar no
app com o painel já em segundo plano não faria nada), e o servidor roda à parte, por CentralMotor --servidor.
"""
import multiprocessing
import os
import sys


def usar_certificados():
    """No Mac, o Python dentro do app não acha os certificados do sistema e todo download por https falha
    (CERTIFICATE_VERIFY_FAILED). Aponta para o cacert.pem do certifi, que vai junto no app; os programas que o app
    abre (yt-dlp, motor) herdam as variáveis."""
    try:
        import certifi
        ca = certifi.where()
        if os.path.isfile(ca):
            os.environ.setdefault("SSL_CERT_FILE", ca)
            os.environ.setdefault("REQUESTS_CA_BUNDLE", ca)
    except Exception:
        pass


if sys.platform == "darwin":
    usar_certificados()


def painel_aberto():
    """(porta, versão) do painel que já estiver rodando neste computador."""
    import json
    import os
    import urllib.request
    for porta in range(int(os.environ.get("CENTRAL_PORTA") or 8765), 8781):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{porta}/api/ping", timeout=1) as r:
                d = json.loads(r.read().decode())
            if d.get("app") == "central-cinema":
                return porta, d.get("versao", "")
        except (OSError, ValueError):
            continue
    return 0, ""


def trocar_painel_antigo(porta):
    """Depois de atualizar o app: fecha o painel da versão anterior, se ele não estiver no meio de uma tarefa."""
    import json
    import subprocess
    import time
    import urllib.request
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{porta}/api/estado", timeout=5) as r:
            if any(j["status"] in ("rodando", "cancelando") for j in json.loads(r.read().decode())["jobs"]):
                return False
        pids = subprocess.run(["/usr/sbin/lsof", "-ti", f"tcp:{porta}", "-sTCP:LISTEN"], capture_output=True, text=True,
                              timeout=15).stdout.split()
        for pid in pids:
            subprocess.run(["/bin/kill", pid], timeout=5)
        for _ in range(20):
            if painel_aberto()[0] != porta:
                return True
            time.sleep(0.25)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        pass
    return False


def abrir_no_mac():
    import subprocess
    import time
    import caminhos
    porta, versao = painel_aberto()
    if porta and versao != caminhos.versao() and trocar_painel_antigo(porta):
        porta = 0
    if not porta:
        subprocess.Popen([str(caminhos.EXE_MOTOR), "--servidor"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL, start_new_session=True, cwd=str(caminhos.Path.home()))
        for _ in range(240):  # a primeira abertura é mais lenta: o macOS confere o app inteiro
            porta, _v = painel_aberto()
            if porta:
                break
            time.sleep(0.25)
    sys.argv = [sys.argv[0], f"http://127.0.0.1:{porta or 8765}/"]
    import janela
    janela.main()


def main():
    modo = sys.argv[1] if len(sys.argv) > 1 else ""
    if sys.platform == "darwin" and getattr(sys, "frozen", False):
        if not modo.startswith("--"):
            return abrir_no_mac()
        if modo == "--servidor":
            sys.argv = [sys.argv[0], "--sem-janela", "--fundo"]
            import servidor
            return servidor.main()
    if modo in ("--janela", "--atalho", "--transcrever", "--tradutor", "--ffsubsync"):
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        for f in (sys.stdout, sys.stderr):
            if f:
                f.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
        if modo == "--janela":
            import janela
            return janela.main()
        if modo == "--atalho":
            import janela
            return janela.identificar_atalho(sys.argv[1])
        if modo == "--transcrever":
            import transcrever
            return transcrever.main()
        if modo == "--tradutor":
            import tradutor
            return tradutor.main()
        from ffsubsync import main as sincronizar
        return sincronizar()
    import servidor
    servidor.main()


if __name__ == "__main__":
    multiprocessing.freeze_support()
    sys.exit(main())
