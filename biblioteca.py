"""Biblioteca, Entrada, Configurações e integrações (TMDB e OpenSubtitles).

Carregado pelo servidor.py, que chama init(modulo_do_servidor) para dar acesso à fila
de tarefas (novo_job, atualiza, anota, rodar...). Só usa a biblioteca padrão do Python.
"""
import base64
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

srv = None  # módulo do servidor, preenchido por init()

import textos  # noqa: E402
from caminhos import CENTRAL, DADOS, EXE_JANELA, EXE_MOTOR, INSTALADO  # noqa: E402
from textos import t  # noqa: E402

CONFIG = DADOS / "config.json"
CACHE_BIB = DADOS / "biblioteca.json"
CACHE_SONDA = DADOS / "sondagem.json"
ESTADO_SYNC = DADOS / "sincronia-estado.json"
LAYOUT = DADOS / "layout.json"
ENTRADA_LOG = DADOS / "entrada.json"
TMDB_DIR = DADOS / "tmdb"
POSTERS = DADOS / "posters"
for _p in (TMDB_DIR, POSTERS):
    _p.mkdir(parents=True, exist_ok=True)

EXT_VIDEO = {".mkv", ".mp4", ".avi", ".m4v", ".mov", ".mpg", ".mpeg", ".wmv", ".ts", ".webm", ".m2ts", ".divx", ".ogm"}
EXT_SUB = {".srt", ".ass", ".ssa", ".sub", ".idx", ".vtt", ".sup"}
EXT_TEMP = {".crdownload", ".part", ".tmp", ".opdownload", ".download", ".partial", ".!qb", ".!ut"}
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
UA = "CentralCinema v1.0"
lock = threading.RLock()

# ------------------------------------------------------------------ idiomas
ISO2_3 = {"pt": "por", "en": "eng", "es": "spa", "fr": "fra", "it": "ita", "de": "deu", "ru": "rus", "pl": "pol",
          "ja": "jpn", "ko": "kor", "zh": "zho", "cs": "ces", "sk": "slk", "hu": "hun", "ro": "ron", "nl": "nld",
          "sv": "swe", "no": "nor", "nb": "nor", "da": "dan", "fi": "fin", "tr": "tur", "el": "ell", "ar": "ara",
          "he": "heb", "fa": "fas", "hi": "hin", "uk": "ukr", "bg": "bul", "sr": "srp", "hr": "hrv", "bs": "bos",
          "sl": "slv", "ka": "kat", "hy": "hye", "uz": "uzb", "kk": "kaz", "et": "est", "lv": "lav", "lt": "lit",
          "is": "isl", "ca": "cat", "th": "tha", "vi": "vie", "id": "ind", "wo": "wol", "ga": "gle", "mk": "mkd"}
ISO3_2 = {v: k for k, v in ISO2_3.items()}
ISO3_2["nor"] = "no"
SINONIMOS = {"pob": "por", "ptbr": "por", "pt-br": "por", "pt_br": "por", "brazilian": "por", "portuguese": "por",
             "english": "eng", "spanish": "spa", "french": "fra", "fre": "fra", "italian": "ita", "german": "deu",
             "ger": "deu", "russian": "rus", "polish": "pol", "japanese": "jpn", "korean": "kor", "chinese": "zho",
             "chi": "zho", "czech": "ces", "cze": "ces", "hungarian": "hun", "romanian": "ron", "rum": "ron",
             "dutch": "nld", "dut": "nld", "swedish": "swe", "norwegian": "nor", "danish": "dan", "finnish": "fin",
             "turkish": "tur", "greek": "ell", "gre": "ell", "arabic": "ara", "hebrew": "heb", "persian": "fas",
             "per": "fas", "ukrainian": "ukr", "bulgarian": "bul", "serbian": "srp", "croatian": "hrv",
             "slovak": "slk", "slo": "slk", "georgian": "kat", "geo": "kat", "armenian": "hye", "arm": "hye",
             "spa-la": "spa", "es-la": "spa", "es-419": "spa", "pt-pt": "por", "zh-cn": "zho", "zh-tw": "zho"}
NOMES = {"por": "Português", "eng": "Inglês", "spa": "Espanhol", "fra": "Francês", "ita": "Italiano",
         "deu": "Alemão", "rus": "Russo", "pol": "Polonês", "jpn": "Japonês", "kor": "Coreano", "zho": "Chinês",
         "ces": "Tcheco", "slk": "Eslovaco", "hun": "Húngaro", "ron": "Romeno", "nld": "Holandês", "swe": "Sueco",
         "nor": "Norueguês", "dan": "Dinamarquês", "fin": "Finlandês", "tur": "Turco", "ell": "Grego",
         "ara": "Árabe", "heb": "Hebraico", "fas": "Persa", "hin": "Hindi", "ukr": "Ucraniano", "bul": "Búlgaro",
         "srp": "Sérvio", "hrv": "Croata", "bos": "Bósnio", "slv": "Esloveno", "kat": "Georgiano", "hye": "Armênio",
         "uzb": "Uzbeque", "kaz": "Cazaque", "est": "Estoniano", "lav": "Letão", "lit": "Lituano",
         "isl": "Islandês", "cat": "Catalão", "tha": "Tailandês", "vie": "Vietnamita", "ind": "Indonésio",
         "wol": "Wolof", "gle": "Irlandês", "mkd": "Macedônio", "und": "Não identificado"}
# os nomes acima são os das pastas do Organizar ({idioma}); na tela aparece o nome no idioma do app


def nome_idioma(c):
    return t(f"idioma.{c}") if c in NOMES else c


def nomes_idiomas():
    return {k: nome_idioma(k) for k in NOMES if k != "und"}
DEEPL_ALVO = {"por": "PT-BR", "eng": "EN-US", "spa": "ES", "fra": "FR", "ita": "IT", "deu": "DE", "rus": "RU",
              "pol": "PL", "jpn": "JA", "nld": "NL", "ces": "CS", "hun": "HU", "ron": "RO", "swe": "SV",
              "dan": "DA", "fin": "FI", "tur": "TR", "ell": "EL", "ukr": "UK", "bul": "BG", "kor": "KO",
              "zho": "ZH", "nor": "NB", "slk": "SK", "slv": "SL", "est": "ET", "lav": "LV", "lit": "LT",
              "ind": "ID", "ara": "AR"}
# idioma provável pelo nome da pasta de país (quando ainda não há dados do TMDB)
PAIS_IDIOMA = {"USSR": "rus", "Soviet Union": "rus", "Russia": "rus", "Poland": "pol", "Brazil": "por",
               "Portugal": "por", "Italy": "ita", "France": "fra", "Belgium": "fra", "Germany": "deu",
               "Austria": "deu", "Switzerland": "deu", "XG": "deu", "Japan": "jpn", "South Korea": "kor",
               "Spain": "spa", "Argentina": "spa", "Mexico": "spa", "Colombia": "spa", "Cuba": "spa",
               "Ecuador": "spa", "Panama": "spa", "Paraguay": "spa", "Uruguay": "spa", "United States": "eng",
               "United Kingdom": "eng", "Canada": "eng", "Ireland": "eng", "Australia": "eng",
               "New Zealand": "eng", "Scotland": "eng", "Northern Ireland": "eng", "Jamaica": "eng",
               "Ghana": "eng", "South Africa": "eng", "Czechoslovakia": "ces", "Czech Republic": "ces",
               "Slovakia": "slk", "Hungary": "hun", "Romania": "ron", "Iran": "fas", "Turkey": "tur",
               "Sweden": "swe", "Norway": "nor", "Denmark": "dan", "The Netherlands": "nld", "Curacao": "nld",
               "Suriname": "nld", "Croatia": "hrv", "Bosnia and Herzegovina": "bos", "Uzbekistan": "uzb",
               "Algeria": "ara", "Egypt": "ara", "Iraq": "ara", "Jordan": "ara", "Morocco": "ara",
               "Qatar": "ara", "Saudi Arabia": "ara", "Tunisia": "ara", "Senegal": "fra", "Ivory Coast": "fra",
               "RD Congo": "fra", "New Caledonia": "fra"}

PALAVRAS = {
    "por": "não você que está isso uma muito também então aqui só agora vamos onde ele ela meu sim obrigado".split(),
    "eng": "the you and what is that this to have it don't not with your are i'm".split(),
    "spa": "que no usted está pero qué muy aquí ahora vamos ella señor eso esta bien sí".split(),
    "fra": "je vous est pas que c'est le la les et une qui pour mais oui".split(),
    "ita": "che non sono è il di per una questo cosa lei io anche sì".split(),
    "deu": "ich nicht und ist das die der sie es was du wir ein ja".split(),
    "nld": "ik niet het een je dat wat is en van zijn we".split(),
    "swe": "jag inte det är och att du vi har på en med".split(),
    "ron": "nu este și că să ce eu tu el ea pe la".split(),
    "pol": "nie to jest się że jak co tak ale już".split(),
}


def norm_idioma(cod):
    c = (cod or "").strip().lower().replace("_", "-")
    if c in SINONIMOS:
        return SINONIMOS[c]
    if c in NOMES:
        return c
    if c[:2] in ISO2_3 and (len(c) == 2 or c[2:3] == "-"):
        return ISO2_3[c[:2]]
    return ""


