"""Testa o .app pronto num Mac (roda no GitHub Actions). Cada resultado vira uma anotação visível na página da execução.

Uso: python testar_mac.py "saida/Kinoglaz.app"
Sai com erro se algo essencial falhar; o que depende de a máquina ter placa de vídeo só avisa.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from teste_comum import AMB, FRASE, api, espera_tarefa, palavras_certas, resultado, roda, teste

# Os downloads feitos por este script (modelo tiny) usam os certificados do certifi: o Python do python.org na máquina
# de montagem não acha os do sistema. Só neste processo; o app testado não herda isso e precisa achar os seus sozinho.
try:
    import ssl
    import certifi
    urllib.request.install_opener(urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=certifi.where()))))
except ImportError:
    pass

APP = Path(sys.argv[1]).resolve()
MOTOR, JANELA = APP / "Contents/MacOS/CentralMotor", APP / "Contents/MacOS/CentralDeCinema"
T = Path(tempfile.mkdtemp(prefix="central-teste-"))
PORTA = 8775
AMB.update(CENTRAL_DADOS=str(T / "pessoal/dados"), CENTRAL_PORTA=str(PORTA))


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


@teste("computador novo: o assistente da Ingrid vai abrir")
def _():
    if api("/api/config")["configurado"] is not False:  # é isso que web/assistente.js olha para abrir sozinho
        raise RuntimeError("o app achou que este computador já estava configurado")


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
    if "modelo" not in f:
        raise RuntimeError("o Whisper não aparece em Ferramentas")
    for r in ("/", "/web/extra.js", "/web/redesign.js", "/web/redesign.css", "/web/fontes/sofia-sans.woff2", "/web/ingrid/corpo.webp", "/icone.ico"):
        urllib.request.urlopen(f"http://127.0.0.1:{PORTA}{r}", timeout=10).read()
    return f, [(p["id"], p["ok"]) for p in api("/api/programas")["programas"]]


@teste("botão do Letterboxd")
def _():
    if "letterboxd" not in [a["id"] for a in api("/api/estado")["apps"]]:
        raise RuntimeError("o botão não aparece")
    if not all(api("/api/abrir", d).get("ok") for d in ({"app": "letterboxd"}, {"app": "letterboxd", "tmdb": "54384"})):
        raise RuntimeError("não abriu o navegador")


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
    roda(ff, "-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=10", "-i", T / "fala.aiff", "-shortest",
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


@teste("filme sem som: erro claro e botão Copiar erro")
def _():
    mudo = T / "Mudo ção (2000).mp4"
    roda(T / "pessoal/ferramentas/ffmpeg/bin/ffmpeg", "-y", "-v", "error", "-i", VIDEO, "-an", "-c:v", "copy", mudo)
    r = api("/api/tarefa", {"tipo": "sincronizar", "video": str(mudo), "legendas": [str(T / "Filme.eng.srt")], "metodos": ["alass"], "idioma": "English"})
    try:
        espera_tarefa(r["ids"][0], 60)
    except RuntimeError as e:
        if "não tem som" not in str(e):
            raise
    else:
        raise RuntimeError("o arquivo sem som passou")
    if not api("/api/copiar_erro", {"id": r["ids"][0]}).get("ok"):
        raise RuntimeError("não copiou")
    texto = roda("pbpaste", env={"LC_CTYPE": "UTF-8"})
    if "Mudo ção" not in texto or "não tem som" not in texto or "Registro:" not in texto:
        raise RuntimeError("texto copiado errado: " + texto[:400])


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
    with urllib.request.urlopen(f"http://127.0.0.1:{PORTA}/api/cena/{filmes[0]['id']}/0", timeout=120) as r:
        foto = r.read()
    if foto[:2] != b"\xff\xd8":
        raise RuntimeError("a cena não veio como foto")
    return f"{len(foto) // 1024} KB"


@teste("reinstalar o yt-dlp quando ele some (antivírus)")
def _():
    arq = T / "pessoal/ferramentas/yt-dlp/yt-dlp_macos"
    arq.unlink()
    r = api("/api/atualizar", {"ferramenta": "yt-dlp"})
    j = espera_tarefa(r["ids"][0], 300)
    if not arq.exists():
        raise RuntimeError(str(j["log"][-6:]))
    return j["detalhe"]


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


@teste("vindo da Central de Cinema: os dados passam para a pasta Kinoglaz")
def _():
    casa = T / "casa"
    suporte = casa / "Library/Application Support"
    velha = suporte / "Central de Cinema"
    (velha / "dados").mkdir(parents=True)
    shutil.copy(T / "pessoal/dados/config.json", velha / "dados/config.json")
    (velha / "ferramentas").symlink_to(T / "pessoal/ferramentas")
    amb = {k: v for k, v in AMB.items() if not k.startswith("CENTRAL_")}
    amb.update(HOME=str(casa), CENTRAL_PORTA="8778")
    p = subprocess.Popen([str(MOTOR), "--servidor"], env=amb, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(240):
            try:
                with urllib.request.urlopen("http://127.0.0.1:8778/api/config", timeout=2) as r:
                    c = json.loads(r.read().decode())
                break
            except OSError:
                time.sleep(0.5)
        else:
            raise RuntimeError("o painel não respondeu")
    finally:
        p.terminate()
    if not (suporte / "Kinoglaz/dados/config.json").exists() or not velha.is_symlink():
        raise RuntimeError(f"a pasta não foi renomeada: {[str(x) for x in suporte.iterdir()]}")
    if c["legendas"] != str(T / "legendas"):
        raise RuntimeError("as configurações não passaram: " + c["legendas"])


resultado()
