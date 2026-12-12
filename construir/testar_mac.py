"""Testa o .app pronto num Mac (roda no GitHub Actions). Cada resultado vira uma anotação visível na página da execução.

Uso: python testar_mac.py "saida/Central de Cinema.app"
Sai com erro se algo essencial falhar; o que depende de a máquina ter placa de vídeo só avisa.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.request
from pathlib import Path

APP = Path(sys.argv[1]).resolve()
MOTOR, JANELA = APP / "Contents/MacOS/CentralMotor", APP / "Contents/MacOS/CentralDeCinema"
T = Path(tempfile.mkdtemp(prefix="central-teste-"))
PORTA = 8775
AMB = dict(os.environ, CENTRAL_DADOS=str(T / "pessoal/dados"), CENTRAL_PORTA=str(PORTA))
FRASE = "Good evening. Welcome to the cinema. The movie starts in ten minutes. Please find your seat and turn off your phone."
falhou, passou = [], []


def anota(nivel, titulo, texto):
    texto = str(texto)[-3000:].replace("%", "%25").replace("\r", "").replace("\n", "%0A")
    print(f"::{nivel} title={titulo}::{texto}", flush=True)


def teste(nome, essencial=True):
    def deco(f):
        t = time.time()
        try:
            r = f()
            passou.append(f"ok - {nome} ({time.time() - t:.0f}s): {str(r if r is not None else '')[-700:]}")
            print(passou[-1], flush=True)
        except BaseException as e:
            anota("error" if essencial else "warning", f"FALHOU - {nome}", f"{type(e).__name__}: {e}\n{traceback.format_exc()[-700:]}")
            if essencial:
                falhou.append(nome)
        return f
    return deco


def roda(*cmd, timeout=900, env=None):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, timeout=timeout, env={**AMB, **(env or {})})
    if r.returncode:
        raise RuntimeError(f"código {r.returncode}: {(r.stdout + r.stderr)[-1800:]}")
    return r.stdout + r.stderr


def api(rota, dados=None, timeout=60):
    q = urllib.request.Request(f"http://127.0.0.1:{PORTA}{rota}", data=json.dumps(dados).encode() if dados is not None else None,
                               headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(q, timeout=timeout) as r:
        return json.loads(r.read().decode())


def espera_tarefa(i, limite):
    fim = time.time() + limite
    while time.time() < fim:
        j = next(x for x in api("/api/estado?log=" + i)["jobs"] if x["id"] == i)
        if j["status"] not in ("fila", "rodando", "cancelando"):
            if j["status"] != "ok":
                raise RuntimeError(f"{j['status']}: {j['detalhe']}\n" + "\n".join(j["log"][-15:]))
            return j
        time.sleep(1)
    raise TimeoutError(f"passou de {limite}s: {j['detalhe']}\n" + "\n".join(j["log"][-10:]))


def palavras_certas(srt):
    t = Path(srt).read_text(encoding="utf-8").lower()
    achadas = [p for p in ("evening", "cinema", "movie", "minutes", "seat", "phone") if p in t]
    if len(achadas) < 4:
        raise RuntimeError(f"transcrição errada: {t[:400]}")
    return f"{len(achadas)} de 6 palavras; {t.count('-->')} falas"


@teste("assinatura do app")
def _():
    return roda("codesign", "--verify", "--deep", "--strict", "--verbose=1", APP)


@teste("abrir a janela (como o Finder faz)")
def _():
    (T / "pessoal").mkdir(parents=True, exist_ok=True)
    global proc
    proc = subprocess.Popen([str(JANELA)], env=AMB, stdout=open(T / "janela.txt", "w"), stderr=subprocess.STDOUT)
    for _ in range(360):
        try:
            p = api("/api/ping", timeout=2)
            break
        except OSError:
            time.sleep(0.5)
    else:
        raise RuntimeError("o painel não respondeu. " + (T / "janela.txt").read_text()[-1500:]
                           + "".join(f.read_text()[-800:] for f in (T / "pessoal").rglob("*.log")))
    time.sleep(12)
    if proc.poll() is not None:
        raise RuntimeError(f"a janela fechou sozinha ({proc.returncode}): " + (T / "janela.txt").read_text()[-1500:]
                           + "".join(f.read_text()[-800:] for f in (T / "pessoal").rglob("janela.log")))
    if (T / "pessoal/dados/janela.log").exists():
        raise RuntimeError((T / "pessoal/dados/janela.log").read_text())
    return p


@teste("janela visível na tela", essencial=False)
def _():
    import Quartz
    js = Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly, Quartz.kCGNullWindowID)
    nossas = [(j.get("kCGWindowOwnerName"), dict(j["kCGWindowBounds"])) for j in js if j.get("kCGWindowOwnerPID") == proc.pid]
    subprocess.run(["screencapture", "-x", "janela-mac.png"], timeout=30)
    if not nossas:
        raise RuntimeError("nenhuma janela do app na lista")
    return nossas


@teste("ferramentas e telas")
def _():
    f = {x["id"]: (x["instalada"], x["nova"]) for x in api("/api/ferramentas", timeout=180)["ferramentas"]}
    if not all(v[0] for v in f.values()):
        raise RuntimeError(f"ferramenta que não roda: {f}")
    for r in ("/", "/web/extra.js", "/web/ingrid/corpo.webp", "/icone.ico"):
        urllib.request.urlopen(f"http://127.0.0.1:{PORTA}{r}", timeout=10).read()
    return f, [(p["id"], p["ok"]) for p in api("/api/programas")["programas"]]


@teste("guardar chave no Keychain", essencial=False)
def _():
    api("/api/config", {"segredos": {"openai": "valor-de-teste"}})
    tem = api("/api/config")["tem"]["openai"]
    api("/api/config", {"segredos": {"openai": ""}})
    if not tem:
        raise RuntimeError("a chave não voltou")


@teste("preparar o vídeo de teste")
def _():
    ff = T / "pessoal/ferramentas/ffmpeg/bin/ffmpeg"
    roda("say", "-o", T / "fala.aiff", FRASE)
    roda(ff, "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=320x180:r=10", "-i", T / "fala.aiff", "-shortest",
         "-c:v", "libx264", "-c:a", "aac", T / "Filme ção (1999).mp4")
    roda(ff, "-y", "-v", "error", "-i", T / "fala.aiff", "-c:a", "libmp3lame", T / "fala.mp3")


VIDEO = T / "Filme ção (1999).mp4"


@teste("transcrever no processador (modelo pequeno)")
def _():
    d = T / "tiny"
    d.mkdir()
    for n in ("config.json", "weights.npz"):
        urllib.request.urlretrieve(f"https://huggingface.co/mlx-community/whisper-tiny/resolve/main/{n}", d / n)
    s = roda(MOTOR, "--transcrever", VIDEO, "--modelo", d, "--saida", T / "tiny.srt", "--idioma", "English", "--ffmpeg",
             T / "pessoal/ferramentas/ffmpeg/bin/ffmpeg", env={"CENTRAL_SEM_GPU": "1"})
    return palavras_certas(T / "tiny.srt") + " | " + s[-500:]


@teste("transcrever na placa de vídeo (modelo pequeno)", essencial=False)
def _():
    s = roda(MOTOR, "--transcrever", VIDEO, "--modelo", T / "tiny", "--saida", T / "tiny-gpu.srt", "--ffmpeg",
             T / "pessoal/ferramentas/ffmpeg/bin/ffmpeg")
    return palavras_certas(T / "tiny-gpu.srt") + " | " + s[-500:]


@teste("baixar o modelo medium pelo app (Baixar agora)")
def _():
    api("/api/complementos", {})
    fim = time.time() + 1200
    while time.time() < fim:
        e = api("/api/complementos")
        if not e["tarefa"]:
            break
        time.sleep(2)
    if not e["pronto"]:
        raise RuntimeError(str(e) + str([j["detalhe"] for j in api("/api/estado")["jobs"]][:3]))
    return f"{e['ocupado_mb']} MB"


@teste("transcrever com o modelo medium, pela fila do app", essencial=False)
def _():
    (T / "legendas").mkdir(exist_ok=True)
    api("/api/config", {"legendas": str(T / "legendas"), "vigia_ativo": False})
    r = api("/api/tarefa", {"tipo": "transcrever", "arquivos": [str(VIDEO)], "idioma": ""})
    j = espera_tarefa(r["ids"][0], 900)
    return palavras_certas(j["saidas"][0]) + " | " + " / ".join(j["log"][-12:])


@teste("sincronizar com ffsubsync e alass")
def _():
    leg = T / "Filme.eng.srt"
    shutil.copy(T / "tiny.srt", leg)
    r = api("/api/tarefa", {"tipo": "sincronizar", "video": str(VIDEO), "legendas": [str(leg)], "metodos": ["ffsubsync", "alass"], "idioma": "English"})
    j = espera_tarefa(r["ids"][0], 300)
    res = [(x["metodo"], x["status"], x.get("erro")) for x in j["resultados"]]
    if any(x[1] != "ok" for x in res):
        raise RuntimeError(f"{res}\n" + "\n".join(j["log"][-12:]))
    return res


@teste("tradutor e bibliotecas das APIs")
def _():
    return roda(MOTOR, "--tradutor", T / "tiny.srt", "PT-BR", T / "t.srt", "--motor", "claude_api", "--dry-run")[-300:]


@teste("abrir em segundo plano ao entrar no Mac", essencial=False)
def _():
    p = Path.home() / "Library/LaunchAgents/com.centraldecinema.plist"
    api("/api/config", {"iniciar_com_windows": True})
    t = p.read_text()
    api("/api/config", {"iniciar_com_windows": False})
    if str(MOTOR) not in t or p.exists():
        raise RuntimeError(t)


@teste("fechar a janela e abrir de novo com o painel rodando")
def _():
    proc.terminate()
    proc.wait(20)
    api("/api/ping")
    p2 = subprocess.Popen([str(JANELA)], env=AMB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(8)
    vivo = p2.poll() is None
    p2.terminate()
    if not vivo:
        raise RuntimeError("a segunda janela não ficou aberta")


subprocess.run(["pkill", "-f", "CentralMotor"])
for i in range(0, len(passou), 4):  # o GitHub mostra no máximo 10 anotações por etapa
    anota("notice", f"O que passou ({i // 4 + 1})", "\n".join(passou[i:i + 4]))
if falhou:
    anota("error", "Resultado", "Falhou: " + ", ".join(falhou))
    sys.exit(1)
anota("notice", "Resultado", "Tudo o que é essencial passou")
