"""Organizador: o substituto do FileBot dentro da Central de Cinema.

Identifica os filmes que chegam (nome do arquivo/pasta + TMDB + impressão digital do OpenSubtitles),
monta o nome no padrão da biblioteca  <estrutura>/<Título (Ano) {tmdb-ID}>/<Título (Ano)>.ext
e só move depois que o Pedro confere. Também reorganiza a biblioteca inteira quando a estrutura muda.
Toda operação fica num histórico e pode ser desfeita.
"""
import difflib
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
from collections import Counter
from pathlib import Path

import biblioteca as b
from textos import t

IDENT = b.DADOS / "identificacoes.json"
HIST = b.DADOS / "organizador.json"
PARES = b.DADOS / "organizar_pares.json"  # legenda -> vídeo, escolhido à mão
EXT_LEG = (".srt", ".ass", ".ssa")
TIPOS = {"identificar", "organizar", "desfazer_organizar"}

TAGS = re.compile(r"\b(2160p|1080p|720p|576p|480p|4k|uhd|bluray|blu-ray|bdrip|brrip|webrip|web-dl|webdl|web|hdtv|dvdrip|dvdscr|"
                  r"dvd|vhsrip|tvrip|hdrip|remux|x264|x265|h264|h265|hevc|avc|xvid|divx|aac|ac3|dts|flac|10bit|8bit|"
                  r"repack|proper|remastered|extended|unrated|criterion|multi|dual|subs?|yts|rarbg|galaxyrg|tgx)\b", re.I)
SERIE = re.compile(r"\bS\d{1,2}E\d{1,3}\b|\bS\d{1,2}\b.*\bcomplete\b|\bseason\s*\d|\btemporada\b", re.I)
ANO = re.compile(r"(?<!\d)(19[0-9]{2}|20[0-4][0-9])(?!\d)")
PROIBIDOS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
TOKENS = {"pais": "País (como já está na sua biblioteca)", "decada": "Década (1960s)", "ano": "Ano",
          "diretor": "Diretor", "genero": "Gênero", "idioma": "Idioma original", "letra": "Primeira letra do título"}


# ------------------------------------------------------------------ nomes
def sem_acento(t):
    return "".join(c for c in unicodedata.normalize("NFKD", t or "") if not unicodedata.combining(c))


def norm(t):
    t = sem_acento(t).lower().replace("&", " and ")
    return re.sub(r"[^\w]+", " ", t).strip()


def limpar_nome(t):
    t = PROIBIDOS.sub(" ", t or "")
    return re.sub(r"\s+", " ", t).strip().rstrip(". ")


LAT_CIR = [("shch", "щ"), ("sch", "щ"), ("yo", "ё"), ("zh", "ж"), ("kh", "х"), ("ts", "ц"), ("ch", "ч"), ("sh", "ш"),
           ("yu", "ю"), ("ya", "я"), ("ye", "е")]
LETRA_CIR = dict(zip("abvgdezijklmnoprstufhcywxq", "абвгдезийклмнопрстуфхкывкск"))


def cirilico(texto):
    """Transliteração simples latino -> cirílico, para achar no TMDB filmes soviéticos com nome latinizado
    ("Formula radugi" -> "формула радуги"). Não é perfeita; só é usada quando a busca normal não tem certeza."""
    out, s, i = [], (texto or "").lower(), 0
    while i < len(s):
        par = next(((a, c) for a, c in LAT_CIR if s.startswith(a, i)), None)
        if par:
            out.append(par[1])
            i += len(par[0])
            continue
        ch = s[i]
        if ch == "y" and i and s[i - 1] in "aeiou":
            out.append("й")
        elif ch == "x":
            out.append("кс")
        else:
            out.append(LETRA_CIR.get(ch, ch))
        i += 1
    return "".join(out)


def latino(texto):
    return bool(re.search(r"[a-z]", texto or "", re.I)) and all(ord(c) < 128 for c in texto)


def ler_nome(nome):
    """'Atlantics (2019) [WEBRip] [1080p]' -> ('Atlantics', '2019'). Também acha {tmdb-123}."""
    m = re.search(r"\{tmdb-(\d+)\}", nome)
    tmdb = m.group(1) if m else ""
    t = re.sub(r"\{[^}]*\}", " ", nome)
    t = re.sub(r"[._]", " ", t)
    anos = [x for x in ANO.finditer(t) if x.start() > 0]
    ano = ""
    if anos:
        a = anos[-1] if len(anos) > 1 and not TAGS.search(t[anos[0].end():anos[-1].start()] or "") else anos[0]
        ano, corte = a.group(1), a.start()
    else:
        tg = TAGS.search(t)
        corte = tg.start() if tg else len(t)
    titulo = t[:corte]
    titulo = re.sub(r"[\[\(][^\]\)]*$", " ", titulo)          # colchete aberto antes do ano
    titulo = re.sub(r"[\[\(\]\)]", " ", titulo)
    titulo = re.sub(r"\s+-\s*$", "", titulo)
    titulo = re.sub(r"\s+", " ", titulo).strip(" -")
    return {"titulo": titulo, "ano": ano, "tmdb": tmdb, "serie": bool(SERIE.search(t))}


# ------------------------------------------------------------------ países (mesmo nome que a biblioteca já usa)
CORRIGE_PAIS = {"United States of America": "United States", "Netherlands": "The Netherlands",
                "Soviet Union": "USSR", "Congo": "RD Congo", "Cote D'Ivoire": "Ivory Coast", "Czechia": "Czech Republic",
                "Korea": "South Korea", "Russian Federation": "Russia"}


