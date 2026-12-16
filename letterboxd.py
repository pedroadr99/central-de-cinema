"""Quero ver: a watchlist e as listas do Letterboxd, lidas do arquivo de exportação (Settings > Data > Export your data).

O .zip do Letterboxd traz watchlist.csv, watched.csv, ratings.csv e lists/*.csv. A watchlist não diz se o filme
já foi visto: isso vem de cruzar com watched.csv (e ratings.csv, que traz a nota). Cada filme é procurado uma vez
no TMDB (pôster, título original, código) e comparado com a biblioteca para mostrar "Já tenho".
"""
import csv
import difflib
import io
import urllib.error
import urllib.request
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
CORRECOES = b.DADOS / "letterboxd_correcoes.json"  # correspondências corrigidas à mão (valem nas próximas importações)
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
    usuario = ""
    if raiz + "profile.csv" in nomes:  # nome de usuário: para o link "Minha atividade" de cada filme
        usuario = next((r.get("Username") or "" for r in _ler_csv(ler(raiz + "profile.csv"))), "").strip()
    b.gravar_json(ARQ, {"importado_em": time.time(), "listas": listas, "vistos": vistos, "usuario": usuario})
    resolver_em_segundo_plano()
    return estado()


def apagar():
    for a in (ARQ,):
        if a.exists():
            a.unlink()
    return {"ok": True}


# ------------------------------------------------------------------ TMDB e biblioteca
def _refazer(info):
    """Casamentos de antes da 2.1 (adivinhados pelo título) são refeitos uma vez pela página do Letterboxd."""
    if not isinstance(info, dict) or info.get("v") != 3:
        return True
    return not info.get("tmdb") and time.time() - (info.get("quando") or 0) > 86400  # não achado: tenta de novo uma vez por dia


def _pagina_letterboxd(uri):
    """Código do TMDB que o próprio Letterboxd mostra na página do filme ("More at TMDB"), e o endereço da página.
    Devolve (None, "") se não deu para ler (sem internet ou o site recusou): aí tenta de novo depois."""
    if not re.match(r"^https://(boxd\.it|letterboxd\.com)/", uri or ""):
        return "", ""
    try:
        with urllib.request.urlopen(urllib.request.Request(uri, headers={"User-Agent": "Mozilla/5.0 Kinoglaz"}), timeout=20) as r:
            html = r.read(600_000).decode("utf-8", "ignore")
            final = r.geturl()
    except urllib.error.HTTPError as e:
        return ("", "") if e.code == 404 else (None, "")
    except Exception:
        return None, ""
    m = re.search(r'data-tmdb-type="movie"[^>]*data-tmdb-id="(\d+)"|data-tmdb-id="(\d+)"[^>]*data-tmdb-type="movie"', html) \
        or re.search(r"themoviedb\.org/movie/(\d+)", html)
    slug = re.search(r"letterboxd\.com/film/([^/]+)/", final)
    return (next(g for g in m.groups() if g) if m else ""), (slug.group(1) if slug else "")


def _info_tmdb(tmdb_id, **extra):
    """Pôster nos três idiomas e títulos do filme no TMDB, para o cartão e a ficha seguirem as Configurações."""
    meta = b.tmdb_filme(tmdb_id) or {}
    if not meta:
        return None
    try:
        posters = b.posters_por_idioma(tmdb_id, meta)
    except Exception:
        posters = {}
    tit = dict(meta.get("titulos") or {})
    if meta.get("titulo_pt"):
        tit.setdefault("pt", meta["titulo_pt"])
    return dict({"tmdb": str(tmdb_id), "poster": meta.get("poster") or "", "posters": posters, "titulos": tit,
                 "original": meta.get("titulo_original") or "", "ano": meta.get("ano") or "", "v": 3}, **extra)