def ler_texto(caminho: Path, limite=200000) -> str:
    dados = caminho.read_bytes()[:limite]
    if dados[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return dados.decode("utf-16", "replace")
    try:
        return dados.decode("utf-8-sig")
    except UnicodeDecodeError as e:
        if e.start > len(dados) - 4:  # cortou no meio de um caractere
            return dados[:e.start].decode("utf-8-sig", "replace")
    # sem UTF: tenta cirílico (Windows-1251) se a maior parte dos bytes altos cair nessa faixa
    altos = sum(1 for b in dados if b >= 0xC0)
    if altos > len(dados) * 0.25:
        return dados.decode("cp1251", "replace")
    return dados.decode("cp1252", "replace")


def detectar_idioma_texto(texto: str) -> str:
    t = re.sub(r"\d+:\d+:\d+[,.]\d+\s*-->\s*\d+:\d+:\d+[,.]\d+|<[^>]+>|\{[^}]+\}", " ", texto)
    letras = [c for c in t if c.isalpha()]
    if len(letras) < 50:
        return "und"
    n = len(letras)

    def frac(lo, hi):
        return sum(1 for c in letras if lo <= c <= hi) / n
    if frac("\u0400", "\u04ff") > 0.4:
        if re.search(r"[іїєґ]", t.lower()):
            return "ukr"
        return "rus"
    if frac("\u0370", "\u03ff") > 0.4:
        return "ell"
    if frac("\u0590", "\u05ff") > 0.4:
        return "heb"
    if frac("\u0600", "\u06ff") > 0.4:
        return "fas" if re.search(r"[پچژگ]", t) else "ara"
    if frac("\u3040", "\u30ff") > 0.1:
        return "jpn"
    if frac("\uac00", "\ud7af") > 0.3:
        return "kor"
    if frac("\u4e00", "\u9fff") > 0.3:
        return "zho"
    baixo = t.lower()
    palavras = re.findall(r"[a-zà-ÿąćęłńóśźżěščřžýůőűğışœ']+", baixo)
    if len(palavras) < 30:
        return "und"
    if sum(baixo.count(c) for c in "ąęłńśźż") > len(palavras) * 0.05:
        return "pol"
    if sum(baixo.count(c) for c in "ěřů") > len(palavras) * 0.03:
        return "ces"
    if sum(baixo.count(c) for c in "őű") > len(palavras) * 0.02:
        return "hun"
    if sum(baixo.count(c) for c in "ğış") > len(palavras) * 0.04:
        return "tur"
    cont = {k: sum(1 for w in palavras if w in set(ws)) for k, ws in PALAVRAS.items()}
    melhor = max(cont, key=cont.get)
    return melhor if cont[melhor] >= max(15, len(palavras) * 0.02) else "und"


def idioma_de_arquivo(sub: Path, stem_video: str = "") -> str:
    resto = sub.stem[len(stem_video):] if stem_video and sub.stem.startswith(stem_video) else sub.stem
    for parte in reversed([p for p in re.split(r"[.\s_\[\]()-]+", resto.lower()) if p]):
        n = norm_idioma(parte)
        if n:
            return n
    m = re.search(r"\.(pt[-_]br|pt[-_]pt|es[-_]la)$", resto.lower())
    if m:
        return norm_idioma(m.group(1))
    if sub.suffix.lower() in (".srt", ".ass", ".ssa", ".vtt"):
        try:
            return detectar_idioma_texto(ler_texto(sub))
        except OSError:
            pass
    return "und"


# ------------------------------------------------------------------ JSON e segredos
def ler_json(caminho: Path, padrao):
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return padrao


def gravar_json(caminho: Path, dados):
    tmp = caminho.with_suffix(caminho.suffix + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")
    for _ in range(5):
        try:
            os.replace(tmp, caminho)
            return
        except OSError:
            time.sleep(0.2)


MAC = sys.platform == "darwin"
_TEM_D = not MAC and Path("D:/").exists()  # o PC do Pedro tem o HD de filmes em D:
_VIDEOS = Path.home() / ("Movies" if MAC else "Videos")

if sys.platform == "win32":
    import ctypes
    import ctypes.wintypes as wt

    class _BLOB(ctypes.Structure):
        _fields_ = [("cbData", wt.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]

    def _entrada(b):
        buf = ctypes.create_string_buffer(b, len(b))
        return _BLOB(len(b), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char))), buf

    def proteger(texto: str) -> str:
        bi, _buf = _entrada(texto.encode("utf-8"))
        bo = _BLOB()
        if not ctypes.windll.crypt32.CryptProtectData(ctypes.byref(bi), None, None, None, None, 1, ctypes.byref(bo)):
            raise OSError("DPAPI recusou proteger o segredo")
        try:
            return "dpapi:" + base64.b64encode(ctypes.string_at(bo.pbData, bo.cbData)).decode()
        finally:
            ctypes.windll.kernel32.LocalFree(bo.pbData)

    def revelar(guardado: str) -> str:
        if not guardado or not guardado.startswith("dpapi:"):
            return ""
        bi, _buf = _entrada(base64.b64decode(guardado[6:]))
        bo = _BLOB()
        if not ctypes.windll.crypt32.CryptUnprotectData(ctypes.byref(bi), None, None, None, None, 1, ctypes.byref(bo)):
            return ""
        try:
            return ctypes.string_at(bo.pbData, bo.cbData).decode("utf-8")
        finally:
            ctypes.windll.kernel32.LocalFree(bo.pbData)
else:  # Mac: o segredo fica no Keychain (Chaves); o config.json guarda só uma referência
    import secrets as _sec

    def proteger(texto: str) -> str:
        conta = "segredo-" + _sec.token_hex(8)
        r = subprocess.run(["security", "add-generic-password", "-U", "-s", "Central de Cinema", "-a", conta, "-w", texto],
                           capture_output=True, timeout=30)
        if r.returncode != 0:
            raise OSError("O Keychain recusou guardar o segredo")
        return "keychain:" + conta

    def revelar(guardado: str) -> str:
        if not guardado or not guardado.startswith("keychain:"):
            return ""
        r = subprocess.run(["security", "find-generic-password", "-s", "Central de Cinema", "-a", guardado[9:], "-w"],
                           capture_output=True, text=True, timeout=30)
        return r.stdout.rstrip("\n") if r.returncode == 0 else ""


# ------------------------------------------------------------------ configuração
SEGREDOS = ("tmdb", "os_chave", "os_senha", "deepl", "anthropic", "openai", "azure")
PADRAO = {
    "biblioteca": r"D:\FILMES" if _TEM_D else str(_VIDEOS / "Filmes"),
    "entrada": r"D:\Entrada" if _TEM_D else str(_VIDEOS / "Entrada"),
    "legendas": r"D:\Legendas" if _TEM_D else str(_VIDEOS / "Legendas"),
    "configurado": False,
    "vigiar": str(Path.home() / "Downloads"),
    "vigia_ativo": True,
    "vigia_desde": 0,
    "iniciar_com_windows": False,
    "vigia_sempre": True,
    "idiomas_aceitos": ["por", "eng"],
    "idioma_app": "pt",  # idioma da interface (web/i18n/<idioma>.json)
    "pais_nacional": "BR",  # filmes deste país não entram nas checagens ("" = nenhum)
    "os_usuario": "",
    "tradutor": "codex_cli",
    "idioma_titulos": "en",
    "idioma_posters": "original",
    "ingrid_ia": "codex_cli",
    "ingrid_assuntos": "foco",
    "azure_regiao": "",
    "modelos": {},
    "visoes": [],
    "segredos": {},
}


def config():
    c = ler_json(CONFIG, {})
    out = dict(PADRAO)
    out.update(c)
    out["segredos"] = dict(c.get("segredos") or {})
    if "configurado" not in c:  # instalação de antes do assistente: quem já tem chaves já configurou
        out["configurado"] = bool(c.get("segredos"))
    if out.get("tradutor") == "deepl":  # o DeepL saiu do app
        out["tradutor"] = "codex_cli"
    if not out.get("vigia_desde"):
        out["vigia_desde"] = time.time()
        salvar_config(out)
    return out


def salvar_config(c):
    with lock:
        gravar_json(CONFIG, c)


def segredo(nome):
    if nome == "deepl":
        v = revelar(config()["segredos"].get("deepl", ""))
        return v or os.environ.get("DEEPL_AUTH_KEY", "").strip()
    return revelar(config()["segredos"].get(nome, ""))


def config_publica():
    c = config()
    pub = {k: v for k, v in c.items() if k != "segredos"}
    pub["tem"] = {s: bool(c["segredos"].get(s)) for s in SEGREDOS}
    pub["tem"]["deepl_env"] = bool(os.environ.get("DEEPL_AUTH_KEY"))
    pub["nomes_idiomas"] = nomes_idiomas()
    pub["windows"] = os.name == "nt" and INSTALADO  # Windows instalado: a vigia é à parte e o app não abre com o sistema
    pub["vigia_externa"] = vigia_externa_viva()
    pub["atalho_inicio"] = atalho_inicio().exists() or atalho_inicio_antigo().exists() or bool(c.get("inicio_pendente"))
    pub["modelos_disponiveis"] = modelos_disponiveis()
    try:
        import organizador
        pub["organizar_origens"] = organizador.origens()
    except Exception:
        pass
    pub.setdefault("estrutura", "{pais}")
    # figurinos da Ingrid por tema: pastas web/ingrid/<tema>/ com as imagens (ingrid.js escolhe pela do tema)
    pub["ingrid_conjuntos"] = sorted(p.name for p in (CENTRAL / "web" / "ingrid").glob("*") if (p / "feliz.webp").exists())
    # usuário do Letterboxd (do .zip importado): as fichas mostram "Minha atividade no Letterboxd" em todos os filmes
    pub["letterboxd_usuario"] = (ler_json(DADOS / "letterboxd.json", {}) or {}).get("usuario") or ""
    return pub


def claude_modelos():
    return [["claude-opus-5-5", "Claude Opus 5.5"], ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
            ["claude-haiku-5-5", t("bib.claude_haiku_5_5")], ["claude-fable-5-2", "Claude Fable 5.2"]]


def modelos_disponiveis():
    """Modelos para as listas de Configurações. Os do ChatGPT vêm da lista que o próprio Codex guarda."""
    gpt = []
    try:
        d = json.loads((Path.home() / ".codex" / "models_cache.json").read_text(encoding="utf-8"))
        gpt = [[m["slug"], m.get("display_name") or m["slug"]] for m in d.get("models") or []
               if m.get("visibility") == "list" and m.get("slug")]
    except (OSError, ValueError, KeyError):
        pass
    gpt = gpt or [["gpt-6.2-sol", "GPT-6.2-Sol"], ["gpt-6.1-sol", "GPT-6.1-Sol"]]
    return {"claude_cli": claude_modelos(), "claude_api": claude_modelos(), "codex_cli": gpt, "openai_api": gpt}


def atualizar_config(d):
    c = config()
    for k in ("biblioteca", "entrada", "vigiar", "legendas", "os_usuario", "tradutor", "azure_regiao", "idioma_titulos", "idioma_posters", "ingrid_ia", "ingrid_assuntos"):
        if k in d:
            c[k] = str(d[k]).strip().strip('"')
    if "configurado" in d:
        c["configurado"] = bool(d["configurado"])
    if d.get("idioma_app") in textos.IDIOMAS:
        c["idioma_app"] = d["idioma_app"]
        # configuração inicial: a lista de idiomas de legenda começa no idioma escolhido (quem já usa mantém a sua)
        if not c.get("configurado") and "idiomas_aceitos" not in d and c.get("idiomas_aceitos") in (["por", "eng"], ["eng"]):
            c["idiomas_aceitos"] = ["eng"] if d["idioma_app"] == "en" else ["por", "eng"]
    if "pais_nacional" in d:
        cod = str(d["pais_nacional"] or "").strip().upper()
        c["pais_nacional"] = cod if re.fullmatch(r"[A-Z]{2}", cod) else ""
    if "estrutura" in d:
        c["estrutura"] = str(d["estrutura"] or "").strip().strip("/\\") or "{pais}"
    if isinstance(d.get("organizar_origens"), list):
        c["organizar_origens"] = [{"pasta": str(o.get("pasta", "")).strip().strip('"'), "modo": "link" if o.get("modo") == "link" else "mover",
                                   "ativo": bool(o.get("ativo", True))} for o in d["organizar_origens"] if str(o.get("pasta") or "").strip()]
        c["origens_v138"] = True
    for k in ("usa_torrent", "organizar_legendas"):
        if k in d:
            c[k] = bool(d[k])
    if "vigia_ativo" in d:
        ligou = bool(d["vigia_ativo"]) and not c.get("vigia_ativo")
        c["vigia_ativo"] = bool(d["vigia_ativo"])
        if ligou:
            c["vigia_desde"] = time.time()
    if "vigia_sempre" in d:
        c["vigia_sempre"] = bool(d["vigia_sempre"])
    if "idiomas_aceitos" in d:
        c["idiomas_aceitos"] = [norm_idioma(x) or x for x in d["idiomas_aceitos"] if x][:12]
    if isinstance(d.get("modelos"), dict):
        c["modelos"] = {str(k): str(v).strip() for k, v in d["modelos"].items() if str(v).strip()}
    if "visoes" in d and isinstance(d["visoes"], list):
        c["visoes"] = d["visoes"][:40]
    for s in SEGREDOS:
        if s in (d.get("segredos") or {}):
            v = str(d["segredos"][s] or "").strip()
            if v:
                c["segredos"][s] = proteger(v)
            else:
                c["segredos"].pop(s, None)
    salvar_config(c)
    if "vigia_ativo" in d or "vigia_sempre" in d:
        threading.Thread(target=ajustar_vigia_externa, daemon=True).start()
    if "iniciar_com_windows" in d:
        c["iniciar_com_windows"] = bool(d["iniciar_com_windows"])
        # Na sessão aberta pelo instalador, gravar na pasta Inicializar parece coisa de vírus para alguns
        # antivírus, que apagam até arquivos do Windows. Fica anotado e é feito na próxima abertura.
        c["inicio_pendente"] = c["iniciar_com_windows"] and pelo_instalador()
        if not c["inicio_pendente"]:
            definir_inicio(c["iniciar_com_windows"])
        salvar_config(c)
    return config_publica()


def pelo_instalador():
    return "--instalador" in sys.argv


def atalho_inicio() -> Path:
    if MAC:
        return Path.home() / "Library" / "LaunchAgents" / "com.centraldecinema.plist"
    return Path(os.environ.get("APPDATA", "")) / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup" / "Kinoglaz (segundo plano).lnk"


def atalho_inicio_antigo() -> Path:
    """O atalho de início com o nome que o app tinha até a 1.3.3 (no Mac o nome do item não mudou)."""
    return atalho_inicio().with_name("com.centraldecinema.plist" if MAC else "Central de Cinema (segundo plano).lnk")


def corrigir_inicio():
    """Quem veio da versão em pasta tem o atalho de início apontando para ela. Só mexe nesse caso:
    regravar o atalho a cada abertura faz antivírus confundir a instalação com um vírus."""
    if pelo_instalador():
        return
    c = config()
    if c.get("inicio_pendente"):
        definir_inicio(True)
        c["inicio_pendente"] = False
        salvar_config(c)
        return
    lnk = atalho_inicio()
    if not MAC and atalho_inicio_antigo().exists():
        definir_inicio(True)  # troca pelo de nome novo
        return
    if not lnk.exists():
        return
    exe = str(EXE_MOTOR if MAC else EXE_JANELA)
    bruto = lnk.read_bytes()
    if not any(exe.lower() in bruto.decode(c, "ignore").lower() for c in ("utf-8", "utf-16-le", "mbcs" if os.name == "nt" else "latin-1")):
        definir_inicio(True)


def desligar_inicio_uma_vez():
    """1.3.6: abrir junto com o sistema passou a ser só escolha explícita. Quem tinha ligado (ou herdou o atalho da
    versão em pasta) fica com ele desligado uma vez; dá para ligar de novo em Configurações > Pastas."""
    c = config()
    if c.get("inicio_revisto"):
        return
    definir_inicio(False)
    c.update(iniciar_com_windows=False, inicio_pendente=False, inicio_revisto=True)
    salvar_config(c)


def definir_inicio(ligar):
    lnk = atalho_inicio()
    if not MAC:
        atalho_inicio_antigo().unlink(missing_ok=True)
    if not ligar:
        lnk.unlink(missing_ok=True)
        return
    if MAC:  # LaunchAgent: abre em segundo plano quando a pessoa entra no Mac
        import plistlib
        if "/AppTranslocation/" in str(EXE_MOTOR) or str(EXE_MOTOR).startswith("/Volumes/"):
            return  # aberto direto do .dmg: só vale depois de arrastar para Aplicativos
        comando = [str(EXE_MOTOR), "--sem-janela"] if INSTALADO else [sys.executable, str(CENTRAL / "servidor.py"), "--sem-janela"]
        lnk.parent.mkdir(parents=True, exist_ok=True)
        with open(lnk, "wb") as f:
            plistlib.dump({"Label": "com.centraldecinema", "ProgramArguments": comando,
                           "WorkingDirectory": str(Path.home() if INSTALADO else CENTRAL), "RunAtLoad": True}, f)
        return
    pyw, args = Path(sys.executable).with_name("pythonw.exe"), f'"{CENTRAL / "servidor.py"}" --sem-janela'
    icone, pasta = str(CENTRAL / "icone.ico") + ",0", CENTRAL
    if INSTALADO:
        pyw, args, icone, pasta = EXE_JANELA, "--sem-janela", f"{EXE_JANELA},0", EXE_JANELA.parent
    ps = ("$s=New-Object -ComObject WScript.Shell;$l=$s.CreateShortcut($env:LNK);$l.TargetPath=$env:TGT;"
          "$l.Arguments=$env:ARGS;$l.WorkingDirectory=$env:WD;$l.IconLocation=$env:ICO;$l.Save()")
    env = dict(os.environ, LNK=str(lnk), TGT=str(pyw), ARGS=args, WD=str(pasta), ICO=icone)
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], env=env, capture_output=True,
                   creationflags=NO_WINDOW, timeout=30)