def mapa_paises():
    cont = {}
    for f in b.cache_biblioteca()["filmes"]:
        pasta, orig = f.get("pais") or "", f.get("pais_origem") or []
        if len(pasta) > 3 and orig:
            cont.setdefault(orig[0], Counter())[pasta] += 1
    return {k: c.most_common(1)[0][0] for k, c in cont.items()}


def pais_pasta(codigos, mapa=None):
    if not codigos:
        return "Unknown"
    cod = codigos[0]
    mapa = mapa if mapa is not None else mapa_paises()
    if cod in mapa:
        return mapa[cod]
    nome = b.nome_pais(cod)
    return CORRIGE_PAIS.get(nome, nome)


# ------------------------------------------------------------------ montar o destino
def titulo_para_nome(meta, reserva=""):
    tit = meta.get("titulos") or {}
    orig = meta.get("titulo_original") or ""
    for t in (tit.get("en"), orig if b.latino(orig) else "", reserva if b.latino(reserva or "") else "", orig, reserva):
        if t:
            return limpar_nome(t)
    return "Sem titulo"


def valores(meta, pais_nome):
    ano = meta.get("ano") or ""
    titulo = titulo_para_nome(meta)
    return {"pais": pais_nome, "ano": ano, "decada": (ano[:3] + "0s") if ano else "Sem ano",
            "diretor": (meta.get("diretores") or ["Sem diretor"])[0], "genero": (meta.get("generos") or ["Sem gênero"])[0],
            "idioma": b.NOMES.get(meta.get("idioma_original") or "", "") or "Outro", "letra": (sem_acento(titulo)[:1] or "#").upper()}


def montar(estrutura, vals):
    partes = []
    for parte in re.split(r"[\\/]+", estrutura or ""):
        txt = re.sub(r"\{(\w+)\}", lambda m: str(vals.get(m.group(1), m.group(0))), parte)
        txt = limpar_nome(txt)
        if txt:
            partes.append(txt)
    return partes


def pasta_filme(meta, tmdb):
    titulo = titulo_para_nome(meta)
    ano = meta.get("ano") or ""
    base = f"{titulo} ({ano})" if ano else titulo
    return base, f"{base} {{tmdb-{tmdb}}}"


def destino_para(meta, tmdb, ext, estrutura=None, mapa=None, pais_nome=None):
    c = b.config()
    estrutura = c.get("estrutura", "{pais}") if estrutura is None else estrutura
    pais_nome = pais_nome or pais_pasta(meta.get("pais_origem") or meta.get("paises") or [], mapa)
    base, pasta = pasta_filme(meta, tmdb)
    raiz = Path(c["biblioteca"])
    return raiz.joinpath(*montar(estrutura, valores(meta, pais_nome)), pasta, base + ext)


# ------------------------------------------------------------------ procurar os filmes que chegaram
def origens():
    """Pastas de onde vêm os filmes. Por padrão, só a Entrada; outras pastas ficam em Avançado. Tudo é movido
    (o "Criar link" para torrents que semeiam saiu na 2.2.0)."""
    c = b.config()
    out = c.get("organizar_origens")
    if out is None:
        return [{"pasta": str(Path(c["entrada"]) / "Vídeos"), "modo": "mover", "ativo": True}]
    if not c.get("origens_v220"):  # o "Criar link" (para torrents que semeiam) saiu na 2.2.0: a pasta fica, desligada e movendo
        for o in out:
            if o.get("modo") == "link":
                o["ativo"], o["modo"] = False, "mover"
        c["organizar_origens"], c["origens_v138"], c["origens_v220"] = out, True, True
        b.salvar_config(c)
    for o in out:
        o.setdefault("ativo", True)
    return out


def origens_ativas():
    return [o for o in origens() if o.get("ativo", True) and str(o.get("pasta") or "").strip()]


def videos_em(pasta: Path, prof=3):
    if not pasta.is_dir():
        return
    raiz_n = len(pasta.parts)
    for dirpath, dirnames, arqs in os.walk(pasta):
        if len(Path(dirpath).parts) - raiz_n >= prof:
            dirnames[:] = []
        dirnames[:] = [d for d in dirnames if d.lower() not in ("sample", "samples", "extras", "featurettes")]
        for a in arqs:
            p = Path(dirpath) / a
            if p.suffix.lower() not in b.EXT_VIDEO or "sample" in a.lower():
                continue
            try:
                if p.stat().st_size < 80 * 1024 * 1024:
                    continue
            except OSError:
                continue
            yield p


def legendas_junto(video: Path, origem: Path):
    """Legendas na mesma pasta do vídeo (ou numa subpasta Subs), quando o vídeo está numa pasta própria."""
    pasta = video.parent
    if pasta == origem:
        stem = video.stem.lower()
        return [s for s in pasta.iterdir() if s.suffix.lower() == ".srt" and s.stem.lower().startswith(stem)]
    out = []
    for dirpath, _, arqs in os.walk(pasta):
        out += [Path(dirpath) / a for a in arqs if a.lower().endswith(".srt")]
    return out


def escolher_legendas(subs, video_stem, aceitos, orig):
    """Uma legenda por idioma (aceitos + idioma original); prefere a que não é para surdos e a maior."""
    por = {}
    for s in subs:
        lang = b.idioma_de_arquivo(s, video_stem)
        if lang not in aceitos and lang != orig:
            continue
        sdh = bool(re.search(r"sdh|hearing|\bcc\b|forced", s.name, re.I))
        chave = (not sdh, s.stat().st_size)
        if lang not in por or chave > por[lang][0]:
            por[lang] = (chave, s)
    return {lang: s for lang, (_, s) in por.items()}


