"""Testa o instalador pronto num Windows limpo (roda no GitHub Actions; não use no seu PC: ele instala e desinstala).

Uso: python testar_windows.py saida/Instalar-Central-de-Cinema-X.exe
"""
import ctypes
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from teste_comum import AMB, FRASE, api, espera_tarefa, palavras_certas, resultado, roda, teste

if not os.environ.get("GITHUB_ACTIONS"):
    sys.exit("Este teste instala e desinstala a Central: rode só no GitHub Actions.")
INSTALADOR = Path(sys.argv[1]).resolve()
LOCAL = Path(os.environ["LOCALAPPDATA"])
APP, PESSOAL = LOCAL / "Programs/Central de Cinema", LOCAL / "Central de Cinema"
MOTOR, JANELA = APP / "CentralMotor.exe", APP / "CentralDeCinema.exe"
FFMPEG = APP / "tools/ffmpeg/bin/ffmpeg.exe"
T = Path(tempfile.mkdtemp(prefix="central-teste-"))
VIDEO = T / "Filme ção (1999).mp4"
SILENCIO = ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"]


def abre():
    subprocess.Popen([str(JANELA)], cwd=str(APP))
    for _ in range(120):
        try:
            return api("/api/ping", timeout=2)
        except OSError:
            time.sleep(0.5)
    raise RuntimeError("o painel não respondeu: " + "".join(f.read_text("utf-8", "replace")[-1500:] for f in PESSOAL.rglob("*.log")))


def janela_aberta():
    for _ in range(40):
        if ctypes.windll.user32.FindWindowW(None, "Central de Cinema"):
            return True
        time.sleep(0.5)
    return False


@teste("instalar")
def _():
    roda(INSTALADOR, *SILENCIO, timeout=600)
    if not JANELA.exists() or not MOTOR.exists():
        raise RuntimeError("os programas não foram instalados")
    return f"{sum(f.stat().st_size for f in APP.rglob('*') if f.is_file()) // 2**20} MB"


@teste("nada pessoal no pacote")
def _():
    ruins = [str(f.relative_to(APP)) for f in APP.rglob("*") if f.name.lower() in (".env", "historico.json", "biblioteca.json")
             or f.suffix.lower() in (".env", ".key") or f.relative_to(APP).parts[0] == "dados"]
    ruins += [str(f) for f in APP.rglob("*.json") if re.search(r"dpapi:|keychain:", f.read_text("utf-8", "replace"))]
    if ruins:
        raise RuntimeError(str(ruins))


@teste("abrir o app")
def _():
    return abre()


@teste("computador novo: o assistente da Ingrid vai abrir")
def _():
    if api("/api/config")["configurado"] is not False:  # é isso que web/assistente.js olha para abrir sozinho
        raise RuntimeError("o app achou que este computador já estava configurado")


@teste("janela na tela", essencial=False)
def _():
    if not janela_aberta():
        log = PESSOAL / "dados/janela.log"
        raise RuntimeError("nenhuma janela. " + (log.read_text("utf-8", "replace") if log.exists() else ""))


@teste("ferramentas e telas")
def _():
    f = {x["id"]: (x["instalada"], x["nova"]) for x in api("/api/ferramentas", timeout=180)["ferramentas"]}
    if not all(v[0] for v in f.values()):
        raise RuntimeError(f"ferramenta que não roda: {f}")
    if "modelo" not in f:
        raise RuntimeError("o Whisper não aparece em Ferramentas")
    for r in ("/", "/web/extra.js", "/web/redesign.js", "/web/redesign.css", "/web/fontes/sofia-sans.woff2", "/web/ingrid/corpo.webp", "/icone.ico"):
        urllib.request.urlopen(f"http://127.0.0.1:8765{r}", timeout=10).read()
    return f


@teste("guardar chave criptografada")
def _():
    api("/api/config", {"segredos": {"openai": "valor-de-teste"}})
    if not api("/api/config")["tem"]["openai"] or "valor-de-teste" in (PESSOAL / "dados/config.json").read_text("utf-8"):
        raise RuntimeError("a chave não foi guardada, ou ficou sem criptografia")


@teste("preparar o vídeo de teste")
def _():
    roda("powershell", "-NoProfile", "-Command", "Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
         f"$s.SetOutputToWaveFile('{T / 'fala.wav'}'); $s.Speak('{FRASE}'); $s.Dispose()")
    roda(FFMPEG, "-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=10", "-i", T / "fala.wav", "-shortest",
         "-c:v", "libx264", "-c:a", "aac", VIDEO)