def _tmdb(f, cache):
    k = chave(f["nome"], f["ano"])
    if k in cache and not _refazer(cache[k]):
        return cache[k]
    # 1) o jeito certo: o Letterboxd diz qual é o filme no TMDB
    tid, slug = _pagina_letterboxd(f.get("uri"))
    if tid:
        try:
            info = _info_tmdb(tid, fonte="letterboxd", slug=slug)
        except Exception:
            return None
        if not info:  # o Letterboxd aponta para um código que o TMDB não tem mais: fica sem, e tenta de novo amanhã
            info = {"v": 3, "quando": time.time()}
        elif slug:
            cache.setdefault("_slugs", {})[tid] = slug
        cache[k] = info
        return info
    if tid is None:
        return None  # página fora do ar: tenta de novo depois, sem adivinhar
    # 2) sem página (filme apagado do Letterboxd): pelo título e ano, com regra estrita, e fica marcado para conferir
    alvo = norm(f["nome"])
    ano = lambda x: (x.get("release_date") or "")[:4]
    dist = lambda x: abs(int(ano(x)) - int(f["ano"])) if f["ano"].isdigit() and ano(x).isdigit() else 9
    parecido = lambda x: max(difflib.SequenceMatcher(None, alvo, norm(t)).ratio() for t in (x.get("title"), x.get("original_title"), "x"))
    bons = lambda res: [x for x in res if parecido(x) >= 0.9 and dist(x) <= 1]
    info, r = {}, None
    try:
        for extra in ({"year": f["ano"]}, {}) if f["ano"] else ({},):
            r = min(bons((b.tmdb_get("/search/movie", dict({"query": f["nome"], "language": "en-US"}, **extra)) or {}).get("results") or []),
                    key=lambda x: (dist(x), -parecido(x)), default=None)
            if r:
                break
        if r:
            info = _info_tmdb(r["id"], fonte="titulo", conferir=True) or {}
    except Exception:
        return None  # sem chave ou sem internet: tenta de novo depois
    info["v"] = 3
    if not info.get("tmdb"):
        info["quando"] = time.time()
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
            faltam = [f for k, f in filmes.items() if k not in cache or _refazer(cache[k])]
            _resolvendo.update(ativo=True, feitos=0, total=len(faltam))
            try:
                for i, f in enumerate(faltam, 1):
                    _tmdb(f, cache)
                    time.sleep(0.25)  # com calma com o site do Letterboxd
                    _resolvendo["feitos"] = i
                    if i % 20 == 0:
                        b.gravar_json(CACHE_TMDB, cache)
                b.gravar_json(CACHE_TMDB, cache)
            finally:
                _resolvendo["ativo"] = False
    threading.Thread(target=vai, daemon=True).start()


def _indice_biblioteca():
    por_tmdb, por_nome = {}, {}
    for f in b.biblioteca_publica().get("filmes") or []:
        if f.get("tmdb"):
            por_tmdb[str(f["tmdb"])] = f
        nomes = {f.get("titulo"), f.get("titulo_original"), f.get("titulo_pt")}
        tit = f.get("titulos")
        if isinstance(tit, dict):
            nomes |= set(tit.values())
        for n in nomes:
            if n and norm(n):  # título só em outro alfabeto vira vazio: não serve para comparar (era o bug da ficha de outro filme)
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
    correcoes = b.ler_json(CORRECOES, {})
    c = b.config()
    idioma, pref = c.get("idioma_titulos") or "en", c.get("idioma_posters") or "original"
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
            corr = correcoes.get(f["uri"]) or correcoes.get(k)
            info = corr or cache.get(k) or {}
            meu = por_tmdb.get(info.get("tmdb", ""))
            if not meu and not corr:  # pelo nome só quando um dos dois lados não tem o código do TMDB
                meu = por_nome.get(k) or (por_nome.get(chave(info.get("original"), f["ano"])) if norm(info.get("original")) else None)
                if meu and info.get("tmdb") and meu.get("tmdb") and str(meu["tmdb"]) != info["tmdb"]:
                    meu = None
            visto = k in vistos or f["uri"] in vistos
            nota = vistos.get(f["uri"]) or vistos.get(k) or ""
            if meu:  # já tenho: o cartão mostra o título e o pôster da Biblioteca, iguais aos da ficha que abre
                titulo, poster = meu.get("titulo_exibir") or f["nome"], meu.get("poster_url") or ""
            else:  # o título e o pôster seguem o idioma escolhido em Configurações (o nome do Letterboxd já é o inglês)
                tits = info.get("titulos") or {}
                titulo = (info.get("original") if idioma == "original" else tits.get(idioma) if idioma != "en" else "") or f["nome"]
                ps = info.get("posters") or {}
                cam = ps.get(pref) or ps.get("original") or info.get("poster") or ""
                poster = f"https://image.tmdb.org/t/p/w342{cam}" if cam else ""
            filmes[k] = {"k": k, "nome": f["nome"], "titulo": titulo, "ano": f["ano"], "uri": f["uri"], "tmdb": info.get("tmdb", ""),
                         "original": info.get("original", ""), "poster_url": poster,
                         "tenho": meu["id"] if meu else "", "visto": visto, "nota": nota, "corrigido": bool(corr),
                         "conferir": bool(info.get("conferir")) and not corr, "sem_tmdb": bool(info) and not info.get("tmdb")}
        listas.append({"id": l["id"], "nome": l["nome"], "filmes": ids})
    return {"importado": True, "importado_em": dados.get("importado_em", 0), "listas": listas, "filmes": filmes,
            "resolvendo": dict(_resolvendo), "usuario": dados.get("usuario", ""), "tem_tmdb": bool(b.segredo("tmdb"))}


