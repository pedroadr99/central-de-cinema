"""Quero ver: a watchlist e as listas do Letterboxd, lidas do arquivo de exportação (Settings > Data > Export your data).

O .zip do Letterboxd traz watchlist.csv, watched.csv, ratings.csv e lists/*.csv. A watchlist não diz se o filme
já foi visto: isso vem de cruzar com watched.csv (e ratings.csv, que traz a nota). Cada filme é procurado uma vez
no TMDB (pôster, título original, código) e comparado com a biblioteca para mostrar "Já tenho".
"""
import csv
import io
import re
import threading
import time
import unicodedata
import urllib.parse
import zipfile

import biblioteca as b
from textos import t

ARQ = b.DADOS / "letterboxd.json"
CACHE_TMDB = b.DADOS / "letterboxd_tmdb.json"
_trava = threading.Lock()
_resolvendo = {"ativo": False, "feitos": 0, "total": 0}


def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower().replace("&", " and ")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def chave(nome, ano):
    return f"{norm(nome)}|{str(ano or '').strip()}"


def _ler_csv(texto):
    return list(csv.DictReader(io.StringIO(texto)))


def _lista(texto):
    """Arquivo de lista: cabeçalho próprio (Date, Name, Tags, URL, Description), linha em branco e depois a tabela de filmes."""
    linhas = texto.splitlines()
    nome = ""
    try:
        cab = next(i for i, l in enumerate(linhas) if l.startswith("Date,Name"))
        meta = _ler_csv("\n".join(linhas[cab:cab + 2]))
        nome = (meta[0].get("Name") if meta else "") or ""
    except StopIteration:
        pass
    ini = next((i for i, l in enumerate(linhas) if l.startswith("Position,") or l.startswith("Position\t")), None)
    if ini is None:  # sem a tabela de posições: tenta como uma lista simples
        return nome, _ler_csv(texto)
    return nome, _ler_csv("\n".join(linhas[ini:]))


def importar_zip(dados):
    try:
        z = zipfile.ZipFile(io.BytesIO(dados))
    except zipfile.BadZipFile:
        raise RuntimeError(t("lb.e_zip"))
    nomes = {n.lower().replace("\\", "/"): n for n in z.namelist()}

    def ler(n):
        return z.read(nomes[n]).decode("utf-8-sig", "replace")

    def filme(r):
        return {"nome": (r.get("Name") or "").strip(), "ano": (r.get("Year") or "").strip(),
                "uri": (r.get("Letterboxd URI") or r.get("URL") or "").strip()}

    raiz = next((n.rsplit("watchlist.csv", 1)[0] for n in nomes if n.endswith("watchlist.csv")), None)
    if raiz is None and not any("/lists/" in "/" + n or n.startswith("lists/") for n in nomes):
        raise RuntimeError(t("lb.e_sem_listas"))
    raiz = raiz or ""
    listas = []
    if raiz + "watchlist.csv" in nomes:
        listas.append({"id": "watchlist", "nome": "Watchlist", "filmes": [filme(r) for r in _ler_csv(ler(raiz + "watchlist.csv")) if r.get("Name")]})
    for n in sorted(nomes):
        if n.startswith(raiz + "lists/") and n.endswith(".csv"):
            nome, linhas = _lista(ler(n))
            arq = n.rsplit("/", 1)[-1][:-4]
            listas.append({"id": "l-" + norm(arq).replace(" ", "-"), "nome": nome or arq.replace("-", " "),
                           "filmes": [filme(r) for r in linhas if r.get("Name")]})
    vistos = {}
    for arq in ("watched.csv", "diary.csv", "ratings.csv"):
        if raiz + arq not in nomes:
            continue
        for r in _ler_csv(ler(raiz + arq)):
            if not r.get("Name"):
                continue
            nota = r.get("Rating") or ""
            for k in (chave(r["Name"], r.get("Year")), (r.get("Letterboxd URI") or "").strip()):
                if k:
                    vistos[k] = nota or vistos.get(k, "")
    if not listas:
        raise RuntimeError(t("lb.e_sem_listas"))
    b.gravar_json(ARQ, {"importado_em": time.time(), "listas": listas, "vistos": vistos})
    resolver_em_segundo_plano()
    return estado()


def apagar():
    for a in (ARQ,):
        if a.exists():
            a.unlink()
    return {"ok": True}


# ------------------------------------------------------------------ TMDB e biblioteca
def _tmdb(f, cache):
    k = chave(f["nome"], f["ano"])
    if k in cache:
        return cache[k]
    info = {}
    try:
        res = b.tmdb_get("/search/movie", {"query": f["nome"], "year": f["ano"], "language": "en-US"}) or {}
        r = (res.get("results") or [None])[0]
        if not r and f["ano"]:
            r = ((b.tmdb_get("/search/movie", {"query": f["nome"], "language": "en-US"}) or {}).get("results") or [None])[0]
        if r:
            info = {"tmdb": str(r["id"]), "poster": r.get("poster_path") or "", "original": r.get("original_title") or "",
                    "en": r.get("title") or "", "ano": (r.get("release_date") or "")[:4]}
    except Exception:
        return None  # sem chave ou sem internet: tenta de novo depois
    cache[k] = info
    return info