@teste("baixar o modelo medium pelo app (Baixar agora)")
def _():
    api("/api/complementos", {})
    fim = time.time() + 1500
    while time.time() < fim:
        e = api("/api/complementos")
        if not e["tarefa"]:
            break
        time.sleep(2)
    if not e["pronto"]:
        raise RuntimeError(str(e) + str([j["detalhe"] for j in api("/api/estado")["jobs"]][:3]))
    return f"{e['ocupado_mb']} MB"


@teste("transcrever com o modelo medium, pela fila do app")
def _():
    (T / "legendas").mkdir(exist_ok=True)
    api("/api/config", {"legendas": str(T / "legendas"), "vigia_ativo": False})
    r = api("/api/tarefa", {"tipo": "transcrever", "arquivos": [str(VIDEO)], "idioma": ""})
    j = espera_tarefa(r["ids"][0], 1200)
    shutil.copy(j["saidas"][0], T / "Filme.eng.srt")
    return palavras_certas(j["saidas"][0]) + " | " + " / ".join(j["log"][-6:])


@teste("sincronizar com ffsubsync e alass")
def _():
    r = api("/api/tarefa", {"tipo": "sincronizar", "video": str(VIDEO), "legendas": [str(T / "Filme.eng.srt")],
                            "metodos": ["ffsubsync", "alass"], "idioma": "English"})
    j = espera_tarefa(r["ids"][0], 300)
    res = [(x["metodo"], x["status"], x.get("erro")) for x in j["resultados"]]
    if any(x[1] != "ok" for x in res):
        raise RuntimeError(f"{res}\n" + "\n".join(j["log"][-12:]))
    return res


@teste("cena do filme no topo da Biblioteca")
def _():
    pasta = T / "acervo" / VIDEO.stem
    pasta.mkdir(parents=True, exist_ok=True)
    shutil.copy(VIDEO, pasta / VIDEO.name)
    api("/api/config", {"biblioteca": str(T / "acervo")})
    api("/api/biblioteca/ler", {})
    for _ in range(60):
        filmes = api("/api/biblioteca")["filmes"]
        if filmes:
            break
        time.sleep(1)
    with urllib.request.urlopen(f"http://127.0.0.1:8765/api/cena/{filmes[0]['id']}/0", timeout=120) as r:
        foto = r.read()
    if foto[:2] != b"\xff\xd8":
        raise RuntimeError("a cena não veio como foto")
    return f"{len(foto) // 1024} KB"


@teste("reinstalar o yt-dlp quando ele some (antivírus)")
def _():
    arq = APP / "tools/yt-dlp/yt-dlp.exe"
    arq.unlink()
    r = api("/api/atualizar", {"ferramenta": "yt-dlp"})
    j = espera_tarefa(r["ids"][0], 300)
    if not arq.exists():
        raise RuntimeError(str(j["log"][-6:]))
    return j["detalhe"]


@teste("tradutor e bibliotecas das APIs")
def _():
    return roda(MOTOR, "--tradutor", T / "Filme.eng.srt", "PT-BR", T / "t.srt", "--motor", "claude_api", "--dry-run")[-300:]


@teste("instalar por cima com o app aberto (atualização)")
def _():
    antes = json.loads((PESSOAL / "dados/config.json").read_text("utf-8"))
    roda(INSTALADOR, *SILENCIO, timeout=600)
    try:
        api("/api/ping", timeout=3)
        raise RuntimeError("o instalador não fechou o app que estava aberto")
    except OSError:
        pass
    abre()
    c = api("/api/config")
    if c["legendas"] != antes["legendas"] or not c["tem"]["openai"] or not api("/api/complementos")["pronto"]:
        raise RuntimeError("as configurações, a chave ou o modelo não sobreviveram à atualização")


@teste("desinstalar sem apagar os dados da pessoa")
def _():
    roda(next(APP.glob("unins*.exe")), *SILENCIO, timeout=300)
    for _ in range(60):  # o desinstalador continua num processo à parte
        if not APP.exists():
            break
        time.sleep(1)
    sobrou = [str(f.relative_to(APP)) for f in APP.rglob("*") if f.is_file()] if APP.exists() else []
    if sobrou or not (PESSOAL / "dados/config.json").exists():
        raise RuntimeError(f"sobrou {sobrou[:10]}" if sobrou else "apagou as configurações")


resultado()