# ------------------------------------------------------------------ layout (modo de edição)
def ler_layout():
    return ler_json(LAYOUT, {})


def salvar_layout(d):
    if not d:
        LAYOUT.unlink(missing_ok=True)
        return {}
    gravar_json(LAYOUT, d)
    return d


# ------------------------------------------------------------------ TMDB
def tmdb_get(caminho, params=None):
    chave = segredo("tmdb")
    if not chave:
        raise RuntimeError(t("bib.falta_chave_tmdb_configuracoes"))
    params = dict(params or {})
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if chave.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {chave}"
    else:
        params["api_key"] = chave
    url = f"https://api.themoviedb.org/3{caminho}?{urllib.parse.urlencode(params)}"
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(2 + tentativa * 2)
                continue
            if e.code == 401:
                raise RuntimeError(t("bib.tmdb_recusou_chave_confira"))
            if e.code == 404:
                return None
            raise RuntimeError(t("bib.tmdb_respondeu_erro_code", code=e.code))
    raise RuntimeError(t("bib.tmdb_pediu_esperar_varias"))


def tmdb_filme(tmdb_id, forcar=False):
    arq = TMDB_DIR / f"{tmdb_id}.json"
    if arq.exists() and not forcar:
        return ler_json(arq, None)
    d = tmdb_get(f"/movie/{tmdb_id}", {"append_to_response": "credits,external_ids,translations", "language": "pt-BR"})
    if not d:
        return None
    # título em cada idioma (para a opção "idioma dos títulos"); prefere EUA para inglês e Brasil para português
    titulos = {}
    preferido = {"en": "US", "pt": "BR", "es": "ES", "fr": "FR", "de": "DE"}
    for t in sorted((d.get("translations") or {}).get("translations") or [],
                    key=lambda t: t.get("iso_3166_1") != preferido.get(t.get("iso_639_1"))):
        tit = ((t.get("data") or {}).get("title") or "").strip()
        if tit and t.get("iso_639_1") not in titulos:
            titulos[t["iso_639_1"]] = tit
    diretores = [c.get("name") for c in (d.get("credits") or {}).get("crew", []) if c.get("job") == "Director"]
    if any(not latino(n or "") for n in diretores):  # em pt-BR o TMDB às vezes devolve o nome em cirílico
        cr = tmdb_get(f"/movie/{tmdb_id}/credits", {"language": "en-US"}) or {}
        diretores = [c.get("name") for c in cr.get("crew", []) if c.get("job") == "Director"] or diretores
    orig_lang = (d.get("original_language") or "").lower()
    if d.get("original_title"):
        titulos.setdefault(orig_lang, d["original_title"])
    enxuto = {
        "titulos": titulos,
        "id": d.get("id"), "titulo_pt": d.get("title"), "titulo_original": d.get("original_title"),
        "ano": (d.get("release_date") or "")[:4], "idioma_original": norm_idioma(d.get("original_language") or ""),
        "paises": [p.get("iso_3166_1") for p in d.get("production_countries") or []],
        "pais_origem": d.get("origin_country") or [],
        "generos": [g.get("name") for g in d.get("genres") or []],
        "diretores": diretores,
        "duracao": d.get("runtime"), "imdb": (d.get("external_ids") or {}).get("imdb_id") or d.get("imdb_id"),
        "poster": d.get("poster_path"), "sinopse": d.get("overview"), "nota": d.get("vote_average"),
    }
    gravar_json(arq, enxuto)
    return enxuto


def posters_por_idioma(tmdb_id, meta):
    """Melhor pôster (mais votado) no idioma original, em inglês e em português; fica guardado no cache do filme."""
    if isinstance(meta.get("posters_idioma"), dict):
        return meta["posters_idioma"]
    orig = ISO3_2.get(meta.get("idioma_original") or "", "") or ""
    d = tmdb_get(f"/movie/{tmdb_id}/images", {"include_image_language": ",".join(x for x in (orig, "en", "pt", "null") if x)})
    if d is None:
        return {}
    melhor = {}
    for p in sorted(d.get("posters") or [], key=lambda p: -(p.get("vote_count") or 0)):
        melhor.setdefault(p.get("iso_639_1") or "", p["file_path"])
    res = {"original": melhor.get(orig) or melhor.get("") or "", "en": melhor.get("en", ""), "pt": melhor.get("pt", "")}
    meta["posters_idioma"] = res
    gravar_json(TMDB_DIR / f"{tmdb_id}.json", meta)
    return res


def poster_preferido(tmdb_id, meta, pref):
    """Baixa o pôster no idioma escolhido (ou, se não houver, no original) como {id}-{idioma}.jpg."""
    if pref not in ("original", "en", "pt") or (POSTERS / f"{tmdb_id}-{pref}.jpg").exists():
        return
    caminhos = posters_por_idioma(tmdb_id, meta)
    caminho = caminhos.get(pref) or caminhos.get("original")
    if caminho:
        baixar_poster(tmdb_id, caminho, nome=f"{tmdb_id}-{pref}")


def falta_poster_preferido(f, pref):
    tid = f.get("tmdb")
    if not tid or (POSTERS / f"{tid}-{pref}.jpg").exists():
        return False
    meta = ler_json(TMDB_DIR / f"{tid}.json", None) or {}
    cam = meta.get("posters_idioma")
    return not isinstance(cam, dict) or bool(cam.get(pref) or cam.get("original"))


def tmdb_buscar(titulo, ano=""):
    p = {"query": titulo, "language": "pt-BR"}
    if ano:
        p["year"] = ano
    d = tmdb_get("/search/movie", p) or {}
    return d.get("results") or []


def baixar_poster(tmdb_id, caminho_poster, tamanho="w342", nome=None):
    destino = POSTERS / f"{nome or tmdb_id}.jpg"
    if destino.exists() or not caminho_poster:
        return destino.exists()
    url = f"https://image.tmdb.org/t/p/{tamanho}{caminho_poster}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
            destino.write_bytes(r.read())
        return True
    except Exception:
        return False