def ficha(tmdb_id):
    """Dados para a ficha de um filme que ainda não está na biblioteca (pelo TMDB, no idioma do app)."""
    tmdb_id = str(tmdb_id or "")
    if not tmdb_id.isdigit():
        raise RuntimeError(t("lb.e_sem_tmdb_filme"))
    try:
        m = b.tmdb_filme(tmdb_id)
    except Exception as e:
        raise RuntimeError(str(e))
    if not m:
        raise RuntimeError(t("lb.e_sem_tmdb_filme"))
    c = b.config()
    sinopse, generos = m.get("sinopse") or "", m.get("generos") or []
    if c.get("idioma_app") == "en":  # o cache do TMDB é em português: sinopse e gêneros em inglês vêm à parte
        try:
            en = b.tmdb_get(f"/movie/{tmdb_id}", {"language": "en-US"}) or {}
            sinopse = en.get("overview") or sinopse
            generos = [g.get("name") for g in en.get("genres") or []] or generos
        except Exception:
            pass
    # título e pôster não vêm daqui: a ficha usa os mesmos do cartão (que seguem as Configurações)
    return {"tmdb": tmdb_id, "original": m.get("titulo_original") or "",
            "ano": m.get("ano") or "", "diretores": m.get("diretores") or [], "paises": m.get("pais_origem") or m.get("paises") or [],
            "generos": generos, "duracao": m.get("duracao") or 0, "sinopse": sinopse, "nota": m.get("nota") or 0,
            "idioma": m.get("idioma_original") or ""}


def _slug(tmdb_id):
    """Endereço do filme no Letterboxd: letterboxd.com/tmdb/<id> redireciona para /film/<slug>/ (guardado depois da 1ª vez)."""
    cache = b.ler_json(CACHE_TMDB, {})
    slugs = cache.setdefault("_slugs", {})
    if tmdb_id in slugs:
        return slugs[tmdb_id]

    class _Parar(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None
    try:
        urllib.request.build_opener(_Parar).open(urllib.request.Request(
            f"https://letterboxd.com/tmdb/{tmdb_id}/", method="HEAD", headers={"User-Agent": "Mozilla/5.0 Kinoglaz"}), timeout=10)
        return ""
    except urllib.error.HTTPError as e:
        m = re.search(r"/film/([^/]+)/", e.headers.get("Location") or "")
        if not m:
            return ""
        slugs[tmdb_id] = m.group(1)
        b.gravar_json(CACHE_TMDB, cache)
        return m.group(1)
    except Exception:
        return ""


def atividade(f):
    """Link da atividade do usuário com o filme (todas as reviews e registros); sem usuário, a página do filme."""
    usuario = re.sub(r"[^\w.-]", "", (b.ler_json(ARQ, {}).get("usuario") or ""))
    tmdb_id = str(f.get("tmdb") or "")
    slug = _slug(tmdb_id) if tmdb_id.isdigit() else ""
    if usuario and slug:
        return {"url": f"https://letterboxd.com/{usuario}/film/{slug}/activity/"}
    if slug:
        return {"url": f"https://letterboxd.com/film/{slug}/", "sem_usuario": not usuario}
    return {"url": f.get("uri") or (f"https://letterboxd.com/tmdb/{tmdb_id}/" if tmdb_id.isdigit() else ""), "sem_usuario": not usuario}


def corrigir(k, uri, tmdb_id):
    """Guarda o filme certo do TMDB para um filme do Letterboxd; tmdb vazio desfaz a correção."""
    corr = b.ler_json(CORRECOES, {})
    for x in (uri, k):
        corr.pop(x, None)
    tmdb_id = str(tmdb_id or "")
    if tmdb_id:
        info = _info_tmdb(tmdb_id, fonte="manual")
        if not info:
            raise RuntimeError(t("lb.e_sem_tmdb_filme"))
        corr[uri or k] = info
    b.gravar_json(CORRECOES, corr)
    return {"ok": True}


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
                if any(k not in cache or _refazer(cache[k]) for k in e["filmes"]):
                    resolver_em_segundo_plano()
                    e["resolvendo"] = dict(_resolvendo, ativo=True)
            return e
        if a == "importar":
            import base64
            return importar_zip(base64.b64decode(str(d.get("arquivo") or "").split(",", 1)[-1]))
        if a == "apagar":
            return apagar()
        if a == "corrigir":
            return corrigir(d.get("k") or "", d.get("uri") or "", d.get("tmdb"))
        if a == "atividade":
            return atividade(d.get("filme") or {})
        if a == "ficha":
            return ficha(d.get("tmdb"))
    except RuntimeError as e:
        return {"ok": False, "erro": str(e)}
    return {"ok": False, "erro": t("plex.e_pedido")}
