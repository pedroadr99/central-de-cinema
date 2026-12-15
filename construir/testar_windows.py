"""Testa o instalador pronto num Windows limpo (roda no GitHub Actions; não use no seu PC: ele instala e desinstala).

Uso: python testar_windows.py saida/Instalar-Kinoglaz-X.exe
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
APP, PESSOAL = LOCAL / "Programs/Kinoglaz", LOCAL / "Kinoglaz"
APP_ANTIGO, PESSOAL_ANTIGO = LOCAL / "Programs/Central de Cinema", LOCAL / "Central de Cinema"  # nomes até a 1.3.3
MENU = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs"
MOTOR, JANELA = APP / "CentralMotor.exe", APP / "CentralDeCinema.exe"
FFMPEG = APP / "tools/ffmpeg/bin/ffmpeg.exe"
T = Path(tempfile.mkdtemp(prefix="central-teste-"))
VIDEO = T / "Filme ção (1999).mp4"
SILENCIO = ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"]


def abre(*args):
    subprocess.Popen([str(JANELA), *args], cwd=str(APP))
    for _ in range(120):
        try:
            return api("/api/ping", timeout=2)
        except OSError:
            time.sleep(0.5)
    raise RuntimeError("o painel não respondeu: " + "".join(f.read_text("utf-8", "replace")[-1500:] for f in PESSOAL.rglob("*.log")))


def janela_aberta():
    for _ in range(40):
        if ctypes.windll.user32.FindWindowW(None, "Kinoglaz"):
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
    return abre("--instalador")  # como o instalador abre


@teste("computador novo: o assistente da Ingrid vai abrir")
def _():
    if api("/api/config")["configurado"] is not False:  # é isso que web/assistente.js olha para abrir sozinho
        raise RuntimeError("o app achou que este computador já estava configurado")


def logs_do_app():
    return "".join(f"[{f.name}] " + f.read_text("utf-8", "replace")[-1200:] for f in PESSOAL.rglob("*.log") if f.name != "janela.log")


def janela_log(espera=60):
    """O app anota aqui se a tela carregou mesmo: uma janela em branco também tem título."""
    log = PESSOAL / "dados/janela.log"
    for _ in range(espera * 2):
        if log.exists() and (t := log.read_text("utf-8", "replace")):
            return t
        time.sleep(0.5)
    return "nada anotado"


def fechar_janelas():
    subprocess.run(["powershell", "-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like "
                    "'*--janela http*' -or $_.CommandLine -like '*janela-webview*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force "
                    "-ErrorAction SilentlyContinue }"], timeout=60)
    time.sleep(2)
    (PESSOAL / "dados/janela.log").unlink(missing_ok=True)


@teste("janela na tela, com o conteúdo carregado")
def _():
    if not janela_aberta():
        raise RuntimeError("nenhuma janela \"Kinoglaz\" apareceu em 20 s; janela.log: " + janela_log(1) + "\n" + logs_do_app())
    if not (t := janela_log()).startswith("ok"):
        raise RuntimeError("a janela abriu, mas a tela não carregou: " + t + "\n" + logs_do_app())
    return t


@teste("janela sem o WebView2 do Windows (apagado por antivírus)")
def _():
    url, saidas = "http://127.0.0.1:8765/", []
    base = Path(os.environ["ProgramFiles(x86)"]) / "Microsoft"
    fechar_janelas()
    movidos = []
    try:
        for pasta in ("EdgeWebView/Application", "EdgeCore"):  # 1º só o normal; 2º também a cópia do Edge
            for f in list((base / pasta).glob("*/msedgewebview2.exe")):
                f.rename(f.with_suffix(".fora"))
                movidos.append(f)
            subprocess.Popen([str(JANELA), "--janela", url], cwd=str(APP))
            saidas.append(janela_log())
            fechar_janelas()
    finally:
        for f in movidos:
            f.with_suffix(".fora").rename(f)
    if not movidos or "nada anotado" in saidas or saidas[1].startswith("ok"):
        raise RuntimeError(f"{len(movidos)} arquivos, {saidas}")
    return saidas


@teste("início com o Windows: só grava fora da sessão do instalador")
def _():
    lnk = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs/Startup/Kinoglaz (segundo plano).lnk"
    c = api("/api/config", {"iniciar_com_windows": True})
    if lnk.exists() or not c["atalho_inicio"]:
        raise RuntimeError("gravou o atalho na sessão do instalador" if lnk.exists() else "a escolha não ficou marcada")
    subprocess.run(["taskkill", "/F", "/T", "/IM", "CentralDeCinema.exe"], capture_output=True)
    time.sleep(2)
    abre()
    if not lnk.exists():
        raise RuntimeError("o atalho não foi criado na abertura seguinte")
    api("/api/config", {"iniciar_com_windows": False})
    if lnk.exists():
        raise RuntimeError("o atalho não saiu ao desligar")


def tarefa_vigia():
    return subprocess.run(["schtasks", "/Query", "/TN", "Kinoglaz Vigia"], capture_output=True).returncode == 0


def diario_vigia():
    f = PESSOAL / "dados/vigia.log"
    return f.read_text(encoding="utf-8", errors="replace")[-600:] if f.exists() else "(sem vigia.log)"


@teste("Kinoglaz Vigia: o programa à parte leva os downloads para a Entrada com o app fechado")
def _():
    dl, ent = T / "vigia-downloads", T / "vigia-entrada"
    dl.mkdir(exist_ok=True)
    api("/api/config", {"vigiar": str(dl), "entrada": str(ent), "vigia_ativo": True, "vigia_sempre": True})
    for _ in range(60):
        if api("/api/entrada")["externa"]:
            break
        time.sleep(1)
    else:
        raise RuntimeError(f"a vigia à parte não começou (tarefa registrada: {tarefa_vigia()}); {diario_vigia()}")
    subprocess.run(["taskkill", "/F", "/T", "/IM", "CentralDeCinema.exe"], capture_output=True)
    subprocess.run(["taskkill", "/F", "/T", "/IM", "CentralMotor.exe"], capture_output=True)
    time.sleep(3)
    (dl / "Filme ção (2001).srt").write_text("1\n00:00:01,000 --> 00:00:02,000\noi\n", encoding="utf-8")
    alvo = ent / "Legendas" / "Filme ção (2001).srt"
    for _ in range(40):
        if alvo.exists():
            break
        time.sleep(1)
    else:
        raise RuntimeError(f"a legenda não foi para a Entrada com o app fechado; {diario_vigia()}")
    reg = json.loads((PESSOAL / "dados/entrada.json").read_text(encoding="utf-8"))
    if not any(Path(m["para"]) == alvo for m in reg):
        raise RuntimeError(f"o movimento não entrou no registro: {reg[-2:]}")
    modo = "Agendador de Tarefas" if tarefa_vigia() else "pasta Inicializar"
    abre()
    api("/api/config", {"vigia_sempre": False})
    for _ in range(30):
        if not tarefa_vigia():
            break
        time.sleep(1)
    else:
        raise RuntimeError("a tarefa não saiu ao desligar \"sempre ativa\"")
    api("/api/config", {"vigia_sempre": True})  # fica ligada: o teste de desinstalar confere que ela sai
    return f"{modo}; {diario_vigia()[-200:]}"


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


@teste("botão do Letterboxd")
def _():
    if "letterboxd" not in [a["id"] for a in api("/api/estado")["apps"]]:
        raise RuntimeError("o botão não aparece")
    if not all(api("/api/abrir", d).get("ok") for d in ({"app": "letterboxd"}, {"app": "letterboxd", "tmdb": "54384"})):
        raise RuntimeError("não abriu o navegador")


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


@teste("filme sem som: erro claro e botão Copiar erro")
def _():
    mudo = T / "Mudo ção (2000).mp4"
    roda(FFMPEG, "-y", "-v", "error", "-i", VIDEO, "-an", "-c:v", "copy", mudo)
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
    texto = roda("powershell", "-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw")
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
    if tarefa_vigia():
        raise RuntimeError("a Kinoglaz Vigia continuou no Agendador de Tarefas")


def fecha_app():
    for n in ("CentralDeCinema.exe", "CentralMotor.exe"):
        subprocess.run(["taskkill", "/F", "/T", "/IM", n], capture_output=True)
    # a janela reserva, no Edge, não é filha do app e segura a pasta de dados
    subprocess.run(["powershell", "-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name like 'msedge%'\" | Where-Object { "
                    "$_.CommandLine -match 'AppData\\\\Local\\\\(Kinoglaz|Central de Cinema)' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force "
                    "-ErrorAction SilentlyContinue }"], timeout=60)
    time.sleep(3)


def atalhos(nome):
    """Alvo de cada atalho .lnk com esse nome na área de trabalho, no menu Iniciar e na barra de tarefas."""
    ps = ("[Console]::OutputEncoding=[Text.Encoding]::UTF8; $w=New-Object -ComObject WScript.Shell; "
          "@([Environment]::GetFolderPath('Desktop'),\"$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\",$env:FIXADOS) | "
          "ForEach-Object { Get-ChildItem $_ -Recurse -Filter \"$env:NOME*.lnk\" } | ForEach-Object { $_.FullName + '|' + $w.CreateShortcut($_.FullName).TargetPath }")
    s = roda("powershell", "-NoProfile", "-Command", ps, env={"NOME": nome, "FIXADOS": str(FIXADOS)})
    return dict(x.split("|") for x in s.splitlines() if "|" in x)


FIXADOS = Path(os.environ["APPDATA"]) / "Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar"


@teste("vindo da 1.3.2 (Central de Cinema): tudo passa para o nome Kinoglaz")
def _():
    global JANELA, APP
    if APP.exists():
        raise RuntimeError("a desinstalação deixou a pasta do programa: " + str(list(APP.rglob("*"))[:5]))
    fecha_app()
    PESSOAL.rename(LOCAL / "guardado-do-teste")
    velho = T / "velho.exe"
    urllib.request.urlretrieve("https://github.com/pedroadr99/central-de-cinema/releases/download/v1.3.2/Instalar-Central-de-Cinema-1.3.2.exe", velho)
    roda(velho, *SILENCIO, "/TASKS=area", timeout=600)
    novos = JANELA, APP
    JANELA, APP = APP_ANTIGO / "CentralDeCinema.exe", APP_ANTIGO
    abre()
    api("/api/config", {"segredos": {"openai": "valor-de-teste"}, "legendas": str(T / "legendas"), "vigia_ativo": False, "iniciar_com_windows": True})
    (PESSOAL_ANTIGO / "complementos").mkdir(exist_ok=True)
    (PESSOAL_ANTIGO / "complementos/marca.txt").write_text("x")
    (APP_ANTIGO / "tools/marca.txt").write_text("x")
    FIXADOS.mkdir(parents=True, exist_ok=True)
    antes = atalhos("Central de Cinema")
    shutil.copy(next(MENU.glob("Central de Cinema/*.lnk")), FIXADOS / "Central de Cinema.lnk")
    if len(antes) < 3:
        raise RuntimeError(f"a versão antiga não criou os atalhos esperados: {antes}")
    roda(INSTALADOR, *SILENCIO, timeout=600)  # por cima, com o app aberto
    JANELA, APP = novos
    if APP_ANTIGO.exists() or not (APP / "tools/marca.txt").exists():
        raise RuntimeError("a pasta do programa não foi renomeada")
    # 1a abertura com a pasta de dados presa por outro programa: o app segue com a antiga
    with open(PESSOAL_ANTIGO / "dados/preso.txt", "w"):
        abre()
        if not api("/api/config")["tem"]["openai"] or PESSOAL.exists():
            raise RuntimeError("com a pasta de dados presa, o app não seguiu com a antiga")
        fecha_app()
    abre()
    c = api("/api/config")
    if PESSOAL_ANTIGO.exists() or not (PESSOAL / "complementos/marca.txt").exists():
        raise RuntimeError("a pasta de dados não foi renomeada")
    erros = [m for ruim, m in ((not c["tem"]["openai"], "a chave da OpenAI não passou"),
                               (c["legendas"] != str(T / "legendas"), f"a pasta de legendas não passou ({c['legendas']})")) if ruim]
    if erros:
        raise RuntimeError("; ".join(erros))
    time.sleep(8)
    # desde a 1.3.6 o app desliga uma vez o início automático, e na 1.3.7 a vigia é à parte (Kinoglaz Vigia):
    # quem vinha com "abrir com o Windows" ligado fica sem atalho de início, nem o antigo nem o novo
    inicio = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs/Startup"
    sobrou = [n for n in ("Central de Cinema (segundo plano).lnk", "Kinoglaz (segundo plano).lnk") if (inicio / n).exists()]
    if sobrou or c["atalho_inicio"]:
        raise RuntimeError(f"o app ainda abre com o Windows: {sobrou or 'atalho_inicio marcado'}")
    velhos, agora = atalhos("Central de Cinema"), atalhos("Kinoglaz")  # área de trabalho e menu Iniciar
    if list(velhos) != [str(FIXADOS / "Central de Cinema.lnk")] or len(agora) != 2:
        raise RuntimeError(f"atalhos errados. Antigos: {velhos}. Novos: {agora}")
    errados = {k: v for k, v in {**velhos, **agora}.items() if Path(v) != JANELA}
    if errados or (MENU / "Central de Cinema").exists():
        raise RuntimeError(f"atalhos apontando para o lugar errado: {errados}")
    return list(agora)


@teste("desinstalar depois da troca de nome")
def _():
    fecha_app()
    roda(next(APP.glob("unins*.exe")), *SILENCIO, timeout=300)
    for _ in range(60):
        if not APP.exists():
            break
        time.sleep(1)
    if APP.exists() or atalhos("Kinoglaz") or not (PESSOAL / "dados/config.json").exists():
        raise RuntimeError(f"pasta: {APP.exists()}, atalhos: {atalhos('Kinoglaz')}")


resultado()