def resolver_em_segundo_plano():
    if _resolvendo["ativo"] or not b.segredo("tmdb"):
        return

    def vai():
        with _trava:
            dados = b.ler_json(ARQ, {})
            cache = b.ler_json(CACHE_TMDB, {})
            filmes = {chave(f["nome"], f["ano"]): f for l in dados.get("listas") or [] for f in l["filmes"]}
            faltam = [f for k, f in filmes.items() if k not in cache]
            _resolvendo.update(ativo=True, feitos=0, total=len(faltam))
            try:
                for i, f in enumerate(faltam, 1):
                    _tmdb(f, cache)
                    _resolvendo["feitos"] = i
                    if i % 20 == 0:
                        b.gravar_json(CACHE_TMDB, cache)
                b.gravar_json(CACHE_TMDB, cache)
            finally:
                _resolvendo["ativo"] = False
    threading.Thread(target=vai, daemon=True).start()


def _indice_biblioteca():
    por_tmdb, por_nome = {}, {}
    for f in b.cache_biblioteca().get("filmes") or []:
        if f.get("tmdb"):
            por_tmdb[str(f["tmdb"])] = f
        nomes = {f.get("titulo"), f.get("titulo_original"), f.get("titulo_pt")}
        tit = f.get("titulos")
        if isinstance(tit, dict):
            nomes |= set(tit.values())
        for n in nomes:
            if n:
                for a in (f.get("ano"), str(int(f["ano"]) - 1) if str(f.get("ano") or "").isdigit() else None,
                          str(int(f["ano"]) + 1) if str(f.get("ano") or "").isdigit() else None):
                    if a:
                        por_nome.setdefault(chave(n, a), f)
    return por_tmdb, por_nome


def estado():
    dados = b.ler_json(ARQ, {})
    if not dados.get("listas"):
        return {"importado": False, "tem_tmdb": bool(b.segredo("tmdb"))}
    cache = b.ler_json(CACHE_TMDB, {})
    por_tmdb, por_nome = _indice_biblioteca()
    vistos = dados.get("vistos") or {}
    filmes = {}
    listas = []
    for l in dados["listas"]:
        ids = []
        for f in l["filmes"]:
            k = chave(f["nome"], f["ano"])
            ids.append(k)
            if k in filmes:
                continue
            info = cache.get(k) or {}
            meu = por_tmdb.get(info.get("tmdb", "")) or por_nome.get(k) or por_nome.get(chave(info.get("original"), f["ano"]))
            visto = k in vistos or f["uri"] in vistos
            nota = vistos.get(f["uri"]) or vistos.get(k) or ""
            filmes[k] = {"k": k, "nome": f["nome"], "ano": f["ano"], "uri": f["uri"], "tmdb": info.get("tmdb", ""),
                         "original": info.get("original", ""), "poster": info.get("poster", ""),
                         "tenho": meu["id"] if meu else "", "visto": visto, "nota": nota}
        listas.append({"id": l["id"], "nome": l["nome"], "filmes": ids})
    return {"importado": True, "importado_em": dados.get("importado_em", 0), "listas": listas, "filmes": filmes,
            "resolvendo": dict(_resolvendo), "tem_tmdb": bool(b.segredo("tmdb"))}


def busca_url(site, f):
    if site == "bitsearch":
        q = f"{f.get('nome', '')} {f.get('ano', '')}".strip()
        return "https://bitsearch.eu/search?q=" + urllib.parse.quote(q)
    if site == "rutracker":
        q = (f.get("original") or f.get("nome") or "").strip()
        return "https://rutracker.net/forum/tracker.php?nm=" + urllib.parse.quote(f"{q} {f.get('ano', '')}".strip())
    return ""


def acao(d):
    a = d.get("acao")
    try:
        if a == "estado":
            e = estado()
            if e.get("importado") and not _resolvendo["ativo"]:
                cache = b.ler_json(CACHE_TMDB, {})
                if any(k not in cache for k in e["filmes"]):
                    resolver_em_segundo_plano()
                    e["resolvendo"] = dict(_resolvendo, ativo=True)
            return e
        if a == "importar":
            import base64
            return importar_zip(base64.b64decode(str(d.get("arquivo") or "").split(",", 1)[-1]))
        if a == "apagar":
            return apagar()
    except RuntimeError as e:
        return {"ok": False, "erro": str(e)}
    return {"ok": False, "erro": t("plex.e_pedido")}