def tmdb_busca(titulo, ano):
    p = {"query": titulo, "language": "en-US"}
    if ano:
        p["year"] = ano
    r = (b.tmdb_get("/search/movie", p) or {}).get("results") or []
    if not r and ano:
        r = (b.tmdb_get("/search/movie", {"query": titulo, "language": "en-US"}) or {}).get("results") or []
    return r


def nota(alvo, ano, r):
    sim = max(difflib.SequenceMatcher(None, norm(alvo), norm(r.get(k) or "")).ratio() for k in ("title", "original_title"))
    ra = (r.get("release_date") or "")[:4]
    if ano and ra:
        sim -= 0.15 * min(3, abs(int(ano) - int(ra)))
    return sim


def identificar_um(video: Path, origem: Path, usa_os=True):
    rel = video.relative_to(origem)
    nomes = [video.stem] + ([rel.parts[0]] if len(rel.parts) > 1 else [])
    lidos = [ler_nome(n) for n in nomes]
    melhor = max(lidos, key=lambda x: (bool(x["tmdb"]), bool(x["ano"]), len(x["titulo"]) > 1))
    out = {"video": str(video), "origem": str(origem), "nome": rel.parts[0] if len(rel.parts) > 1 else video.name,
           "lido": melhor, "tamanho": video.stat().st_size, "status": "conferir", "como": "", "tmdb": ""}
    if any(x["serie"] for x in lidos):
        out.update(status="serie", como=t("orgp.parece_episodio_serie"))
        return out
    tid, como = next((x["tmdb"] for x in lidos if x["tmdb"]), ""), ""
    if tid:
        como, status = t("orgp.codigo_tmdb_nome"), "certo"
    if not tid and usa_os and b.segredo("os_chave"):
        try:
            d = b.os_req("GET", "/subtitles", {"moviehash": b.hash_os(video)})
            for item in d.get("data") or []:
                a = item.get("attributes") or {}
                fd = a.get("feature_details") or {}
                if a.get("moviehash_match") and fd.get("tmdb_id") and (fd.get("feature_type") or "Movie") == "Movie":
                    tid, como, status = str(fd["tmdb_id"]), t("orgp.impressao_digital_arquivo_opensubtitles"), "certo"
                    break
        except Exception:
            pass
    if not tid:
        cands = []
        for x in lidos:
            if len(x["titulo"]) >= 2:
                cands += [(nota(x["titulo"], x["ano"], r), r) for r in tmdb_busca(x["titulo"], x["ano"])[:8]]
        cands.sort(key=lambda c: -c[0])
        cir = set()
        if not cands or cands[0][0] < 0.9:  # nome soviético latinizado? tenta em cirílico
            for x in lidos:
                if len(x["titulo"]) >= 3 and latino(x["titulo"]):
                    cy = cirilico(x["titulo"])
                    for r in tmdb_busca(cy, x["ano"])[:8]:
                        cands.append((nota(cy, x["ano"], r), r))
                        cir.add(r["id"])
            cands.sort(key=lambda c: -c[0])
        if cands:
            n0, r0 = cands[0]
            outro = next((n for n, r in cands[1:] if r["id"] != r0["id"]), 0)
            tid = str(r0["id"])
            if n0 >= 0.9 and outro < n0 - 0.05:
                status, como = "provavel", t("orgp.cirilico_bate" if r0["id"] in cir else "orgp.nome_ano_batem_tmdb")
            else:
                status, como = "conferir", t("orgp.busca_pelo_nome_teve")
        else:
            status, como = "conferir", t("orgp.tmdb_achou_pelo_nome")
    out.update(status=status, como=como, tmdb=tid)
    return out


def completar(item, mapa, ja_na_bib, aceitos, estrutura):
    """Acrescenta título, pôster, destino e legendas ao item identificado."""
    item.pop("destino", None)
    if not item.get("tmdb"):
        return item
    meta = b.tmdb_filme(item["tmdb"]) or {}
    if meta and "titulos" not in meta:
        meta = b.tmdb_filme(item["tmdb"], forcar=True) or meta
    if not meta:
        item["status"] = "conferir"
        return item
    b.baixar_poster(item["tmdb"], meta.get("poster"))
    video = Path(item["video"])
    destino = destino_para(meta, item["tmdb"], video.suffix.lower(), estrutura, mapa)
    item.update(titulo=titulo_para_nome(meta), ano=meta.get("ano") or "", original=meta.get("titulo_original") or "",
                diretor=", ".join(meta.get("diretores") or []), destino=str(destino),
                poster_url=f"/api/poster/{item['tmdb']}" if (b.POSTERS / f"{item['tmdb']}.jpg").exists() else "")
    if item["tmdb"] in ja_na_bib:
        item["na_biblioteca"] = ja_na_bib[item["tmdb"]]
    subs = escolher_legendas(legendas_junto(video, Path(item["origem"])), video.stem, aceitos, meta.get("idioma_original"))
    item["legendas"] = [{"de": str(s), "para": str(destino.with_name(f"{destino.stem}.{lang}.srt")), "idioma": lang}
                        for lang, s in subs.items()]
    return item


def chave_ident(v: Path):
    st = v.stat()
    return f"{v}|{st.st_size}|{int(st.st_mtime)}"