# ------------------------------------------------------------------ OpenSubtitles
OS_API = "https://api.opensubtitles.com/api/v1"
_os_token = {"t": "", "base": "", "quando": 0}


def os_req(metodo, caminho, params=None, corpo=None, auth=False, base=None, repetir=True):
    chave = segredo("os_chave")
    if not chave:
        raise RuntimeError(t("bib.falta_chave_api_opensubtitles"))
    url = (base or OS_API) + caminho
    if params:
        url += "?" + urllib.parse.urlencode(sorted((k, str(v).lower()) for k, v in params.items() if v not in (None, "")))
    headers = {"Api-Key": chave, "User-Agent": UA, "Accept": "application/json", "Content-Type": "application/json"}
    if auth and _os_token["t"]:
        headers["Authorization"] = f"Bearer {_os_token['t']}"
    dados = json.dumps(corpo).encode() if corpo is not None else None
    req = urllib.request.Request(url, data=dados, headers=headers, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read().decode("utf-8")).get("message", "")
        except Exception:
            msg = ""
        # o site pode invalidar o login guardado antes da hora ("invalid token"): entra de novo e repete uma vez
        if auth and repetir and _os_token["t"] and (e.code == 401 or "token" in str(msg).lower()):
            _os_token.update(t="", base="", quando=0)
            if os_login():
                return os_req(metodo, caminho, params, corpo, auth, base, repetir=False)
        if e.code in (401, 403) and not msg:
            msg = t("bib.chave_ou_login_recusados")
        if e.code == 406 and not msg:
            msg = t("bib.limite_diario_downloads_atingido")
        raise RuntimeError(f"OpenSubtitles: {msg or t('bib.erro_codigo', codigo=e.code)}")


def os_login():
    usuario, senha = config().get("os_usuario"), segredo("os_senha")
    if not usuario or not senha:
        return False
    if _os_token["t"] and time.time() - _os_token["quando"] < 12 * 3600:
        return True
    corpo = {"username": usuario, "password": senha}
    try:
        d = os_req("POST", "/login", corpo=corpo)
    except RuntimeError as e:
        if "rate limit" not in str(e).lower():
            raise
        time.sleep(1.5)  # o site aceita um login por segundo
        d = os_req("POST", "/login", corpo=corpo)
    _os_token.update(t=d.get("token", ""), base=d.get("base_url", ""), quando=time.time())
    return bool(_os_token["t"])


def hash_os(caminho: Path) -> str:
    """Impressão digital do OpenSubtitles: tamanho + soma dos primeiros e últimos 64 KB."""
    tam = caminho.stat().st_size
    if tam < 131072:
        return ""
    h = tam
    with open(caminho, "rb") as f:
        for pos in (0, tam - 65536):
            f.seek(pos)
            bloco = f.read(65536)
            for (v,) in struct.iter_unpack("<Q", bloco):
                h = (h + v) & 0xFFFFFFFFFFFFFFFF
    return f"{h:016x}"


def os_codigos(iso3_lista):
    out = []
    for i in iso3_lista:
        if i == "por":
            out += ["pt-br", "pt-pt"]
        elif i == "zho":
            out += ["zh-cn", "zh-tw"]
        elif i in ISO3_2:
            out.append(ISO3_2[i])
    return ",".join(sorted(set(out)))


def os_buscar(filme, idiomas):
    params = {"languages": os_codigos(idiomas), "type": "movie"}
    if filme.get("tmdb"):
        params["tmdb_id"] = filme["tmdb"]
    elif filme.get("imdb"):
        params["imdb_id"] = re.sub(r"\D", "", filme["imdb"])
    else:
        params["query"] = filme.get("titulo", "")
        if filme.get("ano"):
            params["year"] = filme["ano"]
    try:
        params["moviehash"] = hash_os(Path(filme["video"]))
    except OSError:
        pass
    d = os_req("GET", "/subtitles", params)
    res = []
    for item in d.get("data") or []:
        a = item.get("attributes") or {}
        arquivos = a.get("files") or []
        if not arquivos:
            continue
        res.append({
            "file_id": arquivos[0].get("file_id"), "nome": arquivos[0].get("file_name") or a.get("release"),
            "release": a.get("release") or "", "idioma": norm_idioma(a.get("language") or "") or "und",
            "idioma_os": a.get("language"), "downloads": a.get("download_count") or 0,
            "hash": bool(a.get("moviehash_match")), "fps": a.get("fps"), "ia": bool(a.get("ai_translated") or a.get("machine_translated")),
            "deficientes": bool(a.get("hearing_impaired")), "nota": a.get("ratings"),
            "enviado": (a.get("upload_date") or "")[:10], "url": a.get("url"),
        })
    ordem = {i: n for n, i in enumerate(idiomas)}
    res.sort(key=lambda r: (not r["hash"], ordem.get(r["idioma"], 99), r["ia"], -r["downloads"]))
    return res


def os_baixar(file_id, video: Path, idioma: str):
    logado = False
    try:
        logado = os_login()
    except RuntimeError:
        logado = False
    base = f"https://{_os_token['base']}/api/v1" if logado and _os_token["base"] else None
    d = os_req("POST", "/download", corpo={"file_id": int(file_id)}, auth=logado, base=base)
    link = d.get("link")
    if not link:
        raise RuntimeError(t("bib.opensubtitles_devolveu_arquivo"))
    with urllib.request.urlopen(urllib.request.Request(link, headers={"User-Agent": UA}), timeout=60) as r:
        conteudo = r.read()
    ext = Path(d.get("file_name") or "x.srt").suffix.lower() or ".srt"
    if ext not in (".srt", ".ass", ".ssa", ".vtt", ".sub"):
        ext = ".srt"
    alvo = video.with_name(f"{video.stem}.{idioma}{ext}")
    bak = guardar_bak(alvo)
    alvo.write_bytes(conteudo)
    return {"alvo": str(alvo), "bak": str(bak) if bak else "", "restantes": d.get("remaining"),
            "reinicia": d.get("reset_time")}


def guardar_bak(alvo: Path):
    if not alvo.exists():
        return None
    bak = alvo.with_name(alvo.name + ".bak")
    n = 2
    while bak.exists():
        bak = alvo.with_name(f"{alvo.name}.bak{n}")
        n += 1
    os.replace(alvo, bak)
    return bak


# ------------------------------------------------------------------ leitura da biblioteca
PASTA_RE = re.compile(r"^(?P<titulo>.+?)\s*\((?P<ano>\d{4})\)(?:\s*\{tmdb-(?P<tmdb>\d+)\})?")
_sonda = {"dados": None}


def sondar(video: Path):
    """Faixas de legenda embutidas e resolução (com cache por tamanho e data do arquivo)."""
    if _sonda["dados"] is None:
        _sonda["dados"] = ler_json(CACHE_SONDA, {})
    st = video.stat()
    chave = f"{video}|{st.st_size}|{int(st.st_mtime)}"
    if chave in _sonda["dados"]:
        return _sonda["dados"][chave]
    info = {"altura": 0, "legendas": [], "duracao": 0}
    try:
        out = subprocess.run([str(srv.FFPROBE), "-v", "error", "-print_format", "json", "-show_streams",
                              "-show_format", str(video)], capture_output=True, timeout=90,
                             creationflags=NO_WINDOW).stdout
        d = json.loads(out.decode("utf-8", "replace") or "{}")
        for s in d.get("streams") or []:
            if s.get("codec_type") == "video" and not info["altura"]:
                info["altura"] = int(s.get("height") or 0)
            elif s.get("codec_type") == "subtitle":
                tags = s.get("tags") or {}
                info["legendas"].append({"indice": s.get("index"), "codec": s.get("codec_name"),
                                         "idioma": norm_idioma(tags.get("language") or "") or "und",
                                         "titulo": tags.get("title") or ""})
        info["duracao"] = float((d.get("format") or {}).get("duration") or 0)
    except Exception:
        pass
    with lock:
        _sonda["dados"][chave] = info
    return info


def salvar_sondas():
    if _sonda["dados"] is not None:
        with lock:
            gravar_json(CACHE_SONDA, _sonda["dados"])


def qualidade(altura):
    if not altura:
        return "?"
    if altura >= 1800:
        return "4K"
    if altura >= 900:
        return "1080p"
    if altura >= 650:
        return "720p"
    return "SD"


def filme_id(video: Path):
    return hashlib.sha1(str(video).lower().encode()).hexdigest()[:12]


