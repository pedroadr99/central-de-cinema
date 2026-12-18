"""Central de Cinema: painel local para Whisper, DeepL e yt-dlp.

Roda em http://127.0.0.1:8765 e abre numa janela própria (modo app do Edge).
Só usa a biblioteca padrão do Python. Os scripts originais não são alterados:
o painel chama o Whisper e o deepl_srt_translate.py com os mesmos argumentos
dos atalhos .cmd.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import uuid
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from queue import Queue

import biblioteca
import cena
import complementos
import organizador
import letterboxd
import plex
import textos
from caminhos import (CENTRAL, DADOS, EXE_JANELA, EXE_MOTOR, INSTALADO, PROGRAMA, pasta_antiga, preparar_ferramentas,
                      versao)
from caminhos import FERRAMENTAS as PASTA_FERRAMENTAS
from textos import t

APP_ID = "central-cinema"
CINEMA = CENTRAL.parent
if INSTALADO:  # os atalhos de programas (Plex, qBittorrent...) continuam na pasta da versão antiga, se houver
    CINEMA = pasta_antiga().parent if pasta_antiga() else PROGRAMA
TMP = DADOS / "tmp"
HIST = DADOS / "historico.json"
LOG = DADOS / "servidor.log"

# Ferramentas: numa instalação nova (instalar.ps1) ficam todas em Central\tools.
# Na instalação original do Pedro ficam na pasta de cima (Cinema\whisper310, Cinema\ffmpeg...).
# No Mac (instalar.sh) os programas vêm do Homebrew e o Whisper é o mlx-whisper, feito para o Apple Silicon.
MAC = sys.platform == "darwin"
TOOLS = PASTA_FERRAMENTAS if INSTALADO else CENTRAL / "tools"
_LEGADO = not INSTALADO and (CINEMA / "whisper310" / "Scripts" / "python.exe").exists() and not (TOOLS / "whisper-venv").exists()
BASE = CINEMA if _LEGADO else TOOLS
VENV_BIN = "bin" if MAC else "Scripts"
EXE = "" if MAC else ".exe"


def _brew(nome):
    return Path(shutil.which(nome) or f"/opt/homebrew/bin/{nome}")


PYTHON = BASE / ("whisper310" if _LEGADO else "whisper-venv") / VENV_BIN / f"python{EXE}"
MODEL_DIR = BASE / "modelos"
if INSTALADO and MAC:
    preparar_ferramentas()
    FFMPEG_BIN, YTDLP, DENO = TOOLS / "ffmpeg" / "bin", TOOLS / "yt-dlp" / "yt-dlp_macos", TOOLS / "deno" / "deno"
elif MAC:
    FFMPEG_BIN = _brew("ffmpeg").parent
    YTDLP = _brew("yt-dlp")
    DENO = _brew("deno")
else:
    FFMPEG_BIN = BASE / "ffmpeg" / "bin"
    YTDLP = BASE / "yt-dlp" / "yt-dlp.exe"
    DENO = BASE / "deno" / "deno.exe"
FFMPEG = FFMPEG_BIN / f"ffmpeg{EXE}"
FFPROBE = FFMPEG_BIN / f"ffprobe{EXE}"
LEGENDAS_PADRAO = Path(r"D:\Legendas") if not MAC and Path("D:/").exists() else Path.home() / ("Movies" if MAC else "Videos") / "Legendas"  # nome de pasta: fica igual em qualquer idioma


def pasta_legendas() -> Path:
    """Onde ficam as legendas feitas pelo Whisper e pelo tradutor (Configurações > Pastas)."""
    try:
        return Path(biblioteca.config().get("legendas") or LEGENDAS_PADRAO)
    except Exception:
        return LEGENDAS_PADRAO
MODELO = "medium"
FFSUBSYNC = EXE_MOTOR if INSTALADO else TOOLS / "ffsubsync-venv" / VENV_BIN / f"ffsubsync{EXE}"
ALASS = TOOLS / "alass" / f"alass-cli{EXE}"
if MAC and not ALASS.exists():
    ALASS = Path(shutil.which("alass-cli") or shutil.which("alass") or ALASS)
SUBTITLE_EDIT = CINEMA / "Aplicativos" / "Subtitle Edit" / "SubtitleEdit.exe"  # só no Windows (legado)
CACHE_WHISPER = DADOS / "cache-whisper"

APPS = [
    ("qbittorrent", "qBittorrent", "Abrir qBittorrent.lnk"),
    ("subtitleedit", "Subtitle Edit", "Abrir Subtitle Edit.lnk"),
    ("letterboxd", "Letterboxd", "https://letterboxd.com/"),  # é um site: abre no navegador
    ("bitsearch", "bitsearch", "https://bitsearch.eu/"),
    ("rutracker", "RuTracker", "https://rutracker.net/forum/index.php"),
]
PADRAO_APPS = {"plex": "/Applications/Plex Media Server.app", "qbittorrent": "/Applications/qBittorrent.app"} if MAC else {  # onde cada um se instala, para quem não tem os atalhos na pasta
    "plex": r"%ProgramFiles%\Plex\Plex Media Server\Plex Media Server.exe",
    "qbittorrent": r"%ProgramFiles%\qBittorrent\qbittorrent.exe",
    "subtitleedit": r"%ProgramFiles%\Subtitle Edit\SubtitleEdit.exe"}


def caminho_app(aid, lnk):
    if (CINEMA / lnk).exists():
        return CINEMA / lnk
    p = Path(os.path.expandvars(PADRAO_APPS.get(aid, "")))
    return p if p.is_file() or p.suffix == ".app" and p.exists() else None


APPS = [a for a in APPS if a[2].startswith("https://") or caminho_app(a[0], a[2])]  # só os programas que existem neste PC


def logo_app(aid):
    """Ícone de cada programa ou site, em web/logos: SVG de uma cor só, pintado na cor do tema pela interface
    (letterboxd, qbittorrent e subtitleedit do Simple Icons, CC0; bitsearch, plex e rutracker desenhados aqui)."""
    return next((f"/web/logos/{p.name}" for p in sorted((CENTRAL / "web" / "logos").glob(f"{aid}.*"))), "")

NO_WINDOW = 0 if MAC else 0x08000000  # CREATE_NO_WINDOW (no Mac tem de ser 0)
PORTAS = range(int(os.environ.get("CENTRAL_PORTA") or 8765), 8781)

DADOS.mkdir(parents=True, exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except OSError:
        pass


# ---------------------------------------------------------------- tarefas
lock = threading.RLock()
jobs = {}          # id -> dict
ordem = []         # ids, mais novo no fim
procs = {}         # id -> Popen em execução
filas = {"legendas": Queue(), "downloads": Queue(), "ferramentas": Queue(), "sincronia": Queue()}
gpu_lock = threading.Lock()  # um Whisper por vez na placa de vídeo
ultimo_ping = time.time()


salvar_lock = threading.Lock()


def salvar_historico():
    with lock:
        dados = [jobs[i] for i in ordem[-150:]]
        texto = json.dumps(dados, ensure_ascii=False, indent=1)
    with salvar_lock:
        tmp = HIST.with_suffix(".tmp")
        for tentativa in range(5):
            try:
                tmp.write_text(texto, encoding="utf-8")
                os.replace(tmp, HIST)
                return
            except OSError as e:
                if tentativa == 4:
                    log(f"não consegui salvar o histórico: {e}")
                time.sleep(0.2)


def carregar_historico():
    if not HIST.exists():
        return
    try:
        dados = json.loads(HIST.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    for j in dados:
        if j.get("status") in ("fila", "rodando", "cancelando"):
            if j.get("status") == "cancelando":
                j["status"], j["detalhe"] = "cancelado", t("srv.cancelado_voce")
            else:
                # o painel foi fechado no meio: a tarefa volta para a fila e recomeça sozinha
                j.update(status="fila", detalhe=t("srv.fila_retomada"), pct=0.0, etapa=0, inicio=None)
                retomar.append(j["id"])
        jobs[j["id"]] = j
        ordem.append(j["id"])


retomar = []


def retomar_fila():
    for jid in retomar:
        j = jobs.get(jid)
        if j and j.get("fila") in filas:
            filas[j["fila"]].put(jid)
        elif j:
            j.update(status="interrompido", detalhe=t("srv.painel_foi_fechado_antes"))


def novo_job(tipo, titulo, etapas, params, fila):
    j = {
        "id": uuid.uuid4().hex[:10], "tipo": tipo, "titulo": titulo,
        "etapas": etapas, "etapa": 0, "status": "fila", "pct": 0.0,
        "detalhe": "Na fila", "log": [], "saidas": [], "params": params,
        "criado": time.time(), "inicio": None, "fim": None, "fila": fila,
    }
    with lock:
        jobs[j["id"]] = j
        ordem.append(j["id"])
    filas[fila].put(j["id"])
    salvar_historico()
    return j


def atualiza(j, **kw):
    with lock:
        j.update(kw)


def anota(j, linha):
    linha = linha.rstrip()
    if not linha:
        return
    with lock:
        j["log"].append(linha)
        if len(j["log"]) > 300:
            del j["log"][:-300]


class Cancelado(Exception):
    pass


def rodar(j, cmd, ao_ler=None, env=None, cwd=None):
    """Executa um processo sem janela, lendo a saída linha a linha (\\r ou \\n)."""
    if j["status"] == "cancelando":
        raise Cancelado()
    e = dict(os.environ)
    e["PYTHONIOENCODING"] = "utf-8"
    e["PYTHONUNBUFFERED"] = "1"
    e["PATH"] = os.pathsep.join([str(DENO.parent), str(FFMPEG_BIN), str(YTDLP.parent), e.get("PATH", "")])
    e["KINOGLAZ_IDIOMA"] = textos.idioma()  # mensagens do tradutor e do motor no idioma do app
    if env:
        e.update(env)
    anota(j, "> " + " ".join(f'"{c}"' if " " in str(c) else str(c) for c in cmd))
    p = subprocess.Popen([str(c) for c in cmd], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         stdin=subprocess.DEVNULL, env=e, cwd=cwd, creationflags=NO_WINDOW,
                         start_new_session=MAC)
    with lock:
        procs[j["id"]] = p
    buf = b""
    try:
        while True:
            bloco = p.stdout.read1(4096) if hasattr(p.stdout, "read1") else p.stdout.read(1)
            if not bloco:
                break
            buf += bloco
            partes = re.split(rb"[\r\n]", buf)
            buf = partes.pop()
            for parte in partes:
                linha = parte.decode("utf-8", "replace").strip()
                if not linha:
                    continue
                if ao_ler:
                    try:
                        if ao_ler(linha) is False:
                            continue
                    except Exception:
                        pass
                anota(j, linha)
        if buf.strip():
            anota(j, buf.decode("utf-8", "replace"))
        code = p.wait()
    finally:
        with lock:
            procs.pop(j["id"], None)
    if j["status"] == "cancelando":
        raise Cancelado()
    return code


def nome_livre(caminho: Path) -> Path:
    if not caminho.exists():
        return caminho
    n = 2
    while True:
        c = caminho.with_name(f"{caminho.stem} ({n}){caminho.suffix}")
        if not c.exists():
            return c
        n += 1


def duracao(video):
    try:
        out = subprocess.run([str(FFPROBE), "-v", "error", "-show_entries", "format=duration",
                              "-of", "default=nw=1:nk=1", str(video)], capture_output=True,
                             text=True, timeout=60, creationflags=NO_WINDOW).stdout.strip()
        return float(out)
    except Exception:
        return 0.0


def exigir_audio(j, video):
    """Para cedo, com o motivo claro, quando o arquivo do filme veio sem som (os programas só dão erros técnicos)."""
    try:
        out = subprocess.run([str(FFPROBE), "-v", "error", "-show_entries", "stream=codec_type,codec_name", "-of", "json", str(video)],
                             capture_output=True, timeout=60, creationflags=NO_WINDOW).stdout
        faixas = json.loads(out.decode("utf-8", "replace")).get("streams") or []
    except Exception:
        return  # na dúvida, deixa o programa tentar
    tipos = [f.get("codec_type") for f in faixas]
    if "video" in tipos and "audio" not in tipos:
        anota(j, f"Faixas em {video}: " + ", ".join(f"{f.get('codec_type')} ({f.get('codec_name')})" for f in faixas))
        raise RuntimeError(t("srv.sem_som"))


def texto_do_erro(j):
    """O que o botão Copiar erro leva: o suficiente para alguém entender o problema sem ver a tela."""
    import platform
    quando = time.strftime("%d/%m/%Y %H:%M", time.localtime(j.get("fim") or j.get("criado") or time.time()))
    partes = [f"Kinoglaz {versao()} | {platform.system()} {platform.release()} | {quando}",
              t("srv.tarefa_titulo_tipo", titulo=j['titulo'], tipo=j['tipo']), t("srv.situacao_status_v1", status=j['status'], v1=j.get('detalhe') or '')]
    if j["params"].get("arquivo") or j["params"].get("video"):
        partes.append(t("srv.arquivo_v1", v1=j['params'].get('arquivo') or j['params'].get('video')))
    partes += [f"{r['nome']}: {r['erro']}" for r in j.get("resultados") or [] if r.get("erro")]
    return "\n".join(partes + ["", t("srv.registro")] + (j.get("log") or [t("srv.vazio")]))


def copiar_texto(texto):
    if MAC:
        subprocess.run(["pbcopy"], input=texto.encode("utf-8"), env=dict(os.environ, LC_CTYPE="UTF-8"), check=True, timeout=10)
    else:  # o clip.exe só acerta os acentos em UTF-16
        subprocess.run(["clip"], input=texto.replace("\n", "\r\n").encode("utf-16"), creationflags=NO_WINDOW, check=True, timeout=10)


def segundos(ts):
    partes = [float(x) for x in ts.split(":")]
    s = 0.0
    for x in partes:
        s = s * 60 + x
    return s


# ------------------------------------------------------------- etapas
def garantir_modelo(j, barra=False):
    """App instalado: o modelo de transcrição vem da internet na primeira vez que é usado."""
    ultimo = [0.0, 0, time.time(), 0]

    def avisa(feito, total, texto):
        agora = time.time()
        if agora - ultimo[0] < 0.4 and feito < total:
            return
        if not ultimo[1]:
            ultimo[1:] = [1, agora, feito]
        ultimo[0] = agora
        resta = ""
        if total and feito - ultimo[3] > 20e6 and feito < total:
            falta = (total - feito) * (agora - ultimo[2]) / (feito - ultimo[3])
            resta = t("srv.falta_menos_1_min") if falta < 60 else t("srv.faltam_v1_min", v1=round(falta / 60))
        atualiza(j, detalhe=f"{texto}: {feito / 1e9:.2f} de {total / 1e9:.2f} GB{resta}".replace(".", ",") if total else texto,
                 **({"pct": 100 * feito / total} if barra and total else {}))

    if not complementos.faltando():
        return
    anota(j, t("srv.primeira_transcricao_neste_computador"))
    try:
        complementos.baixar(avisa, lambda: j["status"] == "cancelando")
    except InterruptedError:
        raise Cancelado()


def programa_interno(nome, script, py):
    """Comando para rodar um módulo do app num processo separado, instalado ou pelos arquivos .py."""
    return [EXE_MOTOR, nome] if INSTALADO else [py, script]


def etapa_whisper(j, video: Path, idioma: str, peso=(0, 100), destino: Path = None):
    total = duracao(video)
    base, faixa = peso
    seg_re = re.compile(r"^\[(\d[\d:.]*)\s*-->\s*(\d[\d:.]*)\]")

    def ao_ler(linha):
        m = seg_re.match(linha)
        if m and total > 0:
            fim = segundos(m.group(2))
            frac = min(fim / total, 1.0)
            restante = ""
            if j["inicio_etapa"] and frac > 0.02:
                gasto = time.time() - j["inicio_etapa"]
                falta = gasto / frac - gasto
                restante = t("srv.faltam_v1_min", v1=max(1, round(falta / 60)))
            atualiza(j, pct=base + faixa * frac,
                     detalhe=t("srv.transcrevendo_v1_restante", v1=round(frac * 100), restante=restante))
            return False if len(j["log"]) > 250 else None
        if linha.startswith("Detected language"):
            atualiza(j, detalhe=linha.replace("Detected language", t("srv.idioma_detectado")))
        elif "%|" in linha:
            atualiza(j, detalhe=t("srv.baixando_modelo_whisper_so"))
            return False
        return None

    exigir_audio(j, video)
    pasta = TMP / j["id"]
    pasta.mkdir(parents=True, exist_ok=True)
    atualiza(j, detalhe=t("srv.carregando_whisper"), inicio_etapa=time.time())
    if MAC and not INSTALADO:  # mlx-whisper: mesma saída do Whisper original, mas usando a GPU do Apple Silicon
        cmd = [PYTHON.parent / "mlx_whisper", video, "--task", "transcribe", "--model", f"mlx-community/whisper-{MODELO}-mlx",
               "--output-format", "srt", "--word-timestamps", "True", "--output-dir", pasta,
               "--output-name", video.stem, "--verbose", "True"]
    elif INSTALADO:
        gerado = pasta / (video.stem + ".srt")
        cmd = [EXE_MOTOR, "--transcrever", video, "--modelo", complementos.MODELO, "--cuda", complementos.CUDA,
               "--ffmpeg", FFMPEG, "--saida", gerado]
    else:
        cmd = [PYTHON, "-m", "whisper", video, "--task", "transcribe", "--model", MODELO,
               "--model_dir", MODEL_DIR, "--output_format", "srt", "--word_timestamps", "True",
               "--output_dir", pasta, "--verbose", "True"]
    if idioma:
        cmd += ["--idioma" if INSTALADO else "--language", idioma]
    if INSTALADO:
        garantir_modelo(j)
    while not gpu_lock.acquire(timeout=2):
        if j["status"] == "cancelando":
            raise Cancelado()
        atualiza(j, detalhe=t("srv.esperando_placa_video_outro"))
    try:
        atualiza(j, detalhe=t("srv.carregando_whisper"), inicio_etapa=time.time())
        code = rodar(j, cmd, ao_ler)
    finally:
        gpu_lock.release()
    gerado = pasta / (video.stem + ".srt")
    if code != 0 or not gerado.exists():
        raise RuntimeError(t("srv.whisper_terminou_erro_codigo", code=code))
    # guarda também como referência de sincronia: a mesma transcrição serve depois para sincronizar
    # qualquer legenda deste filme sem rodar o Whisper de novo
    try:
        CACHE_WHISPER.mkdir(parents=True, exist_ok=True)
        for idi in {idioma.lower(), ""}:
            shutil.copy2(gerado, cache_whisper(video, idi))
    except OSError:
        pass
    if destino:
        destino.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(gerado), destino)
        shutil.rmtree(pasta, ignore_errors=True)
        return destino
    pasta_legendas().mkdir(parents=True, exist_ok=True)
    destino = nome_livre(pasta_legendas() / gerado.name)
    shutil.move(str(gerado), destino)
    shutil.rmtree(pasta, ignore_errors=True)
    j["saidas"].append(str(destino))
    anota(j, t("srv.legenda_original_destino", destino=destino))
    return destino


TRADUTOR_PY = CENTRAL / "tradutor.py"
IA_PYTHON = TOOLS / "ia-venv" / VENV_BIN / f"python{EXE}"
MOTORES = ("claude_cli", "codex_cli", "claude_api", "openai_api", "azure")


def nome_motor(motor):
    return t(f"srv.motor.{motor}")


def etapa_deepl(j, srt: Path, origem: str, destino_lang: str, formalidade: str = "", chunk: int = 0,
                teste: bool = False, peso=(0, 100), motor: str = ""):
    """Nome antigo mantido: hoje traduz sempre pelo tradutor escolhido (o DeepL saiu do app)."""
    motor = motor or j["params"].get("motor") or biblioteca.config().get("tradutor") or "codex_cli"
    if motor not in MOTORES:
        motor = "codex_cli"
    return etapa_tradutor(j, srt, origem, destino_lang, teste, peso, motor)


def etapa_tradutor(j, srt: Path, origem: str, destino_lang: str, teste: bool, peso, motor):
    base, faixa = peso
    tag = destino_lang.lower().replace("-", "")
    sufixo = f"{tag}-simulacao" if teste else tag
    saida = nome_livre(srt.with_name(f"{srt.stem}.{sufixo}.srt"))
    chunk_re = re.compile(r"^Chunk (\d+)/(\d+)")
    nome = nome_motor(motor)

    def ao_ler(linha):
        m = chunk_re.match(linha)
        if m:
            i, n = int(m.group(1)), int(m.group(2))
            atualiza(j, pct=base + faixa * (i - 1) / max(n, 1), detalhe=t("srv.nome_bloco_i_n", nome=nome, i=i, n=n))
        return None

    atualiza(j, detalhe=t("srv.enviando_nome", nome=nome), inicio_etapa=time.time())
    py = IA_PYTHON if IA_PYTHON.exists() else PYTHON
    cmd = [*programa_interno("--tradutor", TRADUTOR_PY, py), srt, destino_lang, saida, "--motor", motor]
    modelo = (biblioteca.config().get("modelos") or {}).get(motor)
    if modelo:
        cmd += ["--modelo", modelo]
    if origem:
        cmd += ["--source", origem]
    if teste:
        cmd += ["--dry-run"]
    code = rodar(j, cmd, ao_ler)
    if code != 0 or not saida.exists():
        detalhe = next((l for l in reversed(j["log"]) if l and not l.startswith(">") and not l.startswith("  ")), "")
        raise RuntimeError(t("srv.traducao_nome_foi_concluida", nome=nome) + (f": {detalhe[-200:]}" if detalhe else t("srv.veja_registro")))
    j["saidas"].append(str(saida))
    return saida


def executar_legendas(j):
    p = j["params"]
    if j["tipo"] == "legendar":
        video = Path(p["arquivo"])
        atualiza(j, etapa=0)
        srt = etapa_whisper(j, video, p.get("idioma", ""), (0, 85))
        atualiza(j, etapa=1)
        trad = etapa_deepl(j, srt, p.get("origem", ""), p.get("destino", "PT-BR"),
                           p.get("formalidade", "prefer_more"), int(p.get("chunk", 80)),
                           bool(p.get("teste")), (85, 14))
        atualiza(j, etapa=2)
        if p.get("copiar_para_filme") and not p.get("teste"):
            # mesmo padrão da biblioteca (FileBot): código de 3 letras, ex. .por.srt
            iso3 = {"pt": "por", "en": "eng", "es": "spa", "fr": "fra", "it": "ita", "de": "deu"}
            lang2 = p.get("destino", "PT-BR").split("-")[0].lower()
            lang = iso3.get(lang2, lang2)
            alvo = video.with_name(f"{video.stem}.{lang}.srt")
            if alvo.exists():
                anota(j, t("srv.existe_name_pasta_filme", name=alvo.name))
            else:
                shutil.copy2(trad, alvo)
                j["saidas"].append(str(alvo))
                anota(j, t("srv.copiada_pasta_filme_alvo", alvo=alvo))
    elif j["tipo"] == "transcrever":
        etapa_whisper(j, Path(p["arquivo"]), p.get("idioma", ""))
    elif j["tipo"] == "traduzir":
        etapa_deepl(j, Path(p["arquivo"]), p.get("origem", ""), p.get("destino", "PT-BR"),
                    p.get("formalidade", "prefer_more"), int(p.get("chunk", 80)), bool(p.get("teste")))


def executar_download(j):
    p = j["params"]
    pasta = Path(p["pasta"])
    pasta.mkdir(parents=True, exist_ok=True)
    prog = re.compile(r"^\[download\]\s+([\d.]+)%\s+of\s+~?\s*(\S+)(?:.*?at\s+(\S+))?(?:.*?ETA\s+(\S+))?")
    dest = re.compile(r"^\[(?:download|Merger|ExtractAudio)\].*?(?:Destination: |into \")(.+?)\"?$")
    ja = re.compile(r"^\[download\] (.+) has already been downloaded")

    def ao_ler(linha):
        m = prog.match(linha)
        if m:
            txt = t("srv.baixando_v1_v2", v1=m.group(1), v2=m.group(2))
            if m.group(3) and "Unknown" not in m.group(3):
                txt += f" | {m.group(3)}"
            if m.group(4) and "Unknown" not in m.group(4):
                txt += t("srv.faltam_v1", v1=m.group(4))
            atualiza(j, pct=float(m.group(1)), detalhe=txt)
            return False
        for r in (dest, ja):
            m2 = r.match(linha)
            if m2:
                j["arquivo_final"] = m2.group(1).strip()
        if linha.startswith("[youtube]") or linha.startswith("[info]"):
            atualiza(j, detalhe=t("srv.lendo_informacoes_video"))
        return None

    cmd = [YTDLP, "--newline", "--no-colors", "--encoding", "utf-8", "--no-update",
           "--ffmpeg-location", FFMPEG_BIN, "-P", pasta, "-o", "%(title).150B [%(id)s].%(ext)s"]
    fmt = p.get("formato", "melhor")
    if fmt == "audio":
        cmd += ["-x", "--audio-format", "mp3"]
    else:
        # mesma resolução: prefere MP4/M4A, que tocam em qualquer lugar e no Plex
        cmd += ["-S", "res,ext:mp4:m4a", "--merge-output-format", "mp4"]
        if fmt == "1080":
            cmd += ["-f", "bv*[height<=1080]+ba/b[height<=1080]"]
        elif fmt == "720":
            cmd += ["-f", "bv*[height<=720]+ba/b[height<=720]"]
    if p.get("legendas"):
        # as legendas que o próprio site publica (não as automáticas), nos idiomas aceitos de Configurações; ficam ao lado do vídeo em .srt
        try:
            langs = [biblioteca.ISO3_2.get(c, "") for c in biblioteca.config().get("idiomas_aceitos") or []]
        except Exception:
            langs = []
        langs = [x for x in langs if x] or ["pt", "en"]
        cmd += ["--write-subs", "--sub-langs", ",".join(x + ".*" for x in langs), "--convert-subs", "srt"]
    if p.get("playlist"):
        cmd += ["--yes-playlist"]
    else:
        cmd += ["--no-playlist"]
    cmd += [p["url"]]
    atualiza(j, detalhe=t("srv.iniciando_yt_dlp"), inicio_etapa=time.time())
    code = rodar(j, cmd, ao_ler)
    if code != 0:
        raise RuntimeError(t("srv.yt_dlp_terminou_erro", code=code))
    final = j.get("arquivo_final")
    j["saidas"].append(final if final and Path(final).exists() else str(pasta))


# ------------------------------------------------------------- ferramentas
FFMPEG_ZIP = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
DENO_ZIP = ("https://github.com/denoland/deno/releases/latest/download/deno-"
            + ("aarch64-apple-darwin" if MAC else "x86_64-pc-windows-msvc") + ".zip")
YTDLP_SITE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download"
FERRAMENTAS = [
    ("yt-dlp", "yt-dlp", "srv.f.yt-dlp"),  # a descrição é a chave do texto (web/i18n)
    ("deno", "Deno", "srv.f.deno"),
    ("ffmpeg", "FFmpeg", "srv.f.ffmpeg"),
    ("whisper", "Whisper", "srv.f.whisper"),
]
if INSTALADO:  # o motor de transcrição vem com o app e é atualizado junto com ele
    FERRAMENTAS = [f for f in FERRAMENTAS if f[0] != "whisper"]
cache_ultimas = {"t": 0, "v": {}}


def saida_de(cmd, timeout=30):
    try:
        r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=timeout, creationflags=NO_WINDOW)
        return (r.stdout or r.stderr or "").strip()
    except Exception:
        return ""


WHISPER_PKG = "mlx-whisper" if MAC else "openai-whisper"


def versao_instalada(fid):
    if fid == "yt-dlp":
        return saida_de([YTDLP, "--version"]) if YTDLP.exists() else ""
    if fid == "deno":
        m = re.search(r"deno (\S+)", saida_de([DENO, "--version"])) if DENO.exists() else None
        return m.group(1) if m else ""
    if fid == "ffmpeg":
        # sem o ffprobe, nada que lê vídeo funciona: conta como não instalado
        m = re.search(r"ffmpeg version (\S+)", saida_de([FFMPEG, "-version"])) if FFMPEG.exists() and FFPROBE.exists() else None
        return m.group(1) if m else ""
    if fid == "whisper" and not INSTALADO:
        m = re.search(r"^Version: (\S+)", saida_de([PYTHON, "-m", "pip", "show", WHISPER_PKG], 60), re.M)
        return m.group(1) if m else ""
    return ""


def ler_url(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "central-cinema"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def versoes_mais_novas(forcar=False):
    if not forcar and time.time() - cache_ultimas["t"] < 3600 and cache_ultimas["v"]:
        return cache_ultimas["v"]
    v = {}
    fontes = {
        "yt-dlp": lambda: json.loads(ler_url("https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest"))["tag_name"],
        "deno": lambda: json.loads(ler_url("https://api.github.com/repos/denoland/deno/releases/latest"))["tag_name"].lstrip("v"),
        "ffmpeg": lambda: (json.loads(ler_url("https://formulae.brew.sh/api/formula/ffmpeg.json"))["versions"]["stable"] if MAC
                           and not INSTALADO else re.search(r"_([\d.]+)/", ffmpeg_mac())[1] if MAC
                           else ler_url("https://www.gyan.dev/ffmpeg/builds/release-version").strip()),
        "whisper": lambda: json.loads(ler_url(f"https://pypi.org/pypi/{WHISPER_PKG}/json"))["info"]["version"],
    }
    for fid, f in fontes.items():
        if fid not in {x[0] for x in FERRAMENTAS}:
            continue
        try:
            v[fid] = f()
        except Exception:
            v[fid] = ""
    cache_ultimas.update(t=time.time(), v=v)
    return v


def ffmpeg_mac(programa="ffmpeg"):
    """Endereço da versão mais nova do FFmpeg para Apple Silicon (ffmpeg.martin-riedl.de)."""
    class SemSeguir(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a):
            return None
    req = urllib.request.Request(f"https://ffmpeg.martin-riedl.de/redirect/latest/macos/arm64/release/{programa}.zip",
                                 headers={"User-Agent": "central-cinema"})
    try:
        urllib.request.build_opener(SemSeguir).open(req, timeout=15)
    except urllib.error.HTTPError as e:
        if e.headers.get("Location"):
            return e.headers["Location"]
    raise RuntimeError(t("srv.achei_versao_nova_ffmpeg"))


def em_dia(fid, inst, nova):
    if not inst or not nova:
        return None
    if fid == "ffmpeg":
        # builds "git" (data) não se comparam com o número da versão estável
        return inst.startswith(nova) or inst.split("-")[0] == nova
    return inst == nova


def estado_ferramentas(forcar=False):
    novas = versoes_mais_novas(forcar)
    lista = []
    for fid, nome, desc in FERRAMENTAS:
        inst = versao_instalada(fid)
        lista.append({"id": fid, "nome": nome, "desc": t(desc), "instalada": inst,
                      "nova": novas.get(fid, ""), "em_dia": em_dia(fid, inst, novas.get(fid, ""))})
    if INSTALADO:  # o motor do Whisper vem com o app e muda junto com ele; aqui aparece o modelo, que é baixado à parte
        m = complementos.estado()
        with lock:
            baixando = any(x["tipo"] == "atualizar" and x["params"].get("ferramenta") == "modelo"
                           and x["status"] in ("fila", "rodando", "cancelando") for x in jobs.values())
        gb = f"{(m['ocupado_mb'] if m['pronto'] else m['falta_mb']) / 1000:.1f} GB".replace(".", ",")
        lista.append({"id": "modelo", "nome": "Whisper", "instalada": versao(), "nova": "", "em_dia": True if m["pronto"] else None,
                      "desc": t("srv.transcreve_fala_filmes_motor"),
                      "texto": t("srv.modelo_medium_pronto_gb", gb=gb) if m["pronto"] else t("srv.baixando_modelo_acompanhe_fila") if baixando
                      else t("srv.falta_baixar_modelo_medium", gb=gb),
                      "botao": "" if m["pronto"] or baixando else t("srv.baixar")})
    return lista


def baixar_arquivo(j, url, destino: Path, base, faixa):
    req = urllib.request.Request(url, headers={"User-Agent": "central-cinema"})
    with urllib.request.urlopen(req, timeout=60) as r, open(destino, "wb") as f:
        total = int(r.headers.get("Content-Length") or 0)
        feito = 0
        while True:
            if j["status"] == "cancelando":
                raise Cancelado()
            bloco = r.read(1 << 16)
            if not bloco:
                break
            f.write(bloco)
            feito += len(bloco)
            mb = feito / 1048576
            if total:
                atualiza(j, pct=base + faixa * feito / total,
                         detalhe=t("srv.baixando_mb_v1_mb", mb=format(mb, '.0f'), v1=format(total / 1048576, '.0f')))
            else:
                atualiza(j, detalhe=t("srv.baixando_mb_mb", mb=format(mb, '.0f')))


def ocupado_fora(j):
    with lock:
        return any(x["status"] in ("rodando", "cancelando") and x["id"] != j["id"] and x["fila"] != "ferramentas"
                   for x in jobs.values())


def instalar_ytdlp(j):
    """Baixa o executável oficial, que não depende de nada instalado, e confere com a soma publicada."""
    import hashlib
    nome = "yt-dlp_macos" if MAC else "yt-dlp.exe"
    tmp = TMP / f"novo-{nome}"
    baixar_arquivo(j, f"{YTDLP_SITE}/{nome}", tmp, 0, 90)
    soma = re.search(rf"^([0-9a-f]{{64}}) [ *]{re.escape(nome)}$", ler_url(f"{YTDLP_SITE}/SHA2-256SUMS"), re.M)
    if not soma or hashlib.sha256(tmp.read_bytes()).hexdigest() != soma[1]:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(t("srv.yt_dlp_baixado_confere"))
    YTDLP.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(tmp, YTDLP)
    YTDLP.chmod(0o755)


def repor_ferramentas():
    """App instalado: se algum programa que vem com ele sumiu (antivírus, por exemplo), baixa de novo. Uma vez por abertura."""
    time.sleep(int(os.environ.get("CENTRAL_REPOR") or 45))
    faltam = [(fid, nome) for fid, nome, _ in FERRAMENTAS if not versao_instalada(fid)]
    with lock:
        ja = {x["params"].get("ferramenta") for x in jobs.values() if x["tipo"] == "atualizar" and x["status"] in ("fila", "rodando")}
    for fid, nome in faltam:
        if fid not in ja:
            log(f"{nome} não está no computador: baixando de novo")
            novo_job("atualizar", t("srv.instalar_nome", nome=nome), [t("srv.instalar")], {"ferramenta": fid}, "ferramentas")


def executar_atualizacao(j):
    import zipfile
    fid = j["params"]["ferramenta"]
    if fid == "modelo":
        garantir_modelo(j, barra=True)
        return atualiza(j, resumo=t("srv.modelo_transcricao_pronto_funciona"))
    antes = versao_instalada(fid)
    anota(j, t("srv.versao_instalada_v1", v1=antes or 'nenhuma'))
    if MAC and not INSTALADO and fid in ("yt-dlp", "deno", "ffmpeg"):
        while ocupado_fora(j):
            atualiza(j, detalhe=t("srv.esperando_fila_terminar"))
            time.sleep(3)
        atualiza(j, detalhe=t("srv.atualizando_pelo_homebrew_fid", fid=fid))
        if rodar(j, [_brew("brew"), "upgrade", fid]) != 0:
            raise RuntimeError(t("srv.homebrew_conseguiu_atualizar_veja"))
    elif fid == "yt-dlp":
        while ocupado_fora(j):
            atualiza(j, detalhe=t("srv.esperando_downloads_terminarem"))
            time.sleep(3)
        atualiza(j, detalhe=t("srv.atualizando_yt_dlp"))
        if not antes:
            instalar_ytdlp(j)
        elif rodar(j, [YTDLP, "-U"]) != 0:
            raise RuntimeError(t("srv.yt_dlp_conseguiu_atualizar"))
    elif fid == "deno":
        if antes:
            atualiza(j, detalhe=t("srv.atualizando_deno"))
            if rodar(j, [DENO, "upgrade"]) != 0:
                raise RuntimeError(t("srv.deno_conseguiu_atualizar_veja"))
        else:
            DENO.parent.mkdir(parents=True, exist_ok=True)
            z = TMP / "deno.zip"
            baixar_arquivo(j, DENO_ZIP, z, 0, 90)
            with zipfile.ZipFile(z) as arq:
                arq.extract(DENO.name, DENO.parent)
            DENO.chmod(0o755)
            z.unlink(missing_ok=True)
    elif fid == "ffmpeg" and MAC:
        import hashlib
        while ocupado_fora(j):
            atualiza(j, detalhe=t("srv.esperando_fila_terminar_ffmpeg"))
            time.sleep(3)
        for n, nome in enumerate(("ffmpeg", "ffprobe")):
            z, url = TMP / f"{nome}.zip", ffmpeg_mac(nome)
            baixar_arquivo(j, url, z, n * 48, 48)
            if hashlib.sha256(z.read_bytes()).hexdigest() != ler_url(url + ".sha256").split()[0].lower():
                raise RuntimeError(t("srv.ffmpeg_baixado_confere_original"))
            FFMPEG_BIN.mkdir(parents=True, exist_ok=True)
            novo = FFMPEG_BIN / f"{nome}.novo"
            with zipfile.ZipFile(z) as arq:
                novo.write_bytes(arq.read(nome))
            novo.chmod(0o755)
            os.replace(novo, FFMPEG_BIN / nome)
            z.unlink(missing_ok=True)
    elif fid == "ffmpeg":
        while ocupado_fora(j):
            atualiza(j, detalhe=t("srv.esperando_fila_terminar_ffmpeg"))
            time.sleep(3)
        z = TMP / "ffmpeg.zip"
        baixar_arquivo(j, FFMPEG_ZIP, z, 0, 85)
        atualiza(j, pct=88, detalhe=t("srv.instalando"))
        novo = TMP / "ffmpeg-novo"
        shutil.rmtree(novo, ignore_errors=True)
        novo.mkdir(parents=True)
        with zipfile.ZipFile(z) as arq:
            for nome in arq.namelist():
                if re.search(r"/bin/[^/]+\.exe$", nome):
                    (novo / Path(nome).name).write_bytes(arq.read(nome))
        if not (novo / "ffmpeg.exe").exists():
            raise RuntimeError(t("srv.pacote_baixado_tem_ffmpeg"))
        anterior = FFMPEG_BIN.parent / "bin-anterior"
        FFMPEG_BIN.mkdir(parents=True, exist_ok=True)
        if antes:  # uma instalação incompleta não serve de cópia de segurança
            shutil.rmtree(anterior, ignore_errors=True)
            shutil.copytree(FFMPEG_BIN, anterior)
        for exe in novo.glob("*.exe"):
            shutil.copy2(exe, FFMPEG_BIN / exe.name)
        shutil.rmtree(novo, ignore_errors=True)
        z.unlink(missing_ok=True)
        if antes:
            anota(j, t("srv.versao_anterior_guardada_anterior", anterior=anterior))
    elif fid == "whisper":
        while ocupado_fora(j):
            atualiza(j, detalhe=t("srv.esperando_fila_terminar_whisper"))
            time.sleep(3)
        atualiza(j, detalhe=t("srv.atualizando_pacote_whisper"))
        # --no-deps: não mexe no PyTorch/CUDA, que já funciona com a placa de vídeo
        if rodar(j, [PYTHON, "-m", "pip", "install", "--upgrade", "--no-deps", WHISPER_PKG]) != 0:
            raise RuntimeError(t("srv.pip_conseguiu_atualizar_whisper"))
    else:
        raise RuntimeError(t("srv.ferramenta_desconhecida"))
    depois = versao_instalada(fid)
    if not depois:
        raise RuntimeError(t("srv.programa_foi_baixado_mas"))
    anota(j, t("srv.versao_agora_depois", depois=depois))
    cache_ultimas["t"] = 0
    atualiza(j, resumo=t("srv.atualizado_v1_depois", v1=antes or 'nenhuma', depois=depois) if antes != depois
             else t("srv.estava_versao_mais_nova", depois=depois))


# ------------------------------------------------------------- sincronizar legenda
EXT_LEG = (".srt", ".ass", ".ssa")
IDIOMA_ARQ = {"por": "por", "pob": "por", "pt": "por", "ptbr": "por", "pt-br": "por", "pt_br": "por",
              "eng": "eng", "en": "eng", "spa": "spa", "es": "spa", "fre": "fra", "fra": "fra", "fr": "fra",
              "ita": "ita", "it": "ita", "ger": "deu", "deu": "deu", "de": "deu", "rus": "rus", "ru": "rus",
              "jpn": "jpn", "ja": "jpn", "kor": "kor", "ko": "kor", "chi": "zho", "zho": "zho", "zh": "zho",
              "pol": "pol", "pl": "pol", "cze": "ces", "ces": "ces", "cs": "ces", "hun": "hun", "hu": "hun",
              "dut": "nld", "nld": "nld", "nl": "nld", "swe": "swe", "sv": "swe", "tur": "tur", "tr": "tur",
              "ara": "ara", "ar": "ara", "gre": "ell", "ell": "ell", "el": "ell", "hin": "hin", "hi": "hin"}
PALAVRAS = {
    "por": "não você que está isso uma muito também então aqui só agora vamos onde ele ela".split(),
    "eng": "the you and what is that this to have it don't not with your are".split(),
    "spa": "que no usted está pero qué muy aquí ahora vamos ella señor eso esta bien".split(),
    "fra": "je vous est pas que c'est le la les et une qui pour mais".split(),
    "ita": "che non sono è il di per una questo cosa lei io anche".split(),
    "deu": "ich nicht und ist das die der sie es was du wir ein".split(),
}


def ler_legenda(caminho: Path) -> str:
    dados = caminho.read_bytes()
    for cod in ("utf-8-sig", "cp1252"):
        try:
            return dados.decode(cod)
        except UnicodeDecodeError:
            continue
    return dados.decode("latin-1")


def idioma_legenda(sub: Path) -> str:
    """Código de 3 letras: pelo nome do arquivo (Filme.eng.srt) ou pelas palavras do texto."""
    partes = sub.stem.lower().split(".")
    for parte in reversed(partes[1:]):
        if parte in IDIOMA_ARQ:
            return IDIOMA_ARQ[parte]
    try:
        texto = re.sub(r"[\d:,.\->]+|<[^>]+>|\{[^}]+\}", " ", ler_legenda(sub)[:60000]).lower()
        palavras = re.findall(r"[a-zà-ÿ']+", texto)
        cont = {k: sum(palavras.count(w) for w in ws) for k, ws in PALAVRAS.items()}
        melhor = max(cont, key=cont.get)
        if cont[melhor] >= 20:
            return melhor
    except OSError:
        pass
    return "por"


TEMPO_SRT = re.compile(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->")
TEMPO_ASS = re.compile(r"^Dialogue:\s*[^,]*,(\d+):(\d+):(\d+)\.(\d+),", re.M)


def inicios(caminho: Path):
    try:
        texto = ler_legenda(caminho)
    except OSError:
        return []
    r = TEMPO_ASS if caminho.suffix.lower() in (".ass", ".ssa") else TEMPO_SRT
    out = []
    for h, m, s, f in r.findall(texto):
        out.append(int(h) * 3600 + int(m) * 60 + int(s) + int(f) / (10 ** len(f)))
    return out


def fmt_seg(x):
    return f"{x:+.2f} s".replace(".", ",")


FPS_CONHECIDOS = {23.976 / 25: "25 → 23,976 fps", 25 / 23.976: "23,976 → 25 fps", 24 / 25: "25 → 24 fps",
                  25 / 24: "24 → 25 fps", 23.976 / 24: "24 → 23,976 fps", 24 / 23.976: "23,976 → 24 fps",
                  25 / 29.97: "29,97 → 25 fps", 29.97 / 25: "25 → 29,97 fps"}


def resumo_ajuste(original: Path, nova: Path, blocos=0) -> str:
    """Compara os horários da legenda original com os da sincronizada (reta: novo = k·antigo + c)."""
    a, b = inicios(original), inicios(nova)
    if len(a) < 3 or len(a) != len(b):
        return ""
    n = len(a)
    ma, mb = sum(a) / n, sum(b) / n
    var = sum((x - ma) ** 2 for x in a)
    k = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / var if var else 1.0
    if abs(k - 1) < 0.0005:
        k = 1.0
    d = sorted(y - k * x for x, y in zip(a, b))
    c = d[n // 2]
    partes = []
    if k != 1.0:
        nome = next((v for r, v in FPS_CONHECIDOS.items() if abs(k - r) < 0.0015), None)
        partes.append(t("srv.framerate_nome", nome=nome) if nome else t("srv.velocidade_k", k=format(k, '.4f')).replace(".", ","))
    partes.append(t("srv.sem_deslocamento") if abs(c) < 0.05 and k == 1.0 else t("srv.deslocou_v1", v1=fmt_seg(c)))
    fora = sum(1 for x in d if abs(x - c) > 0.3)
    if blocos > 1:
        partes.append(t("srv.blocos_trechos_ajuste_proprio", blocos=blocos))
    elif fora > n * 0.05:
        partes.append(t("srv.ajuste_muda_ao_longo"))
    return " | ".join(partes)


def nome_resultado(video: Path, lang: str, metodo: str, ext: str) -> Path:
    alvo = video.with_name(f"{video.stem}.{lang}.sync-{metodo}{ext}")
    n = 2
    while alvo.exists():
        alvo = video.with_name(f"{video.stem}.{lang}.sync-{metodo}-{n}{ext}")
        n += 1
    return alvo


def ultima_linha_util(j):
    for linha in reversed(j["log"]):
        if linha.startswith((">", "[PYI-", "note:")) or "%|" in linha:
            continue
        if re.search(r"error|erro|failed|exception|invalid|could not|no such|unable", linha, re.I):
            return linha[-300:]
    return ""


def cache_whisper(video: Path, idioma: str) -> Path:
    import hashlib
    st = video.stat()
    chave = hashlib.sha1(f"{video.resolve()}|{st.st_size}|{int(st.st_mtime)}|{idioma.lower()}".encode()).hexdigest()[:12]
    return CACHE_WHISPER / f"{video.stem}.{chave}.srt"


def referencia_whisper(j, video: Path, idioma: str) -> Path:
    for idi in (idioma, ""):
        cache = cache_whisper(video, idi)
        if cache.exists() and cache.stat().st_size > 0:
            anota(j, t("srv.usando_transcricao_guardada_cache", cache=cache))
            return cache
    return etapa_whisper(j, video, idioma, (0, 100), destino=cache_whisper(video, idioma))


def rodar_metodo(j, res, ferramenta, ref: Path, sub: Path, saida_tmp: Path):
    if ferramenta == "ffsubsync":
        if not FFSUBSYNC.exists():
            raise RuntimeError(t("srv.ffsubsync_esta_instalado_tools"))
        cmd = [FFSUBSYNC, *(["--ffsubsync"] if INSTALADO else []), ref, "-i", sub, "-o", saida_tmp, "--ffmpeg-path", FFMPEG_BIN]
        env = {"COLUMNS": "250"}  # o ffsubsync quebra linhas longas do registro
    else:
        if not ALASS.exists():
            raise RuntimeError(t("srv.alass_esta_instalado_tools"))
        cmd = [ALASS, ref, sub, saida_tmp]
        env = {"ALASS_FFMPEG_PATH": str(FFMPEG), "ALASS_FFPROBE_PATH": str(FFPROBE)}
    pct_re = re.compile(r"(\d{1,3}(?:\.\d+)?) ?%( ?\||\s+[\d.]+/s)")
    info = {}

    def ao_ler(linha):
        m = pct_re.search(linha)
        if m:
            atualiza(j, pct=float(m.group(1)))
            return False
        m = re.search(r"offset seconds:\s*(-?[\d.]+)", linha)
        if m:
            info["offset"] = float(m.group(1))
        m = re.search(r"framerate scale factor:\s*([\d.]+)", linha)
        if m:
            info["escala"] = float(m.group(1))
        m = re.search(r"ratio is ([\d.]+)/([\d.]+)", linha)
        if m and m.group(1) != m.group(2):
            info["escala"] = float(m.group(1)) / float(m.group(2))
        if linha.startswith("shifted block"):
            info["blocos"] = info.get("blocos", 0) + 1
        return None

    code = rodar(j, cmd, ao_ler, env=env)
    if code != 0 or not saida_tmp.exists() or saida_tmp.stat().st_size == 0:
        detalhe = ultima_linha_util(j)
        raise RuntimeError(t("srv.ferramenta_terminou_erro_codigo", ferramenta=ferramenta, code=code) + (f": {detalhe}" if detalhe else t("srv.veja_registro")))
    return info


def executar_sincronia(j):
    p = j["params"]
    video, sub = Path(p["arquivo"]), Path(p["legenda"])
    if not video.is_file():
        raise RuntimeError(t("srv.encontrei_filme_video", video=video))
    if not sub.is_file():
        raise RuntimeError(t("srv.encontrei_legenda_sub", sub=sub))
    exigir_audio(j, video)
    lang = idioma_legenda(sub)
    ext = sub.suffix.lower()
    pasta_tmp = TMP / (j["id"] + "-sync")  # TMP/<id> é do Whisper, que apaga a pasta ao terminar
    pasta_tmp.mkdir(parents=True, exist_ok=True)
    j.setdefault("resultados", [])
    passos = []  # (etapa, id do método, ferramenta, referência)
    if "ffsubsync" in p["metodos"]:
        passos.append(("ffsubsync", "ffsubsync", "ffsubsync", "video"))
    if "alass" in p["metodos"]:
        passos.append(("alass", "alass", "alass", "video"))
    if "whisper" in p["metodos"]:
        passos.append((t("srv.whisper_ref"), None, "whisper", None))
        passos.append(("Whisper + alass", "whisper-alass", "alass", "whisper"))
        passos.append(("Whisper + ffsubsync", "whisper-ffsubsync", "ffsubsync", "whisper"))
    ref_whisper, erro_whisper = None, None
    anota(j, t("srv.idioma_legenda_lang", lang=lang))
    # o alass não lê legendas em ANSI (Windows-1252): todos os métodos recebem uma cópia em UTF-8
    entrada = pasta_tmp / f"entrada{ext}"
    entrada.write_bytes(ler_legenda(sub).encode("utf-8"))
    try:
        for i, (etapa, mid, ferramenta, refde) in enumerate(passos):
            atualiza(j, etapa=i, pct=0.0, detalhe=f"{etapa}…", inicio_etapa=time.time())
            if ferramenta == "whisper":
                try:
                    ref_whisper = referencia_whisper(j, video, p.get("idioma", ""))
                except Cancelado:
                    raise
                except Exception as e:
                    erro_whisper = str(e)
                    anota(j, f"Whisper falhou: {e}")
                continue
            res = {"metodo": mid, "nome": etapa, "status": "rodando", "segundos": None,
                   "ajuste": "", "saida": "", "erro": "", "lang": lang}
            with lock:
                j["resultados"].append(res)
            t0 = time.time()
            try:
                if refde == "whisper":
                    if not ref_whisper:
                        raise RuntimeError(t("srv.sem_transcricao_whisper") + (erro_whisper or t("srv.falhou")))
                    ref = ref_whisper
                else:
                    ref = video
                saida_tmp = pasta_tmp / f"{mid}{ext}"
                saida_tmp.unlink(missing_ok=True)
                info = rodar_metodo(j, res, ferramenta, ref, entrada, saida_tmp)
                final = nome_resultado(video, lang, mid, ext)
                shutil.move(str(saida_tmp), final)
                ajuste = resumo_ajuste(sub, final, info.get("blocos", 0))
                extra = []
                if not ajuste and "offset" in info:
                    ajuste = f"deslocou {fmt_seg(info['offset'])}"
                res.update(status="ok", saida=str(final),
                           ajuste=" | ".join(x for x in [ajuste] + extra if x))
                j["saidas"].append(str(final))
                anota(j, t("srv.etapa_v1_name", etapa=etapa, v1=res['ajuste'] or 'pronto', name=final.name))
            except Cancelado:
                res.update(status="cancelado")
                raise
            except Exception as e:
                res.update(status="erro", erro=str(e))
                anota(j, t("srv.etapa_falhou", etapa=etapa, e=e))
            finally:
                res["segundos"] = round(time.time() - t0, 1)
    finally:
        shutil.rmtree(pasta_tmp, ignore_errors=True)
    oks = [r for r in j["resultados"] if r["status"] == "ok"]
    if not oks:
        raise RuntimeError(t("srv.nenhum_metodo_conseguiu_sincronizar"))
    atualiza(j, resumo=t("srv.v1_v2_metodos_geraram", v1=len(oks), v2=len([x for x in passos if x[1]])))


def usar_resultado(jid, i):
    """Coloca um resultado como Filme.<lang>.srt, guardando o atual como .bak."""
    j = jobs.get(jid)
    if not j or j["tipo"] != "sincronizar":
        return {"ok": False, "erro": t("srv.tarefa_encontrada")}
    try:
        r = j["resultados"][int(i)]
    except (IndexError, ValueError, KeyError):
        return {"ok": False, "erro": t("srv.resultado_encontrado")}
    src = Path(r.get("saida") or "")
    if r.get("status") != "ok" or not src.is_file():
        return {"ok": False, "erro": t("srv.arquivo_desse_resultado_existe")}
    video = Path(j["params"]["arquivo"])
    alvo = video.with_name(f"{video.stem}.{r.get('lang') or 'por'}{src.suffix}")
    bak = None
    if alvo.exists():
        bak = alvo.with_name(alvo.name + ".bak")
        n = 2
        while bak.exists():
            bak = alvo.with_name(f"{alvo.name}.bak{n}")
            n += 1
        os.replace(alvo, bak)
    shutil.copy2(src, alvo)
    with lock:
        for x in j["resultados"]:
            x.pop("escolhido", None)
        r["escolhido"] = str(alvo)
    salvar_historico()
    anota(j, t("srv.escolhido_name_name", name=src.name, name_=alvo.name) + (t("srv.anterior_guardado_como_name", name=bak.name) if bak else ""))
    return {"ok": True, "alvo": str(alvo), "bak": str(bak) if bak else ""}


def abrir_subtitle_edit(caminho):
    p = Path(caminho or "")
    if not p.is_file() or p.suffix.lower() not in EXT_LEG:
        return False
    if MAC:  # no Mac não há Subtitle Edit: abre no programa que o Mac usa para legendas (o padrão do sistema)
        return subprocess.run(["open", str(p)]).returncode == 0
    if not SUBTITLE_EDIT.exists():
        return False
    subprocess.Popen([str(SUBTITLE_EDIT), str(p)])
    return True


def trabalhador(nome):
    while True:
        jid = filas[nome].get()
        j = jobs.get(jid)
        if not j or j["status"] != "fila":
            continue
        atualiza(j, status="rodando", inicio=time.time(), detalhe=t("srv.comecando"))
        salvar_historico()
        try:
            if j["tipo"] in organizador.TIPOS:
                organizador.executar(j)
            elif j["tipo"] in biblioteca.TIPOS:
                biblioteca.executar(j)
            elif nome == "downloads":
                executar_download(j)
            elif nome == "ferramentas":
                executar_atualizacao(j)
            elif nome == "sincronia":
                executar_sincronia(j)
            else:
                executar_legendas(j)
            atualiza(j, status="ok", pct=100.0, etapa=len(j["etapas"]) - 1, detalhe=j.get("resumo") or t("srv.pronto"))
            if j["tipo"] in ("verificar", "traduzir_filme", "transcrever_filme", "sincronizar", "legendar", "traduzir"):
                p = j.get("params") or {}
                plex.avisar_em_segundo_plano([p.get("video"), p.get("arquivo"), *(p.get("arquivos") or [])])  # Plex vê a legenda nova
        except Cancelado:
            atualiza(j, status="cancelado", detalhe=t("srv.cancelado_voce"))
        except Exception as e:
            anota(j, traceback.format_exc(limit=2))
            atualiza(j, status="erro", detalhe=str(e))
            log(f"job {jid} erro: {e}")
        atualiza(j, fim=time.time())
        salvar_historico()


def programa(*caminhos):
    for c in caminhos:
        if c and Path(os.path.expandvars(os.path.expanduser(str(c)))).exists():
            return True
    return False


def _plex_instalado():
    try:
        import plex
        return bool(plex.programa())
    except Exception:
        return False


def estado_programas():
    """Para o assistente de primeira configuração: o que já está instalado neste computador."""
    try:
        import tradutor
        claude, codex = tradutor.claude_exe(), tradutor.codex_exe()
    except Exception:
        claude = codex = None
    mac = sys.platform == "darwin"
    return [
        {"id": "whisper", "nome": t("srv.whisper_transcricao"), "ok": INSTALADO or PYTHON.exists(), "via": "instalador"},
        {"id": "ffmpeg", "nome": "FFmpeg", "ok": FFPROBE.exists(), "via": "instalador"},
        {"id": "ytdlp", "nome": t("srv.yt_dlp_baixar_videos"), "ok": YTDLP.exists(), "via": "instalador"},
        {"id": "sync", "nome": t("srv.ffsubsync_alass_sincronia"), "ok": FFSUBSYNC.exists() and ALASS.exists(), "via": "instalador"},
        {"id": "claude", "nome": t("srv.claude_app_claude_traduzir"), "ok": bool(claude), "via": "link",
         "link": "https://claude.ai/download"},
        {"id": "codex", "nome": t("srv.chatgpt_codex_traduzir_pela"), "ok": bool(codex), "via": "link",
         "link": "https://chatgpt.com/codex"},
        {"id": "qbittorrent", "nome": t("srv.qbittorrent_torrents"), "via": "link", "link": "https://www.qbittorrent.org/download",
         "ok": programa("/Applications/qBittorrent.app") if mac else programa(r"%ProgramFiles%\qBittorrent\qbittorrent.exe",
                                                                             CINEMA / "Abrir qBittorrent.lnk")},
        {"id": "plex", "nome": t("srv.plex_media_server_assistir"), "via": "link", "link": "https://www.plex.tv/media-server-downloads/",
         "ok": _plex_instalado()},
    ]


def cancelar_fila(incluir_rodando=False):
    n = 0
    for jid in list(ordem):
        j = jobs.get(jid)
        if j and (j["status"] == "fila" or (incluir_rodando and j["status"] == "rodando")):
            cancelar(jid)
            n += 1
    return n


def cancelar(jid):
    j = jobs.get(jid)
    if not j:
        return False
    if j["status"] == "fila":
        atualiza(j, status="cancelado", detalhe=t("srv.removido_fila"), fim=time.time())
    elif j["status"] == "rodando":
        atualiza(j, status="cancelando", detalhe=t("srv.cancelando"))
        p = procs.get(jid)
        if p:
            if MAC:
                try:
                    os.killpg(p.pid, 9)  # o grupo inteiro (ffmpeg e afins que o processo abriu)
                except OSError:
                    pass
            else:
              subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True,
                           creationflags=NO_WINDOW)
    salvar_historico()
    return True


# ------------------------------------------------------------- seletores
tk_lock = threading.Lock()


def escolher_mac(tipo, inicial=""):
    """Janela de escolha do próprio macOS (o tkinter não pode abrir fora da thread principal no Mac)."""
    onde = f' default location POSIX file "{inicial}"' if inicial and Path(inicial).exists() else ""
    if tipo == "pasta":
        s = f'POSIX path of (choose folder with prompt "{t("srv.escolha_pasta")}"{onde})'
    else:
        tipos = '{"mkv","mp4","avi","mpg","mpeg","mov","webm","m4v","ts"}' if tipo == "video" else '{"srt","ass","ssa"}'
        s = (f'set l to choose file with prompt "{t("srv.escolha_arquivos")}" of type {tipos} with multiple selections allowed{onde}\n'
             'set r to ""\nrepeat with f in l\nset r to r & POSIX path of f & linefeed\nend repeat\nreturn r')
    r = subprocess.run(["osascript", "-e", 'try\ntell application "System Events" to activate\nend try', "-e", s],
                       capture_output=True, text=True, timeout=600)
    return [x.rstrip("/") if tipo == "pasta" else x for x in r.stdout.splitlines() if x.strip()]


def escolher(tipo, inicial=""):
    if MAC:
        return escolher_mac(tipo, inicial)
    import tkinter as tk
    from tkinter import filedialog
    with tk_lock:
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        try:
            if tipo == "pasta":
                r = filedialog.askdirectory(parent=root, initialdir=inicial or None,
                                            title=t("srv.escolha_pasta"))
                return [r] if r else []
            if tipo == "video":
                tipos = [(t("srv.videos"), "*.mkv *.mp4 *.avi *.mpg *.mpeg *.mov *.webm *.m4v *.ts"),
                         (t("srv.todos_arquivos"), "*.*")]
                titulo = t("srv.escolha_ou_mais_filmes")
            elif tipo == "legenda":
                tipos = [(t("srv.legendas"), "*.srt *.ass *.ssa"), (t("srv.todos_arquivos"), "*.*")]
                titulo = t("srv.escolha_ou_mais_legendas")
            else:
                tipos = [(t("srv.legendas_subrip"), "*.srt"), (t("srv.todos_arquivos"), "*.*")]
                titulo = t("srv.escolha_ou_mais_legendas")
                inicial = inicial or (str(pasta_legendas()) if pasta_legendas().exists() else "")
            r = filedialog.askopenfilenames(parent=root, filetypes=tipos, title=titulo,
                                            initialdir=inicial or None)
            return [str(Path(x)) for x in r]
        finally:
            root.destroy()


def deepl_uso():
    chave = biblioteca.segredo("deepl")
    if not chave:
        return {"ok": False, "erro": t("srv.sem_chave_coloque_configuracoes")}
    host = "api-free.deepl.com" if chave.endswith(":fx") else "api.deepl.com"
    req = urllib.request.Request(f"https://{host}/v2/usage",
                                 headers={"Authorization": f"DeepL-Auth-Key {chave}"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            d = json.loads(r.read().decode("utf-8"))
        return {"ok": True, "usado": d.get("character_count", 0), "limite": d.get("character_limit", 0)}
    except urllib.error.HTTPError as e:
        if e.code == 403:
            return {"ok": False, "erro": t("srv.chave_recusada_confira_chave")}
        return {"ok": False, "erro": t("srv.deepl_respondeu_erro_code", code=e.code)}
    except Exception:
        return {"ok": False, "erro": t("srv.sem_conexao_deepl")}


def pasta_downloads():
    c = biblioteca.config()
    entrada = Path(c["entrada"]) / "Vídeos"
    if c.get("vigia_ativo") and Path(c["entrada"]).exists():
        return str(entrada)
    return str(Path.home() / "Downloads")


def testar_chave(servico):
    try:
        if servico == "tmdb":
            d = biblioteca.tmdb_get("/configuration")
            return {"ok": bool(d), "msg": t("srv.tmdb_conectado")}
        if servico == "os":
            biblioteca.os_req("GET", "/infos/formats")
            msg = t("srv.chave_opensubtitles_aceita")
            if biblioteca.config().get("os_usuario"):
                biblioteca._os_token["t"] = ""
                biblioteca.os_login()
                info = biblioteca.os_req("GET", "/infos/user", auth=True)
                u = (info or {}).get("data") or {}
                msg += t("srv.login_ok_v1_downloads", v1=u.get('remaining_downloads', '?'))
            return {"ok": True, "msg": msg}
        if servico in ("claude_cli", "codex_cli", "claude_api", "openai_api", "azure"):
            return testar_motor(servico)
    except RuntimeError as e:
        return {"ok": False, "msg": str(e)}
    except Exception as e:
        return {"ok": False, "msg": t("srv.falhou_2", e=e)}
    return {"ok": False, "msg": t("srv.servico_desconhecido")}


def testar_motor(motor):
    """Traduz duas falas de teste com o motor escolhido."""
    pasta = TMP / f"teste-{motor}"
    pasta.mkdir(parents=True, exist_ok=True)
    ent, sai = pasta / "teste.eng.srt", pasta / "teste.ptbr.srt"
    ent.write_text("1\n00:00:01,000 --> 00:00:03,000\nWhere is the train station?\n\n"
                   "2\n00:00:04,000 --> 00:00:06,000\n<i>I don't know, kid.</i>\n\n", encoding="utf-8")
    sai.unlink(missing_ok=True)
    py = IA_PYTHON if IA_PYTHON.exists() else PYTHON
    cmd = [*map(str, programa_interno("--tradutor", TRADUTOR_PY, py)), str(ent), "PT-BR", str(sai), "--motor", motor, "--source", "EN"]
    modelo = (biblioteca.config().get("modelos") or {}).get(motor)
    if modelo:
        cmd += ["--modelo", modelo]
    inicio = time.time()
    r = subprocess.run(cmd, capture_output=True, timeout=600, creationflags=NO_WINDOW,
                       env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    if r.returncode != 0 or not sai.exists():
        erro = (r.stderr.decode("utf-8", "replace") or r.stdout.decode("utf-8", "replace")).strip().splitlines()
        return {"ok": False, "msg": f"{nome_motor(motor)}: " + (erro[-1] if erro else t("srv.falhou_3"))}
    falas = [b.split("\n", 2)[-1].replace("\n", " ") for b in sai.read_text(encoding="utf-8").strip().split("\n\n")]
    return {"ok": True, "msg": t("srv.v1_funcionando_v2_s", v1=nome_motor(motor), v2=format(time.time() - inicio, '.0f')) + " / ".join(falas)}


def trazer_para_frente(nome_pasta, antes):
    """O Windows abre o Explorer atrás do painel quando quem pede é um programa em segundo plano.
    Procura a janela nova da pasta e a traz para a frente."""
    import ctypes
    from ctypes import wintypes
    u = ctypes.windll.user32
    alvo = nome_pasta.lower()
    for _ in range(30):
        time.sleep(0.15)
        achadas = []

        def cada(h, _):
            if u.IsWindowVisible(h):
                cls = ctypes.create_unicode_buffer(64)
                u.GetClassNameW(h, cls, 64)
                if cls.value == "CabinetWClass":
                    n = u.GetWindowTextLengthW(h)
                    tit = ctypes.create_unicode_buffer(n + 1)
                    u.GetWindowTextW(h, tit, n + 1)
                    if h not in antes or alvo in tit.value.lower():
                        achadas.append((h not in antes, alvo in tit.value.lower(), h))
            return True
        u.EnumWindows(ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)(cada), 0)
        if achadas:
            h = max(achadas)[2]
            u.keybd_event(0x12, 0, 0, 0)        # Alt: libera o SetForegroundWindow
            u.keybd_event(0x12, 0, 2, 0)
            if u.IsIconic(h):
                u.ShowWindow(h, 9)
            u.SetForegroundWindow(h)
            u.BringWindowToTop(h)
            return


def janelas_explorer():
    import ctypes
    from ctypes import wintypes
    u = ctypes.windll.user32
    out = set()

    def cada(h, _):
        cls = ctypes.create_unicode_buffer(64)
        u.GetClassNameW(h, cls, 64)
        if cls.value == "CabinetWClass":
            out.add(h)
        return True
    u.EnumWindows(ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)(cada), 0)
    return out


def abrir_no_explorer(caminho):
    p = Path(caminho)
    if MAC:  # Finder: mostra o arquivo selecionado ou abre a pasta, já na frente
        if p.is_file():
            subprocess.Popen(["open", "-R", str(p)])
        elif p.exists() or p.parent.exists():
            subprocess.Popen(["open", str(p if p.exists() else p.parent)])
        else:
            return False
        return True
    try:
        antes = janelas_explorer()
    except Exception:
        antes = set()
    if p.is_file():
        subprocess.Popen(["explorer.exe", "/select,", str(p)])
        nome = p.parent.name
    elif p.exists():
        subprocess.Popen(["explorer.exe", str(p)])
        nome = p.name
    elif p.parent.exists():
        subprocess.Popen(["explorer.exe", str(p.parent)])
        nome = p.parent.name
    else:
        return False
    threading.Thread(target=lambda: trazer_para_frente(nome, antes), daemon=True).start()
    return True


# ------------------------------------------------------------- HTTP
def limpa_caminho(s):
    return str(s or "").strip().strip('"').strip()


def publico(j, com_log):
    d = {k: v for k, v in j.items() if k not in ("log", "params")}
    d["arquivo"] = j["params"].get("arquivo") or j["params"].get("url", "") or j["params"].get("video", "")
    if j["tipo"] == "sincronizar":
        d["legenda"] = j["params"].get("legenda", "")
        d["metodos"] = j["params"].get("metodos", [])
        d["idioma"] = j["params"].get("idioma", "")
    if com_log:
        d["log"] = j["log"][-200:]
    return d


def pagina():
    """interface.html com os textos no idioma do app: {{chave}} vira o texto, {{@chave}} o texto pronto para atributo,
    e <!--i18n--> leva os textos para o JavaScript (web/i18n.js)."""
    import html
    idi = textos.idioma()
    base = {} if idi == textos.PADRAO else textos.textos(textos.PADRAO)
    dados = json.dumps({"idioma": idi, "textos": textos.textos(idi), "base": base, "mac": MAC}, ensure_ascii=False).replace("</", "<\\/")
    s = (CENTRAL / "interface.html").read_text(encoding="utf-8")
    s = re.sub(r"\{\{(@?)([\w.-]+)\}\}", lambda m: html.escape(t(m[2]), quote=True) if m[1] else t(m[2]), s)
    return s.replace("<!--i18n-->", f"<script>window.I18N={dados}</script>", 1)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def enviar(self, obj, status=200, tipo="application/json; charset=utf-8"):
        corpo = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", tipo)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def corpo(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n).decode("utf-8") or "{}") if n else {}

    def do_GET(self):
        global ultimo_ping
        ultimo_ping = time.time()
        rota = self.path.split("?")[0]
        if rota in ("/", "/index.html"):
            return self.enviar(pagina().encode("utf-8"), tipo="text/html; charset=utf-8")
        if rota == "/icone.ico" and (CENTRAL / "icone.ico").exists():
            return self.enviar((CENTRAL / "icone.ico").read_bytes(), tipo="image/x-icon")
        if rota == "/api/ping":
            return self.enviar({"app": APP_ID, "versao": versao(), "instalado": INSTALADO})
        if rota == "/api/complementos":  # modelo de transcrição: só existe no app instalado
            with lock:
                j = next((x for x in jobs.values() if x["tipo"] == "atualizar" and x["params"].get("ferramenta") == "modelo"
                          and x["status"] in ("fila", "rodando", "cancelando")), None)
                tarefa = {"id": j["id"], "pct": j["pct"], "detalhe": j["detalhe"]} if j else None
            return self.enviar({"instalado": INSTALADO, "versao": versao(), "tarefa": tarefa,
                                **(complementos.estado() if INSTALADO else {})})
        if rota == "/api/estado":
            aberto = None
            if "log=" in self.path:
                aberto = self.path.split("log=")[1].split("&")[0]
            with lock:
                # o que está rodando vem primeiro, depois a fila na ordem em que vai rodar, depois os concluídos;
                # numa fila grande (verificar 96 de uma vez) só os próximos aparecem, com a contagem do resto
                ativos = [i for i in ordem if jobs[i]["status"] in ("rodando", "cancelando")]
                na_fila = [i for i in ordem if jobs[i]["status"] == "fila"]
                feitos = [i for i in reversed(ordem) if jobs[i]["status"] not in ("rodando", "cancelando", "fila")][:40]
                mostrar = ativos + na_fila[:25] + feitos
                lista = [publico(jobs[i], i == aberto) for i in mostrar]
                vigiados = [publico(jobs[i], False) for i in na_fila[25:]]
            return self.enviar({"jobs": lista, "na_fila": len(na_fila), "fila_oculta": [{"id": x["id"], "tipo": x["tipo"],
                                "status": x["status"], "arquivo": x["arquivo"]} for x in vigiados], "apps": [{"id": a, "nome": n, "logo": logo_app(a)} for a, n, _ in APPS],
                                "legendas": str(pasta_legendas()),
                                "downloads": pasta_downloads()})
        if rota == "/api/deepl":
            return self.enviar(deepl_uso())
        if rota == "/api/ferramentas":
            return self.enviar({"ferramentas": estado_ferramentas("forcar=1" in self.path)})
        if rota.startswith("/web/"):
            arq = (CENTRAL / "web" / rota[5:]).resolve()
            if arq.is_relative_to((CENTRAL / "web").resolve()) and arq.is_file():
                tipos = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
                         ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml",
                         ".ico": "image/x-icon", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2"}
                return self.enviar(arq.read_bytes(), tipo=tipos.get(arq.suffix, "application/octet-stream"))
        if rota in ("/api/plex/imagem", "/api/plex/bandeira"):
            q = urllib.parse.parse_qs(self.path.split("?", 1)[1] if "?" in self.path else "")
            try:
                if rota == "/api/plex/imagem":
                    dados, tipo = plex.imagem((q.get("c") or [""])[0], int((q.get("w") or ["360"])[0]))
                else:
                    dados, tipo = plex.bandeira((q.get("c") or [""])[0]), "image/png"
            except plex.ErroPlex:
                return self.enviar({"erro": "imagem"}, 404)
            return self.enviar(dados, tipo=tipo)
        if rota.startswith("/api/poster/"):
            nome = re.sub(r"[^\w-]", "", rota.rsplit("/", 1)[-1])
            arq = biblioteca.POSTERS / f"{nome}.jpg"
            if nome and arq.is_file():
                corpo = arq.read_bytes()
                tipo = "image/png" if corpo[:4] == b"\x89PNG" else "image/webp" if corpo[8:12] == b"WEBP" else "image/jpeg"
                self.send_response(200)
                self.send_header("Content-Type", tipo)
                self.send_header("Cache-Control", "max-age=86400")
                self.send_header("Content-Length", str(len(corpo)))
                self.end_headers()
                self.wfile.write(corpo)
                return
        if rota.startswith("/api/cena/"):
            m = re.fullmatch(r"([\w-]+)/(\d)", rota[10:])
            arq = None
            try:
                arq = cena.cena(m[1], m[2]) if m else None
            except (OSError, subprocess.SubprocessError, ValueError):
                pass  # sem a cena, a tela usa o pôster
            if arq:
                corpo = arq.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "image/jpeg")
                self.send_header("Cache-Control", "max-age=86400")
                self.send_header("Content-Length", str(len(corpo)))
                self.end_headers()
                self.wfile.write(corpo)
                return
        if rota == "/api/biblioteca":
            return self.enviar(biblioteca.biblioteca_publica())
        if rota == "/api/config":
            return self.enviar(biblioteca.config_publica())
        if rota == "/api/layout":
            return self.enviar(biblioteca.ler_layout())
        if rota == "/api/entrada":
            return self.enviar(biblioteca.entrada_publica())
        if rota == "/api/organizar":
            return self.enviar(organizador.lista_publica())
        if rota == "/api/programas":
            return self.enviar({"programas": estado_programas(), "sistema": sys.platform})
        self.enviar({"erro": "não encontrado"}, 404)

    def do_POST(self):
        global ultimo_ping
        ultimo_ping = time.time()
        if self.headers.get("Origin") not in (None, "null") and not str(self.headers.get("Origin")).startswith(
                ("http://127.0.0.1", "http://localhost")):
            return self.enviar({"erro": "origem recusada"}, 403)
        rota = self.path.split("?")[0]
        try:
            d = self.corpo()
        except ValueError:
            return self.enviar({"erro": "JSON inválido"}, 400)
        try:
            if rota == "/api/escolher":
                return self.enviar({"caminhos": escolher(d.get("tipo", "video"), d.get("inicial", ""))})
            if rota == "/api/tarefa":
                return self.enviar(criar_tarefas(d))
            if rota == "/api/atualizar":
                pedido = d.get("ferramenta")
                ids_validos = [f for f, _, _ in FERRAMENTAS]
                alvos = ids_validos if pedido == "tudo" else [pedido] if pedido in ids_validos else []
                if pedido == "tudo":
                    lst = estado_ferramentas()
                    alvos = [f["id"] for f in lst if f["em_dia"] is not True and f["id"] in ids_validos]
                with lock:
                    pendentes = {x["params"].get("ferramenta") for x in jobs.values()
                                 if x["tipo"] == "atualizar" and x["status"] in ("fila", "rodando")}
                nomes = {f: n for f, n, _ in FERRAMENTAS}
                ids = [novo_job("atualizar", t("srv.atualizar_v1", v1=nomes[a]), [t("srv.atualizar")], {"ferramenta": a},
                                "ferramentas")["id"] for a in alvos if a not in pendentes]
                return self.enviar({"ids": ids})
            if rota == "/api/complementos" and INSTALADO:
                with lock:
                    ja = any(x["tipo"] == "atualizar" and x["params"].get("ferramenta") == "modelo"
                             and x["status"] in ("fila", "rodando") for x in jobs.values())
                if not ja and complementos.faltando():
                    novo_job("atualizar", t("srv.baixar_modelo_transcricao"), [t("srv.baixar")], {"ferramenta": "modelo"}, "ferramentas")
                return self.enviar({"ok": True})
            if rota == "/api/config":
                return self.enviar(biblioteca.atualizar_config(d))
            if rota == "/api/layout":
                return self.enviar(biblioteca.salvar_layout(d))
            if rota == "/api/ingrid/conversar":
                import ingrid_chat
                return self.enviar(ingrid_chat.conversar(d.get("mensagens") or []))
            if rota == "/api/biblioteca/ler":
                with lock:
                    rodando = any(x["tipo"] == "ler_biblioteca" and x["status"] in ("fila", "rodando") for x in jobs.values())
                if rodando:
                    return self.enviar({"ids": []})
                return self.enviar({"ids": [novo_job("ler_biblioteca", t("srv.ler_biblioteca"), [t("srv.arquivos"), t("srv.tmdb")], {},
                                                     "biblioteca")["id"]]})
            if rota == "/api/organizar":
                return self.enviar(organizador.criar(d))
            if rota == "/api/cancelar_fila":
                return self.enviar({"cancelados": cancelar_fila(bool(d.get("rodando")))})
            if rota == "/api/idioma":
                return self.enviar(biblioteca.idioma_falado(d.get("arquivo", "")))
            if rota == "/api/letterboxd":
                return self.enviar(letterboxd.acao(d))
            if rota == "/api/plex":
                if d.get("acao") == "abrir":  # o Plex Web do servidor deste computador
                    return self.enviar({"ok": webbrowser.open(plex.url_servidor() + "/web/index.html")})
                return self.enviar(plex.acao(d))
            if rota == "/api/organizar/previa":
                return self.enviar(organizador.previa(d.get("estrutura", "")))
            if rota == "/api/organizar/reorganizar":
                return self.enviar(organizador.plano_reorganizar(d.get("estrutura")))
            if rota == "/api/organizar/corrigir":
                return self.enviar(organizador.corrigir_item(d.get("video"), d.get("tmdb")))
            if rota == "/api/biblioteca/acao":
                return self.enviar(biblioteca.acao(d))
            if rota == "/api/legendas/buscar":
                f = next((x for x in biblioteca.biblioteca_publica()["filmes"] if x["id"] == d.get("id")), None)
                if not f:
                    return self.enviar({"erro": t("srv.filme_encontrado")})
                idiomas = d.get("idiomas") or biblioteca.config()["idiomas_aceitos"]
                try:
                    return self.enviar({"resultados": biblioteca.os_buscar(f, idiomas)})
                except RuntimeError as e:
                    return self.enviar({"erro": str(e)})
            if rota == "/api/legendas/baixar":
                f = next((x for x in biblioteca.biblioteca_publica()["filmes"] if x["id"] == d.get("id")), None)
                if not f:
                    return self.enviar({"erro": t("srv.filme_encontrado")})
                try:
                    info = biblioteca.os_baixar(d.get("file_id"), Path(f["video"]), d.get("idioma") or "und")
                except RuntimeError as e:
                    return self.enviar({"erro": str(e)})
                biblioteca.atualizar_um(Path(f["video"]))
                info["verificacao"] = biblioteca.criar_verificacao(f["video"], info["alvo"], d.get("idioma") or "")
                return self.enviar(info)
            if rota.startswith("/api/filme/"):
                fid = d.get("id", "")
                try:
                    if rota == "/api/filme/buscar":
                        return self.enviar({"resultados": biblioteca.buscar_correspondencia(d.get("texto"), d.get("ano", ""))})
                    if rota == "/api/filme/corrigir":
                        return self.enviar(biblioteca.aplicar_correspondencia(fid, d.get("tmdb")))
                    if rota == "/api/filme/desfazer":
                        return self.enviar(biblioteca.desfazer_correspondencia(fid))
                    if rota == "/api/filme/posters":
                        return self.enviar(biblioteca.posters_do_filme(fid))
                    if rota == "/api/filme/poster":
                        return self.enviar(biblioteca.escolher_poster(fid, d.get("caminho")))
                    if rota == "/api/filme/enviar_poster":
                        return self.enviar(biblioteca.enviar_poster(fid, d.get("dados", "")))
                    if rota == "/api/filme/poster_padrao":
                        return self.enviar(biblioteca.poster_padrao(fid))
                    if rota == "/api/filme/ignorar":
                        return self.enviar(biblioteca.ignorar_pendencia(fid, bool(d.get("ignorar"))))
                    if rota == "/api/filme/queimada":
                        return self.enviar(biblioteca.marcar_queimada(fid, d.get("idioma", "")))
                except RuntimeError as e:
                    return self.enviar({"ok": False, "erro": str(e)})
            if rota == "/api/sync_corrigida":
                r = biblioteca.usar_corrigida(d.get("legenda", ""))
                if r.get("ok") and d.get("video"):
                    biblioteca.atualizar_um(Path(d["video"]))
                return self.enviar(r)
            if rota == "/api/entrada/arrumar":
                return self.enviar(biblioteca.arrumar_agora(d.get("nomes")))
            if rota == "/api/entrada/desfazer":
                return self.enviar(biblioteca.desfazer(d.get("para", "")))
            if rota == "/api/testar":
                return self.enviar(testar_chave(d.get("servico")))
            if rota == "/api/sync_usar":
                return self.enviar(usar_resultado(d.get("id"), d.get("i")))
            if rota == "/api/cancelar":
                return self.enviar({"ok": cancelar(d.get("id"))})
            if rota == "/api/copiar_erro":
                j = jobs.get(d.get("id"))
                if not j:
                    return self.enviar({"ok": False, "erro": t("srv.esta_tarefa_esta_mais")})
                copiar_texto(texto_do_erro(j))
                return self.enviar({"ok": True})
            if rota == "/api/limpar":
                with lock:
                    for i in list(ordem):
                        if jobs[i]["status"] in ("ok", "erro", "cancelado", "interrompido"):
                            ordem.remove(i)
                            jobs.pop(i)
                salvar_historico()
                return self.enviar({"ok": True})
            if rota == "/api/abrir":
                alvo = d.get("caminho") or ""
                if d.get("letterboxd_uri"):  # Quero ver: a página do filme no Letterboxd (link do próprio export)
                    u = str(d["letterboxd_uri"])
                    if re.match(r"https://(boxd\.it|letterboxd\.com)/", u):
                        return self.enviar({"ok": webbrowser.open(u)})
                    return self.enviar({"ok": False})
                if d.get("busca") in ("bitsearch", "rutracker"):  # Quero ver: procurar o filme nos sites de torrent
                    return self.enviar({"ok": webbrowser.open(letterboxd.busca_url(d["busca"], d.get("filme") or {}))})
                if d.get("google"):  # Organizar: procurar o nome do arquivo no Google (ex.: achar o título em cirílico)
                    return self.enviar({"ok": webbrowser.open("https://www.google.com/search?q=" + urllib.parse.quote(str(d["google"])[:200]))})
                if d.get("app"):
                    lnk = {a: l for a, _, l in APPS}.get(d["app"])
                    if lnk and lnk.startswith("https://"):
                        if d["app"] == "letterboxd" and d.get("pagina") == "export":
                            lnk += "settings/data/"  # onde o Letterboxd gera o arquivo com a watchlist e as listas
                        if d["app"] == "letterboxd" and str(d.get("tmdb") or "").isdigit():
                            lnk += f"tmdb/{d['tmdb']}"  # o Letterboxd leva à página do filme
                        return self.enviar({"ok": webbrowser.open(lnk)})
                    alvo_app = caminho_app(d["app"], lnk) if lnk else None
                    if not alvo_app:
                        return self.enviar({"ok": False, "erro": t("srv.atalho_aplicativo_encontrado")})
                    (subprocess.Popen(["open", str(alvo_app)]) if MAC else os.startfile(str(alvo_app)))
                    return self.enviar({"ok": True})
                if d.get("editor"):
                    return self.enviar({"ok": abrir_subtitle_edit(alvo)})
                if alvo == "legendas":
                    alvo = str(pasta_legendas())
                return self.enviar({"ok": abrir_no_explorer(alvo)})
        except Exception as e:
            log("POST " + rota + ": " + traceback.format_exc())
            return self.enviar({"erro": str(e)}, 500)
        self.enviar({"erro": "não encontrado"}, 404)


def criar_tarefas(d):
    tipo = d.get("tipo")
    criadas, erros = [], []
    if tipo == "baixar":
        urls = [u.strip() for u in re.split(r"\s+", d.get("url", "")) if u.strip().startswith("http")]
        pasta = limpa_caminho(d.get("pasta")) or str(Path.home() / "Downloads")
        if not urls:
            return {"erro": t("srv.cole_pelo_menos_link")}
        for u in urls:
            params = {"url": u, "pasta": pasta, "formato": d.get("formato", "melhor"),
                      "legendas": bool(d.get("legendas")), "playlist": bool(d.get("playlist"))}
            criadas.append(novo_job("baixar", u, [t("srv.baixar")], params, "downloads")["id"])
        return {"ids": criadas}
    if tipo == "sincronizar":
        return criar_sincronias(d)
    etapas = {"legendar": [t("srv.transcrever"), t("srv.traduzir"), t("srv.pronto")],
              "transcrever": [t("srv.transcrever")], "traduzir": [t("srv.traduzir")]}.get(tipo)
    if not etapas:
        return {"erro": t("srv.tipo_tarefa_desconhecido")}
    arquivos = d.get("arquivos") or []
    if isinstance(arquivos, str):
        arquivos = [a for a in arquivos.splitlines()]
    for a in arquivos:
        a = limpa_caminho(a)
        if not a:
            continue
        if not Path(a).is_file():
            erros.append(t("srv.encontrei", a=a))
            continue
        params = {k: d.get(k) for k in ("idioma", "origem", "destino", "formalidade", "chunk",
                                        "teste", "copiar_para_filme", "motor")}
        params["arquivo"] = a
        params["motor"] = params.get("motor") if params.get("motor") in MOTORES else biblioteca.config().get("tradutor", "codex_cli")
        params["idioma"] = (params.get("idioma") or "").strip()
        params["origem"] = (params.get("origem") or "").strip().upper()
        params["destino"] = (params.get("destino") or "PT-BR").strip().upper()
        params["formalidade"] = params.get("formalidade") or "prefer_more"
        params["chunk"] = int(params.get("chunk") or 80)
        criadas.append(novo_job(tipo, Path(a).name, etapas, params, "legendas")["id"])
    if not criadas and not erros:
        erros.append("Escolha pelo menos um arquivo.")
    return {"ids": criadas, "erros": erros}


def criar_sincronias(d):
    video = limpa_caminho(d.get("video"))
    if not video:
        return {"erro": t("srv.escolha_arquivo_filme")}
    if not Path(video).is_file():
        return {"erro": t("srv.encontrei_filme_video", video=video)}
    metodos = [m for m in ("ffsubsync", "alass", "whisper") if m in (d.get("metodos") or [])]
    if not metodos:
        return {"erro": t("srv.marque_pelo_menos_metodo")}
    legendas = d.get("legendas") or []
    if isinstance(legendas, str):
        legendas = legendas.splitlines()
    criadas, erros = [], []
    for a in legendas:
        a = limpa_caminho(a)
        if not a:
            continue
        if not Path(a).is_file():
            erros.append(t("srv.encontrei", a=a))
            continue
        if Path(a).suffix.lower() not in EXT_LEG:
            erros.append(t("srv.formato_suportado_use_srt", name=Path(a).name))
            continue
        etapas = []
        if "ffsubsync" in metodos:
            etapas.append("ffsubsync")
        if "alass" in metodos:
            etapas.append("alass")
        if "whisper" in metodos:
            etapas += ["Whisper", "Whisper + alass", "Whisper + ffsubsync"]
        params = {"arquivo": video, "legenda": a, "metodos": metodos,
                  "idioma": (d.get("idioma") or "").strip()}
        criadas.append(novo_job("sincronizar", Path(a).name, etapas, params, "sincronia")["id"])
    if not criadas and not erros:
        erros.append("Escolha pelo menos uma legenda.")
    return {"ids": criadas, "erros": erros}


# ------------------------------------------------------------- janela
def edge():
    if MAC:  # Chrome ou Edge no modo app; se não houver, o navegador padrão
        for a in ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"):
            if Path(a).exists():
                return Path(a)
        return None
    for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"),
                 os.environ.get("LOCALAPPDATA")):
        if base:
            p = Path(base) / "Microsoft" / "Edge" / "Application" / "msedge.exe"
            if p.exists():
                return p
    return None


def abrir_janela(url):
    # Windows: janela própria com a barra na cor do tema (janela.py, precisa do pywebview); senão, Edge em modo app
    if INSTALADO:
        subprocess.Popen([str(EXE_JANELA), "--janela", url], cwd=str(PROGRAMA))
        return
    if not MAC:
        import importlib.util
        if importlib.util.find_spec("webview") and (CENTRAL / "janela.py").exists():
            exe = Path(sys.executable)
            exe = exe.with_name("pythonw.exe") if exe.with_name("pythonw.exe").exists() else exe
            subprocess.Popen([str(exe), str(CENTRAL / "janela.py"), url], cwd=str(CENTRAL))
            return
    e = edge()
    if e:
        perfil = DADOS / "janela"
        subprocess.Popen([str(e), f"--app={url}", f"--user-data-dir={perfil}",
                          "--window-size=1240,860", "--no-first-run", "--no-default-browser-check"])
    else:
        webbrowser.open(url)


def e_nosso(porta):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{porta}/api/ping", timeout=2) as r:
            return json.loads(r.read().decode()).get("app") == APP_ID
    except Exception:
        return False


def vigia(servidor):
    """Encerra quando a janela fica fechada por um tempo e não há nada rodando."""
    while True:
        time.sleep(15)
        with lock:
            ocupado = any(j["status"] in ("fila", "rodando", "cancelando") for j in jobs.values())
        if biblioteca.config().get("vigia_ativo") and os.name != "nt":
            continue  # no Mac a Entrada precisa do painel rodando; no Windows quem cuida é a Kinoglaz Vigia, à parte
        if not ocupado and time.time() - ultimo_ping > 90:
            log("janela fechada e fila vazia: encerrando")
            servidor.shutdown()
            return


def main():
    sem_janela = "--sem-janela" in sys.argv
    servidor = None
    for porta in PORTAS:
        try:
            ThreadingHTTPServer.allow_reuse_address = False
            servidor = ThreadingHTTPServer(("127.0.0.1", porta), Handler)
            break
        except OSError:
            if e_nosso(porta):  # já está aberto: só mostra a janela
                if not sem_janela:
                    abrir_janela(f"http://127.0.0.1:{porta}/")
                return
            continue
    if servidor:
        carregar_historico()
    if not servidor:
        log("nenhuma porta livre entre 8765 e 8780")
        return
    biblioteca.init(sys.modules[__name__])
    if INSTALADO:
        try:
            biblioteca.desligar_inicio_uma_vez()
        except Exception:
            log("desligar o início automático: " + traceback.format_exc())

        def vigia_a_parte():
            try:
                biblioteca.ajustar_vigia_externa()
            except Exception:
                log("Kinoglaz Vigia: " + traceback.format_exc())
        threading.Thread(target=vigia_a_parte, daemon=True).start()
    if INSTALADO and biblioteca.config().get("iniciar_com_windows"):
        try:  # quem veio da versão em pasta tem o início automático apontando para ela
            biblioteca.corrigir_inicio()
        except Exception:
            log("início com o Windows: " + traceback.format_exc())
    retomar_fila()
    for nome in filas:
        threading.Thread(target=trabalhador, args=(nome,), daemon=True).start()
    if INSTALADO:
        threading.Thread(target=repor_ferramentas, daemon=True).start()
    if not sem_janela or "--fundo" in sys.argv:  # --fundo: a janela é outro processo (Mac), que já vai abrir
        threading.Thread(target=vigia, args=(servidor,), daemon=True).start()
    if not sem_janela:
        abrir_janela(f"http://127.0.0.1:{porta}/")
    log(f"servidor iniciado na porta {porta}")
    servidor.serve_forever()


if __name__ == "__main__":
    main()