def tarefa_identificar(j):
    c = b.config()
    if not b.segredo("tmdb"):
        raise RuntimeError(t("orgp.coloque_chave_tmdb_configuracoes"))
    cache = b.ler_json(IDENT, {})
    achados = []
    for o in origens_ativas():
        origem = Path(o["pasta"])
        for v in videos_em(origem):
            achados.append((v, origem, o.get("modo", "mover")))
    mapa = mapa_paises()
    ja = {f["tmdb"]: f["pasta"] for f in b.cache_biblioteca()["filmes"] if f.get("tmdb")}
    novos = {}
    for i, (v, origem, modo) in enumerate(achados, 1):
        if j["status"] == "cancelando":
            raise b.srv.Cancelado()
        b.srv.atualiza(j, pct=100 * i / max(1, len(achados)), detalhe=f"{i} de {len(achados)}: {v.name}")
        k = chave_ident(v)
        item = cache.get(k)
        if not item or j["params"].get("refazer"):
            try:
                item = identificar_um(v, origem)
            except RuntimeError as e:
                b.srv.anota(j, f"{v.name}: {e}")
                continue
        item["modo"] = modo
        completar(item, mapa, ja, c["idiomas_aceitos"], None)
        novos[k] = item
        time.sleep(0.05)
    # o mesmo filme duas vezes (ex.: .avi e .mp4 iguais): fica o melhor formato, o outro vai para "duplicado"
    pref = {".mkv": 0, ".mp4": 1, ".m4v": 2, ".avi": 3}
    grupos = {}
    for k, x in novos.items():
        if x.get("tmdb") and x["status"] != "serie":
            grupos.setdefault(x["tmdb"], []).append(k)
    for ks in grupos.values():
        ks.sort(key=lambda k: (pref.get(Path(novos[k]["video"]).suffix.lower(), 5), -novos[k]["tamanho"]))
        for k in ks[1:]:
            novos[k]["status"], novos[k]["como"] = "duplicado", t("orgp.outra_copia_mesmo_filme")
    # legendas soltas em Entrada\Legendas: cada uma vira um item, ou vai junto do filme novo
    pasta_leg = Path(c["entrada"]) / "Legendas"
    bib = b.cache_biblioteca()["filmes"]
    pares = b.ler_json(PARES, {})
    for s in legendas_soltas(pasta_leg):
        k, item = item_legenda(s, pasta_leg, novos, bib, pares)
        if item:
            novos[k] = item
    b.gravar_json(IDENT, novos)
    certos = sum(1 for x in novos.values() if x["status"] in ("certo", "provavel") and not x.get("na_biblioteca"))
    conferir = sum(1 for x in novos.values() if x["status"] == "conferir")
    j["resumo"] = t("orgp.v1_videos_certos_prontos", v1=len(novos), certos=certos, conferir=conferir)


def legendas_soltas(pasta_leg: Path):
    if not pasta_leg.is_dir():
        return []
    return sorted(p for p in pasta_leg.iterdir() if p.is_file() and p.suffix.lower() in EXT_LEG)


def destino_legenda(video: Path, lang, sub: Path):
    ext = sub.suffix.lower() if sub.suffix.lower() in EXT_LEG else ".srt"
    return video.with_name(f"{video.stem}.{lang}{ext}")


def mesma_legenda(a: Path, b_: Path):
    try:
        return b_.exists() and b.ler_texto(a, 10 ** 9).strip() == b.ler_texto(b_, 10 ** 9).strip()
    except OSError:
        return False


def item_legenda(s: Path, pasta_leg: Path, novos, bib, pares):
    """Uma legenda solta da Entrada. Devolve (chave, item); item None quando ela foi junto de um filme novo."""
    k, lido, lang = chave_ident(s), ler_nome(s.stem), b.idioma_de_arquivo(s)
    item = {"tipo": "legenda", "video": str(s), "origem": str(pasta_leg), "nome": s.name, "modo": "mover", "idioma": lang,
            "lido": lido, "legendas": [], "tamanho": s.stat().st_size, "tmdb": "", "poster_url": "", "status": "conferir"}
    par = pares.get(str(s))
    dono = f = None
    if par:
        dono = next((x for x in novos.values() if x.get("video") == par and x.get("tipo") != "legenda"), None)
        f = None if dono else next((f for f in bib if f.get("video") == par), None)
    else:
        alvo_t, alvo_a = norm(lido["titulo"]), lido["ano"]

        def bate(titulos, ano):
            return bool(alvo_t) and (not alvo_a or not ano or alvo_a == ano) and alvo_t in {norm(x) for x in titulos if x}
        dono = next((x for x in novos.values() if x.get("tipo") != "legenda" and x.get("destino")
                     and bate([x.get("titulo"), x.get("original"), x["lido"]["titulo"]], x.get("ano"))), None)
        if not dono:
            f = next((f for f in bib if bate([f["titulo"], f.get("titulo_original"), f.get("titulo_pt"), *(f.get("titulos") or {}).values()], f["ano"])), None)
    if dono:
        if dono.get("destino"):
            para = destino_legenda(Path(dono["destino"]), lang, s)
            dono.setdefault("legendas", [])
            if not any(x["de"] == str(s) for x in dono["legendas"]):
                dono["legendas"].append({"de": str(s), "para": str(para), "idioma": lang})
            return k, None
        item["como"] = t("orgp.leg_espera", nome=dono["nome"])
        return k, item
    if f:
        para = destino_legenda(Path(f["video"]), lang, s)
        mesma = mesma_legenda(s, para)
        item.update(status="duplicado" if mesma else "certo", tmdb=f.get("tmdb", ""), titulo=f.get("titulo_exibir") or f["titulo"],
                    ano=f["ano"], destino=str(para), ja_existe=para.exists() and not mesma, poster_url=f.get("poster_url", ""), filme=f["video"],
                    como=t("orgp.leg_ja_junto") if mesma else t("orgp.escolhido_voce") if par else t("orgp.leg_bib"))
        if mesma:
            item["na_biblioteca"] = f.get("pasta", "")
        return k, item
    item["como"] = t("orgp.leg_sem_filme")
    return k, item