def ler_filme(video: Path, raiz: Path, tmdb_conhecido=""):
    pasta = video.parent
    m = PASTA_RE.match(pasta.name) or PASTA_RE.match(video.stem)
    titulo = m.group("titulo").strip() if m else video.stem
    ano = m.group("ano") if m else ""
    tmdb = (m.group("tmdb") if m and m.group("tmdb") else "") or (tmdb_conhecido or "")
    corr = correcoes().get(filme_id(video)) or {}
    if corr.get("tmdb"):
        tmdb = str(corr["tmdb"])
    try:
        rel = pasta.relative_to(raiz).parts
    except ValueError:
        rel = ()
    pais = rel[0] if len(rel) >= 2 else ""
    st = video.stat()
    info = sondar(video)
    subs = []
    for s in sorted(pasta.iterdir()):
        nome = s.name.lower()
        if s.suffix.lower() not in EXT_SUB or not s.is_file() or ".sync-" in nome:
            continue
        if not s.stem.lower().startswith(video.stem.lower()[:max(4, len(video.stem) // 2)]) and len(
                [x for x in pasta.iterdir() if x.suffix.lower() in EXT_VIDEO]) > 1:
            continue
        subs.append({"caminho": str(s), "nome": s.name, "idioma": idioma_de_arquivo(s, video.stem),
                     "tipo": "arquivo", "formato": s.suffix.lower().lstrip(".")})
    for e in info["legendas"]:
        subs.append({"caminho": f"{video}#{e['indice']}", "nome": e["titulo"] or f"Faixa {e['indice']}",
                     "idioma": e["idioma"], "tipo": "embutida", "formato": e["codec"]})
    f = {"id": filme_id(video), "titulo": titulo, "ano": ano, "pais": pais, "tmdb": tmdb,
         "video": str(video), "pasta": str(pasta), "tamanho": st.st_size, "adicionado": int(st.st_mtime),
         "altura": info["altura"], "qualidade": qualidade(info["altura"]), "duracao": info["duracao"],
         "legendas": subs, "ext": video.suffix.lower().lstrip(".")}
    meta = None
    if tmdb and (TMDB_DIR / f"{tmdb}.json").exists():
        meta = ler_json(TMDB_DIR / f"{tmdb}.json", None)
    if meta:
        f.update(titulo_pt=meta.get("titulo_pt"), titulo_original=meta.get("titulo_original"),
                 diretores=meta.get("diretores") or [], generos=meta.get("generos") or [],
                 idioma_original=meta.get("idioma_original") or "", paises_tmdb=meta.get("paises") or [],
                 pais_origem=meta.get("pais_origem") or [], imdb=meta.get("imdb") or "",
                 sinopse=meta.get("sinopse") or "", nota=meta.get("nota"), titulos=meta.get("titulos") or {},
                 meta_ok=True)
    f["corrigido"] = bool(corr.get("tmdb"))
    poster = corr.get("poster") if corr.get("poster") and (POSTERS / f"{corr['poster']}.jpg").exists() else (
        str(tmdb) if tmdb and (POSTERS / f"{tmdb}.jpg").exists() else "")
    f["poster"] = bool(poster)
    f["poster_manual"] = bool(corr.get("poster")) and poster == corr.get("poster")
    f["poster_url"] = f"/api/poster/{poster}" if poster else ""
    if not f.get("idioma_original"):
        f["idioma_original"] = PAIS_IDIOMA.get(pais, "")
        f["idioma_estimado"] = True
    return f


def videos_da_biblioteca(raiz: Path):
    for dirpath, dirnames, arquivos in os.walk(raiz):
        dirnames[:] = [d for d in dirnames if not d.startswith((".", "_"))]
        for a in arquivos:
            p = Path(dirpath) / a
            if p.suffix.lower() in EXT_VIDEO and "sample" not in a.lower():
                yield p


def cache_biblioteca():
    return ler_json(CACHE_BIB, {"filmes": [], "lido_em": 0, "raiz": ""})


def atualizar_um(video: Path):
    """Relê um filme depois de uma ação (legenda nova, tradução...)."""
    c = config()
    raiz = Path(c["biblioteca"])
    with lock:
        cache = cache_biblioteca()
        antigo = next((x for x in cache["filmes"] if x["id"] == filme_id(video)), {})
        novo = ler_filme(video, raiz, antigo.get("tmdb", ""))
        cache["filmes"] = [x for x in cache["filmes"] if x["id"] != novo["id"]] + [novo]
        gravar_json(CACHE_BIB, cache)
    salvar_sondas()
    return novo


# ------------------------------------------------------------------ situação das legendas
_sync = {"dados": None}


def estado_sync():
    if _sync["dados"] is None:
        _sync["dados"] = ler_json(ESTADO_SYNC, {})
    return _sync["dados"]


def chave_sub(caminho):
    p = Path(caminho)
    try:
        st = p.stat()
        return f"{p}|{st.st_size}|{int(st.st_mtime)}"
    except OSError:
        return str(p)


def marcar_sync(caminho, info):
    with lock:
        estado_sync()[chave_sub(caminho)] = dict(info, quando=time.time())
        gravar_json(ESTADO_SYNC, _sync["dados"])


PAISES_EN = ler_json(CENTRAL / "web" / "paises.json", {})  # código ISO -> nome em inglês (o das pastas)


def e_nacional(f, cod):
    """Filme do país escolhido em Configurações (pela pasta ou pelo país de origem do TMDB)."""
    if not cod:
        return False
    nomes = {cod.lower(), (PAISES_EN.get(cod) or "").lower()}
    return (f.get("pais") or "").lower() in nomes or cod in (f.get("pais_origem") or []) or (
        not f.get("pais_origem") and (f.get("paises_tmdb") or [None])[0] == cod)


def avaliar(f, aceitos, nacional="BR"):
    """Hierarquia combinada com o Pedro: nacional > aceita e sincronizada > aceita sem verificar
    > fora de sincronia > tem no idioma original (traduzir) > só o filme."""
    sync = estado_sync()
    for s in f["legendas"]:
        s["sync"] = None
        if s["tipo"] == "arquivo":
            e = sync.get(chave_sub(s["caminho"]))
            if e:
                s["sync"] = e.get("status")
                s["sync_info"] = e.get("ajuste", "")
                s["corrigida"] = e.get("corrigida", "")
    if e_nacional(f, nacional):
        return "nacional"
    aceitas = [s for s in f["legendas"] if s["idioma"] in aceitos]
    if aceitas:
        if any(s["tipo"] in ("embutida", "queimada") or s["sync"] == "ok" for s in aceitas):
            return "ok"
        return "verificar"  # "fora" de versões antigas: verificar de novo já corrige
    orig = f.get("idioma_original")
    if orig and any(s["idioma"] == orig for s in f["legendas"]):
        return "traduzir"
    return "sem_legenda"


def latino(t):
    return all(ord(ch) < 0x0250 or ch in "’–—…" for ch in t)


def titulo_exibir(f, idioma):
    """Título no idioma escolhido em Configurações. Sem tradução nesse idioma, usa o título original
    (se for em alfabeto latino) ou o nome da pasta (o FileBot já gravava em inglês)."""
    tit = f.get("titulos") or {}
    orig = f.get("titulo_original") or ""
    if idioma == "original":
        return orig or f["titulo"]
    if tit.get(idioma):
        return tit[idioma]
    if idioma == "pt" and f.get("titulo_pt"):
        return f["titulo_pt"]
    if orig and latino(orig) and idioma == "en" and (f.get("idioma_original") or "") == "eng":
        return orig
    return f["titulo"]


PENDENTES = ("sem_legenda", "traduzir", "verificar")


def biblioteca_publica():
    c = config()
    aceitos = c["idiomas_aceitos"]
    idioma = c.get("idioma_titulos") or "en"
    pref = c.get("idioma_posters") or "original"
    cache = cache_biblioteca()
    corr = correcoes()
    filmes = []
    for f in cache["filmes"]:
        f = dict(f, legendas=[dict(s) for s in f["legendas"]])
        q = (corr.get(f.get("id")) or {}).get("queimada")
        if q:  # legenda gravada na imagem, marcada à mão na ficha
            f["legendas"].insert(0, {"tipo": "queimada", "idioma": q, "nome": t("bib.gravada_imagem"), "caminho": "", "formato": ""})
            f["queimada"] = q
        f["status"] = avaliar(f, aceitos, c.get("pais_nacional") or "")
        if f["status"] in PENDENTES and (corr.get(f.get("id")) or {}).get("ignorada"):
            f["pendencia"], f["status"] = f["status"], "ignorado"  # a pendência existe, mas a pessoa decidiu deixar para lá
        f["titulo_exibir"] = titulo_exibir(f, idioma)
        f["pais_nome"] = pais_do_filme(f)
        if "poster_url" not in f:  # cache antigo
            f["poster_url"] = f"/api/poster/{f['tmdb']}" if f.get("poster") else ""
        if f.get("tmdb") and not f.get("poster_manual"):  # pôster no idioma escolhido em Configurações
            for nome in (f"{f['tmdb']}-{pref}", f"{f['tmdb']}-original"):
                if (POSTERS / f"{nome}.jpg").exists():
                    f["poster"], f["poster_url"] = True, f"/api/poster/{nome}"
                    break
        filmes.append(f)
    filmes.sort(key=lambda x: (x["titulo_exibir"].lower(), x["ano"]))
    return {"filmes": filmes, "lido_em": cache.get("lido_em", 0), "raiz": c["biblioteca"],
            "aceitos": aceitos, "nomes_idiomas": dict(nomes_idiomas(), und=nome_idioma("und")), "tem_tmdb": bool(segredo("tmdb")),
            "tem_os": bool(segredo("os_chave"))}


# ------------------------------------------------------------------ países
PAISES_ARQ = DADOS / "paises.json"
# códigos que o TMDB/FileBot usam para países que não existem mais, e alguns que ficam ambíguos
HISTORICOS = {"XG": "East Germany", "DD": "East Germany", "SU": "Soviet Union", "YU": "Yugoslavia",
              "CS": "Czechoslovakia", "XC": "Czechoslovakia", "XK": "Kosovo", "AN": "Netherlands Antilles",
              "BU": "Burma", "ZR": "Zaire", "TP": "East Timor", "XI": "Northern Ireland", "XS": "Serbia and Montenegro",
              "SCG": "Serbia and Montenegro"}
_paises = {"d": None}


def paises_tmdb():
    if _paises["d"] is None:
        _paises["d"] = ler_json(PAISES_ARQ, {})
    if not _paises["d"] and segredo("tmdb"):
        lista = tmdb_get("/configuration/countries", {"language": "en-US"}) or []
        _paises["d"] = {p["iso_3166_1"]: p.get("english_name") or p.get("native_name") for p in lista}
        gravar_json(PAISES_ARQ, _paises["d"])
    return _paises["d"] or {}


def nome_pais(cod):
    cod = (cod or "").strip()
    if cod.upper() in HISTORICOS:
        return HISTORICOS[cod.upper()]
    if 2 <= len(cod) <= 3 and cod.isalpha() and cod.isupper():
        return paises_tmdb().get(cod) or cod
    return cod


def pais_do_filme(f):
    """Nome do país por extenso. A pasta manda, porque guarda países que não existem mais (Alemanha
    Oriental, URSS); se a pasta só tem um código que não é histórico, usa o país de origem do TMDB."""
    pasta = f.get("pais") or ""
    if pasta.upper() in HISTORICOS:
        return HISTORICOS[pasta.upper()]
    if len(pasta) <= 3 and pasta.isupper():
        origem = f.get("pais_origem") or f.get("paises_tmdb") or []
        if origem:
            return " / ".join(nome_pais(c) for c in origem[:2])
        return nome_pais(pasta)
    return pasta


# ------------------------------------------------------------------ corrigir correspondência e pôster
CORRECOES = DADOS / "correcoes.json"


def correcoes():
    return ler_json(CORRECOES, {})


def salvar_correcao(fid, **kw):
    with lock:
        c = correcoes()
        item = c.get(fid) or {}
        for k, v in kw.items():
            if v in (None, ""):
                item.pop(k, None)
            else:
                item[k] = v
        if item:
            c[fid] = item
        else:
            c.pop(fid, None)
        gravar_json(CORRECOES, c)


def filme_por_id(fid):
    return next((x for x in cache_biblioteca()["filmes"] if x["id"] == fid), None)


def buscar_correspondencia(texto, ano=""):
    texto = (texto or "").strip()
    if re.fullmatch(r"\d+", texto):
        d = tmdb_get(f"/movie/{texto}", {"language": "en-US"})
        achados = [d] if d else []
    elif re.fullmatch(r"tt\d+", texto):
        d = tmdb_get(f"/find/{texto}", {"external_source": "imdb_id", "language": "en-US"}) or {}
        achados = d.get("movie_results") or []
    else:
        p = {"query": texto, "language": "en-US"}
        if ano:
            p["year"] = ano
        achados = (tmdb_get("/search/movie", p) or {}).get("results") or []
        if not achados and ano:
            achados = (tmdb_get("/search/movie", {"query": texto, "language": "en-US"}) or {}).get("results") or []
    return [{"id": a["id"], "titulo": a.get("title"), "original": a.get("original_title"),
             "ano": (a.get("release_date") or "")[:4], "sinopse": (a.get("overview") or "")[:240],
             "poster": f"https://image.tmdb.org/t/p/w92{a['poster_path']}" if a.get("poster_path") else ""}
            for a in achados[:20]]


def aplicar_correspondencia(fid, tmdb_id):
    f = filme_por_id(fid)
    if not f:
        return {"ok": False, "erro": t("bib.filme_encontrado")}
    meta = tmdb_filme(str(tmdb_id), forcar=True)
    if not meta:
        return {"ok": False, "erro": t("bib.tmdb_tem_esse_filme")}
    baixar_poster(str(tmdb_id), meta.get("poster"))
    salvar_correcao(fid, tmdb=str(tmdb_id), poster="")
    atualizar_um(Path(f["video"]))
    return {"ok": True}


def posters_do_filme(fid):
    f = filme_por_id(fid)
    if not f or not f.get("tmdb"):
        return {"erro": t("bib.esse_filme_ainda_esta")}
    d = tmdb_get(f"/movie/{f['tmdb']}/images", {"include_image_language": "en,pt,null," + (ISO3_2.get(f.get("idioma_original") or "", "") or "en")}) or {}
    lista = sorted(d.get("posters") or [], key=lambda p: -(p.get("vote_count") or 0))
    return {"posters": [{"caminho": p["file_path"], "idioma": p.get("iso_639_1") or "",
                         "miniatura": f"https://image.tmdb.org/t/p/w185{p['file_path']}"} for p in lista[:60]]}


def escolher_poster(fid, caminho):
    f = filme_por_id(fid)
    if not f or not caminho:
        return {"ok": False, "erro": t("bib.filme_encontrado")}
    nome = f"{f['tmdb']}-" + re.sub(r"[^\w]", "", Path(caminho).stem)[:40]
    if not baixar_poster(f["tmdb"], caminho, nome=nome):
        return {"ok": False, "erro": t("bib.consegui_baixar_esse_poster")}
    salvar_correcao(fid, poster=nome)
    atualizar_um(Path(f["video"]))
    return {"ok": True}


def enviar_poster(fid, dados_b64):
    f = filme_por_id(fid)
    if not f:
        return {"ok": False, "erro": t("bib.filme_encontrado")}
    bruto = base64.b64decode(dados_b64.split(",", 1)[-1])
    if not (bruto[:3] == b"\xff\xd8\xff" or bruto[:8] == b"\x89PNG\r\n\x1a\n" or bruto[8:12] == b"WEBP"):
        return {"ok": False, "erro": t("bib.use_imagem_jpg_png")}
    if len(bruto) > 15 * 1024 * 1024:
        return {"ok": False, "erro": t("bib.imagem_grande_demais_maximo")}
    nome = f"meu-{fid}-{int(time.time())}"
    (POSTERS / f"{nome}.jpg").write_bytes(bruto)
    salvar_correcao(fid, poster=nome)
    atualizar_um(Path(f["video"]))
    return {"ok": True}


def marcar_queimada(fid, idioma):
    if not filme_por_id(fid):
        return {"ok": False, "erro": t("bib.filme_encontrado")}
    salvar_correcao(fid, queimada=norm_idioma(idioma or "") or (idioma or ""))
    return {"ok": True}


def ignorar_pendencia(fid, ignorar):
    if not filme_por_id(fid):
        return {"ok": False, "erro": t("bib.filme_encontrado")}
    salvar_correcao(fid, ignorada=True if ignorar else None)
    return {"ok": True}


def poster_padrao(fid):
    f = filme_por_id(fid)
    if not f:
        return {"ok": False}
    salvar_correcao(fid, poster="")
    atualizar_um(Path(f["video"]))
    return {"ok": True}


def desfazer_correspondencia(fid):
    f = filme_por_id(fid)
    if not f:
        return {"ok": False}
    salvar_correcao(fid, tmdb="", poster="")
    m = PASTA_RE.match(Path(f["pasta"]).name)
    tid = m.group("tmdb") if m and m.group("tmdb") else ""
    with lock:
        cache = cache_biblioteca()
        cache["filmes"] = [x for x in cache["filmes"] if x["id"] != fid] + [ler_filme(Path(f["video"]), Path(config()["biblioteca"]), tid)]
        gravar_json(CACHE_BIB, cache)
    return {"ok": True}


# ------------------------------------------------------------------ tarefas da biblioteca
TIPOS = {"ler_biblioteca", "verificar", "traduzir_filme", "transcrever_filme", "buscar_auto"}


def executar(j):
    tipo = j["tipo"]
    if tipo == "ler_biblioteca":
        return tarefa_ler(j)
    if tipo == "verificar":
        return tarefa_verificar(j)
    if tipo == "traduzir_filme":
        return tarefa_traduzir(j)
    if tipo == "transcrever_filme":
        return tarefa_transcrever(j)
    if tipo == "buscar_auto":
        return tarefa_buscar_auto(j)
    raise RuntimeError(t("bib.tarefa_desconhecida"))


def tarefa_ler(j):
    c = config()
    raiz = Path(c["biblioteca"])
    if not raiz.exists():
        raise RuntimeError(t("bib.encontrei_pasta_biblioteca_raiz", raiz=raiz))
    srv.atualiza(j, detalhe=t("bib.procurando_filmes"))
    videos = list(videos_da_biblioteca(raiz))
    filmes, avisos = [], 0
    for i, v in enumerate(videos, 1):
        if j["status"] == "cancelando":
            raise srv.Cancelado()
        srv.atualiza(j, etapa=0, pct=60 * i / max(1, len(videos)), detalhe=t("bib.lendo_i_v1_name", i=i, v1=len(videos), name=v.parent.name))
        try:
            filmes.append(ler_filme(v, raiz))
        except OSError as e:
            avisos += 1
            srv.anota(j, t("bib.consegui_ler_v", v=v, e=e))
        if i % 20 == 0:
            salvar_sondas()
    salvar_sondas()
    with lock:
        gravar_json(CACHE_BIB, {"filmes": filmes, "lido_em": time.time(), "raiz": str(raiz)})
    if not segredo("tmdb"):
        srv.anota(j, t("bib.sem_chave_tmdb_posteres"))
        j["resumo"] = t("bib.v1_filmes_lidos_coloque", v1=len(filmes))
        return
    srv.atualiza(j, etapa=1)
    pref = c.get("idioma_posters") or "original"
    faltam = [f for f in filmes if not f.get("titulo_original") or not f.get("poster") or not f.get("titulos")
              or falta_poster_preferido(f, pref)]
    try:
        paises_tmdb()
    except RuntimeError:
        pass
    erros = 0
    for i, f in enumerate(faltam, 1):
        if j["status"] == "cancelando":
            raise srv.Cancelado()
        srv.atualiza(j, pct=60 + 40 * i / max(1, len(faltam)), detalhe=t("bib.tmdb_i_v1_titulo", i=i, v1=len(faltam), titulo=f['titulo']))
        try:
            tid = f["tmdb"]
            if not tid:
                achados = tmdb_buscar(f["titulo"], f["ano"])
                if not achados:
                    srv.anota(j, t("bib.tmdb_achou_titulo_ano", titulo=f['titulo'], ano=f['ano']))
                    continue
                tid = str(achados[0]["id"])
                f["tmdb"] = tid
            meta = tmdb_filme(tid)
            if meta is not None and "titulos" not in meta:
                meta = tmdb_filme(tid, forcar=True)  # cache antigo, sem os títulos em cada idioma
            if meta:
                baixar_poster(tid, meta.get("poster"))
                poster_preferido(tid, meta, pref)
        except RuntimeError as e:
            erros += 1
            srv.anota(j, f"{f['titulo']}: {e}")
            if str(e) == t("bib.tmdb_recusou_chave_confira"):
                raise
        time.sleep(0.05)
    with lock:
        cache = cache_biblioteca()
        cache["filmes"] = [ler_filme(Path(f["video"]), raiz, f.get("tmdb")) if f.get("tmdb") else f for f in filmes]
        gravar_json(CACHE_BIB, cache)
    j["resumo"] = f"{len(filmes)} filmes lidos" + (f", {erros} com erro no TMDB" if erros else "")


def medir(original: Path, nova: Path):
    a, b = srv.inicios(original), srv.inicios(nova)
    if len(a) < 3 or len(a) != len(b):
        return None
    n = len(a)
    ma, mb = sum(a) / n, sum(b) / n
    var = sum((x - ma) ** 2 for x in a)
    k = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / var if var else 1.0
    if abs(k - 1) < 0.0005:
        k = 1.0
    d = sorted(y - k * x for x, y in zip(a, b))
    c = d[n // 2]
    fora = sum(1 for x in d if abs(x - c) > 0.3) / n
    return {"k": k, "c": c, "fora": fora}


def tarefa_verificar(j):
    p = j["params"]
    video, sub = Path(p["video"]), Path(p["legenda"])
    if not sub.is_file() or not video.is_file():
        raise RuntimeError(t("bib.encontrei_filme_ou_legenda"))
    ext = sub.suffix.lower()
    if ext not in (".srt", ".ass", ".ssa"):
        raise RuntimeError(t("bib.so_verificar_legendas_srt"))
    srv.exigir_audio(j, video)
    pasta = srv.TMP / (j["id"] + "-verif")
    pasta.mkdir(parents=True, exist_ok=True)
    entrada = pasta / f"entrada{ext}"
    entrada.write_bytes(ler_texto(sub, 10 ** 9).encode("utf-8"))
    lang = p.get("idioma") or idioma_de_arquivo(sub, video.stem)
    resultado = None
    try:
        for i, metodo in enumerate(("ffsubsync", "alass")):
            srv.atualiza(j, etapa=0, pct=0.0, detalhe=t("bib.comparando_audio_metodo", metodo=metodo), inicio_etapa=time.time())
            saida = pasta / f"{metodo}{ext}"
            try:
                srv.rodar_metodo(j, {}, metodo, video, entrada, saida)
            except srv.Cancelado:
                raise
            except Exception as e:
                srv.anota(j, t("bib.metodo_falhou", metodo=metodo, e=e))
                continue
            m = medir(entrada, saida)
            if not m:
                srv.anota(j, t("bib.metodo_consegui_comparar_horarios", metodo=metodo))
                continue
            resultado = (metodo, saida, m)
            break
        if not resultado:
            raise RuntimeError(t("bib.nenhum_metodo_conseguiu_comparar"))
        metodo, saida, m = resultado
        ok = m["k"] == 1.0 and abs(m["c"]) < 0.3 and m["fora"] < 0.08
        ajuste = srv.resumo_ajuste(entrada, saida) or f"deslocou {srv.fmt_seg(m['c'])}"
        if ok:
            marcar_sync(sub, {"status": "ok", "ajuste": "sincronizada", "metodo": metodo})
            j["resumo"] = "Sincronizada"
        else:
            # verificar e corrigir custam o mesmo: a legenda já fica corrigida (a anterior vira .bak)
            bak = guardar_bak(sub)
            shutil.copyfile(saida, sub)
            marcar_sync(sub, {"status": "ok", "ajuste": t("bib.corrigida_pelo_app_ajuste", ajuste=ajuste), "metodo": metodo})
            j["saidas"].append(str(sub))
            j["resumo"] = t("bib.estava_fora_sincronia_ajuste", ajuste=ajuste) + (t("bib.anterior_virou_name", name=bak.name) if bak else "")
    finally:
        shutil.rmtree(pasta, ignore_errors=True)
    atualizar_um(video)


def usar_corrigida(legenda):
    e = estado_sync().get(chave_sub(legenda)) or {}
    src = Path(e.get("corrigida") or "")
    alvo = Path(legenda)
    if not src.is_file():
        return {"ok": False, "erro": t("bib.versao_corrigida_existe_mais")}
    bak = guardar_bak(alvo)
    shutil.copy2(src, alvo)
    marcar_sync(alvo, {"status": "ok", "ajuste": "corrigida pelo app", "metodo": e.get("metodo")})
    return {"ok": True, "bak": str(bak) if bak else ""}


def extrair_embutida(j, video: Path, indice, destino: Path):
    code = srv.rodar(j, [srv.FFMPEG, "-v", "error", "-y", "-i", video,
                         "-map", f"0:{indice}", destino])
    if code != 0 or not destino.exists():
        raise RuntimeError(t("bib.consegui_extrair_legenda_embutida"))
    return destino


def tarefa_traduzir(j):
    p = j["params"]
    video = Path(p["video"])
    origem_lang = p["idioma_origem"]
    alvo_lang = p["idioma_alvo"]
    leg = p["legenda"]
    pasta = srv.TMP / (j["id"] + "-trad")
    pasta.mkdir(parents=True, exist_ok=True)
    try:
        if "#" in leg and not Path(leg).exists():
            v, idx = leg.rsplit("#", 1)
            srv.atualiza(j, detalhe=t("bib.extraindo_legenda_embutida"))
            sub = extrair_embutida(j, Path(v), idx, pasta / f"{video.stem}.{origem_lang}.srt")
        else:
            sub = Path(leg)
            if sub.suffix.lower() != ".srt":
                raise RuntimeError(t("bib.traducao_precisa_legenda_srt"))
            copia = pasta / f"{video.stem}.{origem_lang}.srt"
            shutil.copy2(sub, copia)
            sub = copia
        destino_deepl = DEEPL_ALVO.get(alvo_lang) or (ISO3_2.get(alvo_lang) or alvo_lang).upper()
        origem = (ISO3_2.get(origem_lang) or "").upper()
        trad = srv.etapa_deepl(j, sub, origem, destino_deepl, "prefer_more", 80, False, motor=p.get("motor", ""))
        final = video.with_name(f"{video.stem}.{alvo_lang}.srt")
        bak = guardar_bak(final)
        shutil.move(str(trad), final)
        j["saidas"] = [str(final)]
        j["resumo"] = t("bib.traduzida_v1", v1=nome_idioma(alvo_lang)) + (t("bib.anterior_virou_bak") if bak else "")
    finally:
        shutil.rmtree(pasta, ignore_errors=True)
    atualizar_um(video)


def tarefa_transcrever(j):
    p = j["params"]
    video = Path(p["video"])
    lang = p.get("idioma") or ""
    destino = srv.nome_livre(video.with_name(f"{video.stem}.{lang or 'und'}.srt"))
    srv.etapa_whisper(j, video, ISO3_2.get(lang, ""), (0, 100), destino=destino)
    if lang == "" or lang == "und":
        detectado = idioma_de_arquivo(destino)
        if detectado != "und":
            novo = srv.nome_livre(video.with_name(f"{video.stem}.{detectado}.srt"))
            os.replace(destino, novo)
            destino = novo
    marcar_sync(destino, {"status": "ok", "ajuste": t("bib.feita_pelo_whisper_partir")})
    j["saidas"] = [str(destino)]
    j["resumo"] = t("bib.legenda_criada_name", name=destino.name)
    atualizar_um(video)


def tarefa_buscar_auto(j):
    ids = j["params"]["ids"]
    bib = {f["id"]: f for f in biblioteca_publica()["filmes"]}
    aceitos = config()["idiomas_aceitos"]
    baixadas, sem = 0, 0
    for i, fid in enumerate(ids, 1):
        if j["status"] == "cancelando":
            raise srv.Cancelado()
        f = bib.get(fid)
        if not f:
            continue
        srv.atualiza(j, pct=100 * (i - 1) / len(ids), detalhe=t("bib.i_v1_titulo", i=i, v1=len(ids), titulo=f['titulo']))
        idiomas = list(aceitos)
        if f.get("idioma_original") and f["idioma_original"] not in idiomas and "sem_legenda" in (f["status"], f.get("pendencia")):
            idiomas.append(f["idioma_original"])
        try:
            res = os_buscar(f, idiomas)
        except RuntimeError as e:
            srv.anota(j, f"{f['titulo']}: {e}")
            continue
        res = [r for r in res if r["idioma"] in idiomas and not r["ia"]]
        if not res:
            sem += 1
            srv.anota(j, t("bib.titulo_nada_encontrado", titulo=f['titulo']))
            continue
        r = res[0]
        try:
            info = os_baixar(r["file_id"], Path(f["video"]), r["idioma"])
        except RuntimeError as e:
            srv.anota(j, f"{f['titulo']}: {e}")
            if "limite" in str(e).lower():
                break
            continue
        baixadas += 1
        srv.anota(j, f"{f['titulo']}: {Path(info['alvo']).name}" + (t("bib.anterior_virou_bak") if info["bak"] else ""))
        criar_verificacao(f["video"], info["alvo"], r["idioma"])
        atualizar_um(Path(f["video"]))
        if info.get("restantes") == 0:
            srv.anota(j, t("bib.acabaram_downloads_hoje_opensubtitles"))
            break
        time.sleep(1)
    j["resumo"] = f"{baixadas} legendas baixadas, {sem} sem resultado"


def criar_verificacao(video, legenda, idioma=""):
    return srv.novo_job("verificar", t("bib.verificar_name", name=Path(legenda).name), [t("bib.verificar")],
                        {"video": video, "legenda": legenda, "idioma": idioma}, "sincronia")["id"]


def acao(d):
    """Ações por filme vindas da Biblioteca."""
    tipo = d.get("acao")
    bib = {f["id"]: f for f in biblioteca_publica()["filmes"]}
    ids = d.get("ids") or ([d["id"]] if d.get("id") else [])
    aceitos = config()["idiomas_aceitos"]
    criadas, erros = [], []
    if tipo == "buscar_auto":
        if not segredo("os_chave"):
            return {"erro": t("bib.coloque_chave_opensubtitles_configuracoes")}
        return {"ids": [srv.novo_job("buscar_auto", t("bib.buscar_legendas_v1_filmes", v1=len(ids)), [t("bib.buscar")],
                                     {"ids": ids}, "biblioteca")["id"]]}
    for fid in ids:
        f = bib.get(fid)
        if not f:
            continue
        try:
            if tipo == "verificar":
                alvo = d.get("legenda")
                subs = [s for s in f["legendas"] if s["tipo"] == "arquivo" and
                        (s["caminho"] == alvo if alvo else (s["idioma"] in aceitos and s["sync"] is None))]
                for s in subs:
                    criadas.append(criar_verificacao(f["video"], s["caminho"], s["idioma"]))
                if not subs:
                    erros.append(t("bib.titulo_nenhuma_legenda_verificar", titulo=f['titulo']))
            elif tipo == "traduzir":
                orig = f.get("idioma_original")
                fonte = next((s for s in f["legendas"] if s["caminho"] == d.get("legenda")), None) or next(
                    (s for s in f["legendas"] if s["idioma"] == orig and s["tipo"] == "arquivo" and s["formato"] == "srt"), None) or next(
                    (s for s in f["legendas"] if s["idioma"] == orig and s["formato"] in ("subrip", "ass", "mov_text")), None)
                if not fonte:
                    erros.append(t("bib.titulo_ha_legenda_texto", titulo=f['titulo']))
                    continue
                alvo = d.get("idioma_alvo") or next((a for a in aceitos if a in DEEPL_ALVO), "por")
                criadas.append(srv.novo_job("traduzir_filme", t("bib.traduzir_titulo", titulo=f['titulo']), [t("bib.traduzir")],
                                            {"video": f["video"], "legenda": fonte["caminho"],
                                             "idioma_origem": fonte["idioma"], "idioma_alvo": alvo}, "legendas")["id"])
            elif tipo == "transcrever":
                criadas.append(srv.novo_job("transcrever_filme", t("bib.transcrever_titulo", titulo=f['titulo']), [t("bib.transcrever")],
                                            {"video": f["video"], "idioma": d.get("idioma") or f.get("idioma_original") or ""},
                                            "legendas")["id"])
            else:
                return {"erro": t("bib.acao_desconhecida")}
        except Exception as e:
            erros.append(f"{f['titulo']}: {e}")
    return {"ids": criadas, "erros": erros}


# ------------------------------------------------------------------ Entrada (vigia da pasta Downloads)
def destino_entrada(arq: Path, raiz: Path):
    ext = arq.suffix.lower()
    if ext in EXT_VIDEO:
        return raiz / "Vídeos"
    if ext in EXT_SUB:
        return raiz / "Legendas"
    if ext == ".torrent":
        return raiz / "Torrents"
    if ext == ".zip":
        try:
            with zipfile.ZipFile(arq) as z:
                nomes = [n.lower() for n in z.namelist() if not n.endswith("/")]
            if nomes and all(Path(n).suffix in EXT_SUB or Path(n).suffix in (".txt", ".nfo", ".url") for n in nomes) \
                    and any(Path(n).suffix in EXT_SUB for n in nomes):
                return raiz / "Legendas"
        except (zipfile.BadZipFile, OSError):
            return None
    return None


def candidatos(origem: Path, raiz: Path, desde=0.0):
    if not origem.is_dir():
        return []
    out = []
    for a in origem.iterdir():
        if not a.is_file() or a.suffix.lower() in EXT_TEMP or a.name.startswith("~$"):
            continue
        try:
            st = a.stat()
        except OSError:
            continue
        if desde and max(st.st_mtime, st.st_ctime) < desde:
            continue
        d = destino_entrada(a, raiz)
        if d:
            out.append((a, d, st.st_size))
    return out


def registrar_movimento(de, para):
    with lock:
        lista = ler_json(ENTRADA_LOG, [])
        lista.append({"de": str(de), "para": str(para), "quando": time.time()})
        gravar_json(ENTRADA_LOG, lista[-300:])


def mover(arq: Path, pasta: Path):
    pasta.mkdir(parents=True, exist_ok=True)
    alvo = srv.nome_livre(pasta / arq.name)
    shutil.move(str(arq), alvo)
    registrar_movimento(arq, alvo)
    return alvo


# ------------------------------------------------------------------ Kinoglaz Vigia (Windows)
# A vigia à parte: vigia.ps1, um script leve que o Agendador de Tarefas abre quando a pessoa entra no Windows.
# O Kinoglaz em si não abre mais com o sistema (o .exe sem assinatura rodando escondido no início do Windows fazia
# o antivírus do Surfshark pô-lo em quarentena). Com o Kinoglaz aberto e a vigia à parte parada, o próprio app vigia.
VIGIA_TAREFA = "Kinoglaz Vigia"
VIGIA_PULSO = DADOS / "vigia.json"


def vigia_externa_viva():
    if os.name != "nt":
        return False
    try:
        return time.time() - float(ler_json(VIGIA_PULSO, {}).get("quando") or 0) < 90
    except (TypeError, ValueError, AttributeError):
        return False


def atalho_vigia() -> Path:
    return atalho_inicio().with_name("Kinoglaz Vigia.lnk")


def comando_vigia():
    """(programa, argumentos). O script fica em %LOCALAPPDATA%\Kinoglaz\vigia, fora da pasta do programa, para a
    atualização não mexer num arquivo em uso. conhost --headless: o PowerShell roda sem piscar janela."""
    script = DADOS.parent / "vigia" / "vigia.ps1"
    origem = CENTRAL / "vigia.ps1"
    if origem.exists() and (not script.exists() or script.read_bytes() != origem.read_bytes()):
        script.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(origem, script)
    conhost = Path(os.environ.get("SystemRoot") or r"C:\Windows") / "System32" / "conhost.exe"
    args = (f'--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden '
            f'-File "{script}" -Dados "{DADOS}" -Programa "{EXE_JANELA}"')
    return str(conhost), args


def ajustar_vigia_externa():
    """Windows com o app instalado: vigia ligada e "sempre ativa" (o padrão) = tarefa registrada e rodando;
    senão a tarefa sai (o script também se encerra sozinho ao ler a configuração). Só regrava se mudou."""
    if os.name != "nt" or not INSTALADO:
        return
    c = config()
    ligar = bool(c.get("vigia_ativo")) and c.get("vigia_sempre", True) is not False
    if ligar and pelo_instalador():
        return  # na sessão aberta pelo instalador, registrar coisas no início do Windows assusta antivírus
    ps_tirar = (f"Unregister-ScheduledTask -TaskName '{VIGIA_TAREFA}' -Confirm:$false -ErrorAction SilentlyContinue;"
                "'ok'")
    if not ligar:
        subprocess.run(["powershell", "-NoProfile", "-Command", ps_tirar], capture_output=True, creationflags=NO_WINDOW, timeout=60)
        atalho_vigia().unlink(missing_ok=True)
        return
    exe, args = comando_vigia()
    ps = ("$n=$env:TAREFA; $t=Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue;"
          "if ($t -and $t.Actions[0].Execute -eq $env:EXE -and $t.Actions[0].Arguments -eq $env:ARGS) { $r='tarefa' } else { try {"
          "$u=\"$env:USERDOMAIN\\$env:USERNAME\";"
          "$a=New-ScheduledTaskAction -Execute $env:EXE -Argument $env:ARGS;"
          "$g=New-ScheduledTaskTrigger -AtLogOn -User $u;"
          "$s=New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew;"
          "$p=New-ScheduledTaskPrincipal -UserId $u -LogonType Interactive -RunLevel Limited;"
          "Register-ScheduledTask -TaskName $n -Action $a -Trigger $g -Settings $s -Principal $p -Description 'Leva os downloads novos para a pasta Entrada do Kinoglaz.' -Force -ErrorAction Stop | Out-Null;"
          "$r='tarefa' } catch { $r='falhou: ' + $_.Exception.Message } };"
          "if ($r -eq 'tarefa' -and $env:VIVA -ne '1') { Start-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue };"
          "$r")
    env = dict(os.environ, TAREFA=VIGIA_TAREFA, EXE=exe, ARGS=args, VIVA="1" if vigia_externa_viva() else "0")
    r = subprocess.run(["powershell", "-NoProfile", "-Command", ps], env=env, capture_output=True, text=True,
                       creationflags=NO_WINDOW, timeout=60)
    saida = (r.stdout or "").strip()
    if saida.endswith("tarefa"):
        atalho_vigia().unlink(missing_ok=True)
        return
    # Sem permissão para o Agendador: um atalho na pasta Inicializar faz o mesmo papel
    srv.log(f"Kinoglaz Vigia: agendador recusou ({saida or r.stderr.strip()[:300]}); usando a pasta Inicializar")
    lnk = atalho_vigia()
    if not lnk.exists():
        ps = ("$s=New-Object -ComObject WScript.Shell;$l=$s.CreateShortcut($env:LNK);$l.TargetPath=$env:EXE;"
              "$l.Arguments=$env:ARGS;$l.WindowStyle=7;$l.Save()")
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], env=dict(env, LNK=str(lnk)), capture_output=True,
                       creationflags=NO_WINDOW, timeout=30)
    if not vigia_externa_viva():
        # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP: continua rodando depois que o Kinoglaz fecha
        subprocess.Popen(f'"{exe}" {args}', creationflags=NO_WINDOW | 0x00000008 | 0x00000200, close_fds=True)


def vigia_entrada():
    tamanhos = {}
    while True:
        time.sleep(5)
        try:
            c = config()
            if not c.get("vigia_ativo") or vigia_externa_viva():
                tamanhos.clear()  # desligada, ou a vigia à parte já está cuidando
                continue
            raiz, origem = Path(c["entrada"]), Path(c["vigiar"])
            if not raiz.drive or not Path(raiz.anchor).exists():
                continue
            vistos = set()
            for arq, pasta, tam in candidatos(origem, raiz, c.get("vigia_desde", 0)):
                vistos.add(arq)
                if tamanhos.get(arq) != tam:  # ainda crescendo: espera a próxima volta
                    tamanhos[arq] = tam
                    continue
                try:
                    alvo = mover(arq, pasta)
                    srv.log(f"Entrada: {arq.name} → {alvo}")
                except OSError:
                    continue  # em uso pelo navegador: tenta de novo depois
                tamanhos.pop(arq, None)
            for k in list(tamanhos):
                if k not in vistos:
                    tamanhos.pop(k, None)
        except Exception as e:
            srv.log(f"vigia da Entrada: {e}")
            time.sleep(30)


def entrada_publica():
    c = config()
    raiz = Path(c["entrada"])
    pastas = {}
    for nome in ("Vídeos", "Legendas", "Torrents"):
        p = raiz / nome
        pastas[nome] = sorted([x.name for x in p.iterdir() if x.is_file()]) if p.is_dir() else []
    pendentes = []
    for a, d, t in candidatos(Path(c["vigiar"]), raiz):
        try:
            q = a.stat().st_mtime
        except OSError:
            q = 0
        pendentes.append({"nome": a.name, "destino": d.name, "tamanho": t, "quando": q})
    pendentes.sort(key=lambda x: -x["quando"])
    movs = list(reversed(ler_json(ENTRADA_LOG, [])[-60:]))
    for m in movs:
        m["existe"] = Path(m["para"]).exists()
    return {"ativo": c["vigia_ativo"], "entrada": str(raiz), "vigiar": c["vigiar"], "pastas": pastas,
            "windows": os.name == "nt" and INSTALADO, "sempre": c.get("vigia_sempre", True) is not False,
            "externa": vigia_externa_viva(),
            "pendentes_antigos": pendentes, "movimentos": movs}


def arrumar_agora(nomes=None):
    c = config()
    raiz = Path(c["entrada"])
    feitos, falhas = 0, 0
    for arq, pasta, _ in candidatos(Path(c["vigiar"]), raiz):
        if nomes is not None and arq.name not in nomes:
            continue
        try:
            mover(arq, pasta)
            feitos += 1
        except OSError:
            falhas += 1
    return {"movidos": feitos, "falhas": falhas}


def desfazer(para):
    lista = ler_json(ENTRADA_LOG, [])
    m = next((x for x in reversed(lista) if x["para"] == para), None)
    if not m or not Path(para).exists():
        return {"ok": False, "erro": t("bib.esse_arquivo_esta_mais")}
    volta = srv.nome_livre(Path(m["de"]))
    shutil.move(para, volta)
    with lock:
        lista = [x for x in lista if x is not m and x["para"] != para]
        gravar_json(ENTRADA_LOG, lista)
    return {"ok": True, "volta": str(volta)}


def init(modulo):
    global srv
    srv = modulo
    if "biblioteca" not in srv.filas:
        from queue import Queue
        srv.filas["biblioteca"] = Queue()
    c = config()
    try:
        Path(c["entrada"]).mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    threading.Thread(target=vigia_entrada, daemon=True).start()


# ------------------------------------------------------------------ idioma falado (para o Whisper)
WHISPER_NOME = {"rus": "Russian", "spa": "Spanish", "eng": "English", "fra": "French", "deu": "German", "ita": "Italian",
                "jpn": "Japanese", "kor": "Korean", "zho": "Chinese", "pol": "Polish", "swe": "Swedish", "dan": "Danish",
                "nor": "Norwegian", "fin": "Finnish", "nld": "Dutch", "ces": "Czech", "hun": "Hungarian", "ron": "Romanian",
                "ell": "Greek", "tur": "Turkish", "fas": "Persian", "ara": "Arabic", "heb": "Hebrew", "hin": "Hindi",
                "por": "Portuguese", "ukr": "Ukrainian", "slk": "Slovak", "srp": "Serbian", "hrv": "Croatian", "bos": "Bosnian",
                "bul": "Bulgarian", "kat": "Georgian", "hye": "Armenian", "uzb": "Uzbek", "kaz": "Kazakh", "wol": "Wolof",
                "cat": "Catalan", "isl": "Icelandic", "est": "Estonian", "lav": "Latvian", "lit": "Lithuanian", "tha": "Thai",
                "vie": "Vietnamese", "ind": "Indonesian", "tgl": "Tagalog", "urd": "Urdu", "ben": "Bengali", "tam": "Tamil"}


def idioma_falado(caminho):
    """Adivinha o idioma falado no vídeo: Biblioteca (TMDB) → faixa de áudio → nome do arquivo no TMDB."""
    v = Path(str(caminho).strip().strip('"'))
    if not v.is_file():
        return {"idioma": "", "como": ""}
    f = next((x for x in cache_biblioteca()["filmes"] if x["video"].lower() == str(v).lower()), None)
    if f and f.get("idioma_original") and not f.get("idioma_estimado"):
        return {"idioma": WHISPER_NOME.get(f["idioma_original"], ""), "como": t("bib.pelo_tmdb")}
    try:
        out = subprocess.run([str(srv.FFPROBE), "-v", "error", "-select_streams", "a", "-show_entries", "stream_tags=language",
                              "-of", "json", str(v)], capture_output=True, timeout=30, creationflags=NO_WINDOW).stdout
        langs = [norm_idioma((s.get("tags") or {}).get("language") or "") for s in json.loads(out or b"{}").get("streams") or []]
        langs = [x for x in langs if x and x != "und"]
        if len(set(langs)) == 1 and langs[0] in WHISPER_NOME:
            return {"idioma": WHISPER_NOME[langs[0]], "como": t("bib.pela_faixa_audio")}
    except Exception:
        pass
    if segredo("tmdb"):
        try:
            import organizador
            lido = organizador.ler_nome(v.parent.name if PASTA_RE.match(v.parent.name) else v.stem)
            r = organizador.tmdb_busca(lido["titulo"], lido["ano"]) if lido["titulo"] else []
            if r:
                lang = norm_idioma(r[0].get("original_language") or "")
                if lang in WHISPER_NOME:
                    return {"idioma": WHISPER_NOME[lang], "como": t("bib.pelo_tmdb_v1", v1=r[0].get('title'))}
        except Exception:
            pass
    return {"idioma": "", "como": ""}