def parear(legenda, video):
    """O Pedro diz à mão de qual filme (da Entrada ou da biblioteca) é a legenda."""
    cache = b.ler_json(IDENT, {})
    k = next((k for k, x in cache.items() if x["video"] == legenda and x.get("tipo") == "legenda"), None)
    s = Path(legenda)
    if not k or not s.exists():
        return {"ok": False, "erro": t("orgp.esse_arquivo_esta_mais")}
    pares = b.ler_json(PARES, {})
    pares[legenda] = video
    b.gravar_json(PARES, pares)
    del cache[k]
    k2, item = item_legenda(s, s.parent, cache, b.cache_biblioteca()["filmes"], pares)
    if item:
        cache[k2] = item
    b.gravar_json(IDENT, cache)
    return {"ok": True}


def filmes_para_parear():
    novos = [{"video": x["video"], "titulo": x.get("titulo") or x["lido"]["titulo"] or x["nome"], "ano": x.get("ano") or x["lido"].get("ano") or "",
              "onde": "entrada", "outros": " ".join(y for y in [x["nome"], x["lido"].get("titulo"), x.get("original")] if y)} for x in b.ler_json(IDENT, {}).values() if x.get("tipo") != "legenda" and Path(x["video"]).exists()]
    bib = [{"video": f["video"], "titulo": f.get("titulo_exibir") or f["titulo"], "ano": f.get("ano") or "", "onde": "bib",
            "outros": " ".join(x for x in [f.get("titulo_original"), f.get("titulo_pt"), *(f.get("titulos") or {}).values()] if x)}
           for f in b.cache_biblioteca()["filmes"] if f.get("video")]
    return {"filmes": novos + sorted(bib, key=lambda x: norm(x["titulo"]))}


def para_lixeira(p: Path):
    """Manda para a Lixeira do sistema (nunca apaga direto)."""
    if sys.platform == "darwin":
        alvo = str(p).replace("\\", "\\\\").replace('"', '\\"')
        r = subprocess.run(["osascript", "-e", f'tell application "Finder" to delete POSIX file "{alvo}"'], capture_output=True, text=True)
        if r.returncode:
            raise OSError(r.stderr.strip() or "Finder")
        return
    import ctypes
    from ctypes import wintypes

    class Op(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", wintypes.LPCWSTR), ("pTo", wintypes.LPCWSTR),
                    ("fFlags", ctypes.c_uint16), ("fAnyOperationsAborted", wintypes.BOOL), ("hNameMappings", ctypes.c_void_p),
                    ("lpszProgressTitle", wintypes.LPCWSTR)]
    # FO_DELETE com FOF_ALLOWUNDO (Lixeira) | NOCONFIRMATION | SILENT | NOERRORUI | WANTNUKEWARNING (avisa se não couber na Lixeira)
    op = Op(None, 3, str(p.resolve()) + "\0", None, 0x40 | 0x10 | 0x4 | 0x400 | 0x4000, False, None, None)
    r = ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    if r or op.fAnyOperationsAborted or p.exists():
        raise OSError(t("orgp.lixeira_falhou", codigo=r))


def excluir(videos):
    """Exclui itens da lista (arquivo, ou a pasta própria do filme) mandando para a Lixeira."""
    cache = b.ler_json(IDENT, {})
    por = {x["video"]: (k, x) for k, x in cache.items()}
    feitos, erros = 0, []
    for v in videos or []:
        if v not in por:
            continue
        k, it = por[v]
        p, origem = Path(it["video"]), Path(it["origem"])
        try:
            rel = p.relative_to(origem)
        except ValueError:
            erros.append(f"{p.name}: {t('orgp.fora_da_entrada')}")
            continue
        alvo = origem / rel.parts[0]  # filme numa pasta própria: vai a pasta inteira
        try:
            if alvo.exists():
                para_lixeira(alvo)
            cache.pop(k, None)
            feitos += 1
        except OSError as e:
            erros.append(f"{alvo.name}: {e}")
    b.gravar_json(IDENT, cache)
    return {"ok": not erros, "n": feitos, "erros": erros}


def norm_pasta(p):
    return os.path.normcase(os.path.normpath(str(p))).rstrip("\\/")


def lista_publica():
    itens = list(b.ler_json(IDENT, {}).values())
    for it in itens:
        it["existe"] = Path(it["video"]).exists()
    # só o que vem de uma origem ligada (ou das legendas da Entrada): o que foi lido antes de desligar uma
    # pasta (ex.: D:\Torrents com "Criar link", desligada na 1.3.8) não aparece mais
    ativas = {norm_pasta(o["pasta"]) for o in origens_ativas()} | {norm_pasta(Path(b.config()["entrada"]) / "Legendas")}
    itens = [x for x in itens if x["existe"] and norm_pasta(x.get("origem") or "") in ativas]
    ordem = {"conferir": 0, "provavel": 1, "certo": 2, "serie": 4}
    itens.sort(key=lambda x: (bool(x.get("na_biblioteca")), ordem.get(x["status"], 3), x.get("titulo") or x["nome"]))
    return {"itens": itens, "origens": origens(), "mostrar_legendas": b.config().get("organizar_legendas", True), "estrutura": b.config().get("estrutura", "{pais}"), "tokens": {k: t(f"org.tok_{k}") for k in TOKENS},
            "historico": historico_publico()}


def corrigir_item(video, tmdb):
    cache = b.ler_json(IDENT, {})
    k = next((k for k, x in cache.items() if x["video"] == video), None)
    if not k:
        return {"ok": False, "erro": t("orgp.esse_arquivo_esta_mais")}
    it = cache[k]
    it.update(tmdb=str(tmdb), status="certo", como=t("orgp.escolhido_voce"))
    it.pop("na_biblioteca", None)
    ja = {f["tmdb"]: f["pasta"] for f in b.cache_biblioteca()["filmes"] if f.get("tmdb")}
    completar(it, mapa_paises(), ja, b.config()["idiomas_aceitos"], None)
    b.gravar_json(IDENT, cache)
    return {"ok": True, "item": it}


# ------------------------------------------------------------------ prévia da estrutura
def previa(estrutura):
    filmes = [f for f in b.cache_biblioteca()["filmes"] if f.get("meta_ok")]
    mapa = mapa_paises()
    ex = []
    vistos = set()
    for f in sorted(filmes, key=lambda f: f.get("adicionado", 0), reverse=True):
        meta = meta_do_filme(f)
        if f["pais"] in vistos:
            continue
        vistos.add(f["pais"])
        d = destino_para(meta, f["tmdb"], Path(f["video"]).suffix, estrutura, mapa, pais_da_biblioteca(f, mapa))
        ex.append(str(d))
        if len(ex) >= 4:
            break
    return {"exemplos": ex}


# ------------------------------------------------------------------ reorganizar a biblioteca
def meta_do_filme(f):
    meta = b.ler_json(b.TMDB_DIR / f"{f['tmdb']}.json", None) or {}
    meta = dict(meta)
    meta.setdefault("ano", f.get("ano"))
    return meta


def pais_da_biblioteca(f, mapa):
    """A pasta do país atual vale (é a sua curadoria), menos quando é só um código (TR, XG)."""
    p = f.get("pais") or ""
    if len(p) > 3:
        return p
    if p.upper() in b.HISTORICOS:
        nome = b.HISTORICOS[p.upper()]
        return CORRIGE_PAIS.get(nome, nome)
    return pais_pasta(f.get("pais_origem") or f.get("paises_tmdb") or [], mapa)


def plano_reorganizar(estrutura=None):
    c = b.config()
    raiz = Path(c["biblioteca"])
    estrutura = c.get("estrutura", "{pais}") if estrutura is None else estrutura
    mapa = mapa_paises()
    mudancas, sem = [], 0
    usados = set()
    for f in b.cache_biblioteca()["filmes"]:
        pasta = Path(f["pasta"])
        if pasta == raiz or not f.get("tmdb"):
            sem += 1
            continue
        meta = meta_do_filme(f)
        m = b.PASTA_RE.match(pasta.name)
        nome_pasta = pasta.name
        if m:
            nome_pasta = re.sub(r"\s*\{tmdb-\d+\}", "", pasta.name).strip() + f" {{tmdb-{f['tmdb']}}}"
        else:
            nome_pasta = pasta_filme(meta, f["tmdb"])[1]
        novo = raiz.joinpath(*montar(estrutura, valores(meta, pais_da_biblioteca(f, mapa))), nome_pasta)
        if str(novo).lower() == str(pasta).lower() or str(novo).lower() in usados:
            continue
        usados.add(str(novo).lower())
        mudancas.append({"de": str(pasta), "para": str(novo), "titulo": f.get("titulo_exibir") or f["titulo"], "ano": f["ano"],
                         "existe": novo.exists()})
    mudancas.sort(key=lambda x: x["para"].lower())
    return {"mudancas": mudancas, "sem_tmdb": sem, "estrutura": estrutura}


# ------------------------------------------------------------------ executar e desfazer
def migrar_chaves(de: Path, para: Path):
    """Mantém o que o app sabe do filme (sincronia verificada, correções, sondagem) depois que ele muda de lugar."""
    de_s, para_s = str(de), str(para)

    def troca(caminho):
        if caminho.lower().startswith(de_s.lower()):
            return para_s + caminho[len(de_s):]
        return None

    with b.lock:
        est = b.estado_sync()
        for k in list(est):
            n = troca(k)
            if n:
                est[n] = est.pop(k)
                if est[n].get("corrigida"):
                    est[n]["corrigida"] = troca(est[n]["corrigida"]) or est[n]["corrigida"]
        b.gravar_json(b.ESTADO_SYNC, est)
        if b._sonda["dados"] is None:
            b._sonda["dados"] = b.ler_json(b.CACHE_SONDA, {})
        for k in list(b._sonda["dados"]):
            n = troca(k)
            if n:
                b._sonda["dados"][n] = b._sonda["dados"].pop(k)
        b.gravar_json(b.CACHE_SONDA, b._sonda["dados"])
        cor = b.correcoes()
        mudou = False
        alvo = para if para.is_dir() else para.parent
        for v in alvo.rglob("*") if alvo.is_dir() else []:
            if v.suffix.lower() in b.EXT_VIDEO:
                antigo = Path(troca_inversa(str(v), de_s, para_s))
                oid, nid = b.filme_id(antigo), b.filme_id(v)
                if oid in cor:
                    cor[nid] = cor.pop(oid)
                    mudou = True
        if mudou:
            b.gravar_json(b.CORRECOES, cor)


def troca_inversa(caminho, de_s, para_s):
    return de_s + caminho[len(para_s):] if caminho.lower().startswith(para_s.lower()) else caminho


def mover_ou_linkar(de: Path, para: Path, modo):
    para.parent.mkdir(parents=True, exist_ok=True)
    if para.exists():
        raise FileExistsError(t("orgp.existe", para=para))
    if modo == "link":
        try:
            os.link(de, para)
            return "link"
        except OSError:
            shutil.copy2(de, para)
            return "copia"
    shutil.move(str(de), str(para))
    return "mover"


def registrar(ops, titulo):
    h = b.ler_json(HIST, [])
    lote = {"id": f"{int(time.time() * 1000)}", "quando": time.time(), "titulo": titulo, "ops": ops}
    h.append(lote)
    b.gravar_json(HIST, h[-100:])
    return lote


def historico_publico():
    h = b.ler_json(HIST, [])
    return [{"id": x["id"], "quando": x["quando"], "titulo": x["titulo"], "n": len(x["ops"]),
             "desfeito": x.get("desfeito", False)} for x in reversed(h[-30:])]


def apagar_vazias(pasta: Path, parar: Path):
    try:
        while pasta != parar and pasta.is_dir() and not any(pasta.iterdir()) and parar in pasta.parents:
            pasta.rmdir()
            pasta = pasta.parent
    except OSError:
        pass


def tarefa_organizar(j):
    p = j["params"]
    raiz = Path(b.config()["biblioteca"])
    ops, erros, novos, legs_tocadas = [], [], [], []
    if p.get("tipo") == "reorganizar":
        plano = p["mudancas"]
        for i, m in enumerate(plano, 1):
            if j["status"] == "cancelando":
                break
            de, para = Path(m["de"]), Path(m["para"])
            b.srv.atualiza(j, pct=100 * i / len(plano), detalhe=f"{i} de {len(plano)}: {para.name}")
            if not de.is_dir():
                erros.append(t("orgp.achei", de=de))
                continue
            if para.exists():
                erros.append(t("orgp.existe_2", para=para))
                continue
            try:
                para.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(de), str(para))
            except OSError as e:
                erros.append(f"{de.name}: {e}")
                continue
            migrar_chaves(de, para)
            ops.append({"de": str(de), "para": str(para), "modo": "mover", "pasta": True})
            apagar_vazias(de.parent, raiz)
    else:
        itens = p["itens"]
        for i, it in enumerate(itens, 1):
            if j["status"] == "cancelando":
                break
            de, para = Path(it["video"]), Path(it["destino"])
            b.srv.atualiza(j, pct=100 * i / len(itens), detalhe=f"{i} de {len(itens)}: {para.name}")
            if it.get("tipo") == "legenda":
                try:
                    if para.exists():
                        bak = b.guardar_bak(para)
                        ops.append({"de": str(bak), "para": str(para), "modo": "restaurar"})
                    para.write_bytes(b.ler_texto(de, 10 ** 9).encode("utf-8"))
                    ops.append({"de": str(de), "para": str(para), "modo": "copia"})
                    de.unlink()  # a cópia em UTF-8 fica junto do filme; o original sai da Entrada
                    ops[-1]["modo"] = "texto"
                    ops[-1]["texto"] = para.read_text(encoding="utf-8")[:0]
                    legs_tocadas.append(para)
                except OSError as e:
                    erros.append(f"{de.name}: {e}")
                continue
            try:
                feito = mover_ou_linkar(de, para, it.get("modo", "mover"))
                ops.append({"de": str(de), "para": str(para), "modo": feito})
                novos.append(para)
            except (OSError, FileExistsError) as e:
                erros.append(f"{de.name}: {e}")
                continue
            for s in it.get("legendas") or []:
                sd, sp = Path(s["de"]), Path(s["para"])
                try:
                    if sp.exists():
                        b.srv.anota(j, t("orgp.existe_name_deixei_legenda", name=sp.name))
                        continue
                    sp.write_bytes(b.ler_texto(sd, 10 ** 9).encode("utf-8"))  # sempre UTF-8, como o Plex prefere
                    if it.get("modo", "mover") == "link":  # torrent semeando: a original fica onde está
                        ops.append({"de": str(sd), "para": str(sp), "modo": "copia"})
                    else:  # sai da Entrada (antes ficava uma cópia lá, que voltava a cada "Procurar filmes novos")
                        sd.unlink()
                        ops.append({"de": str(sd), "para": str(sp), "modo": "texto"})
                except OSError as e:
                    erros.append(f"{sd.name}: {e}")
            if it.get("modo", "mover") == "mover":
                apagar_vazias(de.parent, Path(it["origem"]))
            b.srv.anota(j, f"{de.name} → {para}")
    for e in erros:
        b.srv.anota(j, e)
    if ops:
        lote = registrar(ops, p.get("titulo") or t("orgp.organizar"))
        j["params"]["lote"] = lote["id"]
    # coloca os novos filmes na Biblioteca
    for sp in legs_tocadas:
        v = next((x for x in sp.parent.iterdir() if x.suffix.lower() in b.EXT_VIDEO), None)
        if v:
            novos.append(v)
    for v in novos:
        try:
            b.atualizar_um(v)
        except OSError:
            pass
    try:  # o Plex varre só as pastas que mudaram (se estiver conectado e com "atualizar sozinho" ligado)
        import plex
        plex.avisar_em_segundo_plano([o["para"] for o in ops])
    except Exception:
        pass
    if p.get("tipo") == "reorganizar" and ops:
        b.srv.novo_job("ler_biblioteca", t("orgp.ler_biblioteca"), [t("orgp.ler_arquivos"), t("orgp.tmdb")], {}, "biblioteca")
    cache = b.ler_json(IDENT, {})
    b.gravar_json(IDENT, {k: x for k, x in cache.items() if Path(x["video"]).exists() and x["video"] not in {o["de"] for o in ops if o["modo"] in ("mover", "texto")}})
    n = len([o for o in ops if not o["de"].lower().endswith(EXT_LEG)])
    j["resumo"] = t("orgp.pastas_no_lugar" if p.get("tipo") == "reorganizar" else "orgp.filmes_no_lugar", n=n) + (t("orgp.com_problema", n=len(erros)) if erros else "")


def tarefa_desfazer(j):
    h = b.ler_json(HIST, [])
    lote = next((x for x in h if x["id"] == j["params"]["lote"]), None)
    if not lote or lote.get("desfeito"):
        raise RuntimeError(t("orgp.esse_lote_foi_desfeito"))
    raiz = Path(b.config()["biblioteca"])
    erros = 0
    for op in reversed(lote["ops"]):
        de, para = Path(op["de"]), Path(op["para"])
        try:
            if op["modo"] == "texto":  # legenda que saiu da Entrada: volta para lá
                if para.exists() and not de.exists():
                    shutil.move(str(para), str(de))
                continue
            if op["modo"] == "restaurar":  # a legenda antiga tinha virado .bak
                if de.exists():
                    shutil.move(str(de), str(para)) if not para.exists() else None
                continue
            if op["modo"] in ("link", "copia"):
                if para.exists() and de.exists():
                    para.unlink()
            elif para.exists() and not de.exists():
                de.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(para), str(de))
                if op.get("pasta"):
                    migrar_chaves(para, de)
            else:
                erros += 1
                continue
            apagar_vazias(para.parent, raiz)
        except OSError as e:
            erros += 1
            b.srv.anota(j, f"{para.name}: {e}")
    lote["desfeito"] = True
    b.gravar_json(HIST, h)
    b.srv.novo_job("ler_biblioteca", t("orgp.ler_biblioteca"), [t("orgp.ler_arquivos"), t("orgp.tmdb")], {}, "biblioteca")
    j["resumo"] = t("orgp.desfeito") + (t("orgp.erros_itens_voltaram", erros=erros) if erros else "")


def executar(j):
    if j["tipo"] == "identificar":
        return tarefa_identificar(j)
    if j["tipo"] == "organizar":
        return tarefa_organizar(j)
    if j["tipo"] == "desfazer_organizar":
        return tarefa_desfazer(j)


def criar(d):
    acao = d.get("acao")
    if acao == "identificar":
        return {"ids": [b.srv.novo_job("identificar", t("orgp.identificar_filmes_novos"), [t("orgp.identificar")], {"refazer": bool(d.get("refazer"))}, "biblioteca")["id"]]}
    if acao == "organizar":
        cache = b.ler_json(IDENT, {})
        por_video = {x["video"]: x for x in cache.values()}
        itens = [por_video[v] for v in d.get("videos") or [] if v in por_video and por_video[v].get("destino")]
        if not itens:
            return {"erro": t("orgp.nenhum_filme_marcado")}
        return {"ids": [b.srv.novo_job("organizar", t("orgp.organizar_v1_filme_s", v1=len(itens)), [t("orgp.organizar")],
                                       {"itens": itens, "titulo": t("orgp.lote_novos", n=len(itens))}, "biblioteca")["id"]]}
    if acao == "reorganizar":
        plano = plano_reorganizar()
        escolhidos = set(d.get("pastas") or [m["de"] for m in plano["mudancas"]])
        mud = [m for m in plano["mudancas"] if m["de"] in escolhidos and not m["existe"]]
        if not mud:
            return {"erro": t("orgp.nada_mudar")}
        return {"ids": [b.srv.novo_job("organizar", t("orgp.reorganizar_v1_pasta_s", v1=len(mud)), [t("orgp.mover")],
                                       {"tipo": "reorganizar", "mudancas": mud, "titulo": t("orgp.reorganizar_v1_pasta_s", v1=len(mud))}, "biblioteca")["id"]]}
    if acao == "desfazer":
        return {"ids": [b.srv.novo_job("desfazer_organizar", t("orgp.desfazer_organizacao"), [t("orgp.desfazer")], {"lote": d.get("lote")}, "biblioteca")["id"]]}
    if acao == "estrutura":
        c = b.config()
        c["estrutura"] = str(d.get("estrutura") or "").strip().strip("/\\")
        b.salvar_config(c)
        return {"ok": True}
    if acao == "excluir":
        return excluir(d.get("videos"))
    if acao == "parear":
        return parear(str(d.get("legenda") or ""), str(d.get("video") or ""))
    if acao == "filmes":
        return filmes_para_parear()
    if acao == "mostrar_legendas":
        c = b.config()
        c["organizar_legendas"] = bool(d.get("valor"))
        b.salvar_config(c)
        return {"ok": True}
    if acao == "origens":
        c = b.config()
        c["origens_v138"] = True
        c["organizar_origens"] = [{"pasta": str(o["pasta"]).strip().strip('"'), "modo": "mover",
                                   "ativo": bool(o.get("ativo", True))}
                                  for o in d.get("origens") or [] if str(o.get("pasta") or "").strip()]
        b.salvar_config(c)
        return {"ok": True}
    return {"erro": t("orgp.acao_desconhecida")}
