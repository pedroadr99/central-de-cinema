"""Aba Plex: conversa com o Plex Media Server deste computador pela API dele (http://127.0.0.1:32400).

Login uma vez pelo código do plex.tv (o app nunca vê a senha): o token fica guardado criptografado na config local.
Daqui saem: o estado da conexão, as bibliotecas de filmes (atualizar a varredura, filmes organizados que o Plex
ainda não viu), as coleções (criar, renomear, apagar, pôr e tirar filmes, trocar a capa, mostrar na tela inicial)
e a atualização automática depois de organizar um filme ou terminar uma legenda.
"""
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

import biblioteca as b
from textos import t

PLEX_TV = "https://plex.tv/api/v2"
PRODUTO = "Kinoglaz"
DOWNLOAD = "https://www.plex.tv/media-server-downloads/"
BANDEIRAS = b.DADOS / "bandeiras"
# o Plex local é chamado sem proxy: um proxy do sistema pode desviar até o 127.0.0.1
_SEM_PROXY = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class ErroPlex(RuntimeError):
    pass


# ------------------------------------------------------------------ configuração e chamadas
def cliente_id():
    c = b.config()
    if not c.get("plex_cliente"):
        c["plex_cliente"] = "kinoglaz-" + uuid.uuid4().hex
        b.salvar_config(c)
    return c["plex_cliente"]


def url_servidor():
    return (os.environ.get("KINOGLAZ_PLEX_URL") or b.config().get("plex_url") or "http://127.0.0.1:32400").rstrip("/")


def token():
    return b.revelar(b.config().get("segredos", {}).get("plex", ""))


def guardar_token(tk):
    c = b.config()
    c.setdefault("segredos", {})
    if tk:
        c["segredos"]["plex"] = b.proteger(tk)
    else:
        c["segredos"].pop("plex", None)
    b.salvar_config(c)


def cabecalhos(com_token=True):
    h = {"Accept": "application/json", "X-Plex-Product": PRODUTO, "X-Plex-Client-Identifier": cliente_id(),
         "X-Plex-Version": "1.4", "X-Plex-Device-Name": PRODUTO}
    if com_token and token():
        h["X-Plex-Token"] = token()
    return h


def chamar(metodo, caminho, params=None, corpo=None, tipo=None, base=None, com_token=True, timeout=20):
    url = (base or url_servidor()) + caminho
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params, doseq=True)
    h = cabecalhos(com_token)
    if tipo:
        h["Content-Type"] = tipo
    req = urllib.request.Request(url, data=corpo, method=metodo, headers=h)
    abrir = urllib.request.urlopen if base else _SEM_PROXY.open  # plex.tv segue o proxy do sistema; o Plex local, não
    try:
        with abrir(req, timeout=timeout) as r:
            dados = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 401:
            raise ErroPlex(t("plex.e_token")) from e
        raise ErroPlex(t("plex.e_http", codigo=e.code)) from e
    except (urllib.error.URLError, OSError) as e:
        raise ErroPlex(t("plex.e_offline")) from e
    if not dados:
        return {}
    try:
        return json.loads(dados.decode("utf-8"))
    except ValueError:
        return {}


def mc(d):
    return (d or {}).get("MediaContainer") or {}


# ------------------------------------------------------------------ conexão
def estado():
    out = {"url": url_servidor(), "download": DOWNLOAD, "auto": b.config().get("plex_auto", True), "titulos": b.config().get("plex_titulos") or "plex",
           "alcancavel": False, "conectado": False, "tem_token": bool(token())}
    try:
        ident = mc(chamar("GET", "/identity", com_token=False, timeout=8))
        out.update(alcancavel=True, versao=ident.get("version", ""), maquina=ident.get("machineIdentifier", ""))
    except ErroPlex as e:
        if "401" in str(e) or t("plex.e_token") == str(e):  # respondeu, só pediu permissão: está lá
            out["alcancavel"] = True
        else:
            out["instalado"] = bool(programa())
            return out
    if token():
        try:
            d = mc(chamar("GET", "/", timeout=6))
            out.update(conectado=True, nome=d.get("friendlyName", ""))
        except ErroPlex as e:
            out["erro"] = str(e)
    return out


def _registro(chave, valor=None, raiz="HKCU"):
    try:
        import winreg
        r = winreg.HKEY_CURRENT_USER if raiz == "HKCU" else winreg.HKEY_LOCAL_MACHINE
        with winreg.OpenKey(r, chave) as k:
            if valor is not None:
                return str(winreg.QueryValueEx(k, valor)[0])
            out, i = [], 0
            while True:
                try:
                    out.append(winreg.EnumKey(k, i)); i += 1
                except OSError:
                    return out
    except (ImportError, OSError):
        return None


def programa():
    """Onde está o Plex Media Server: pasta padrão, inicialização do Windows, desinstalação ou a pasta Aplicativos do Cinema."""
    cands = [r"%ProgramFiles%\Plex\Plex Media Server\Plex Media Server.exe", r"%ProgramFiles(x86)%\Plex\Plex Media Server\Plex Media Server.exe",
             r"%LOCALAPPDATA%\Programs\Plex\Plex Media Server\Plex Media Server.exe", "/Applications/Plex Media Server.app"]
    if os.name == "nt":
        run = _registro(r"Software\Microsoft\Windows\CurrentVersion\Run", "Plex Media Server")
        if run:
            cands.insert(0, run.strip().split('" ')[0].strip('"'))
        for raiz in ("HKCU", "HKLM"):
            for base in (r"Software\Microsoft\Windows\CurrentVersion\Uninstall", r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"):
                for sub in _registro(base, raiz=raiz) or []:
                    if _registro(f"{base}\\{sub}", "DisplayName", raiz) != "Plex Media Server":
                        continue
                    pasta = _registro(f"{base}\\{sub}", "InstallLocation", raiz)
                    if pasta:
                        cands.append(str(Path(pasta) / "Plex Media Server.exe"))
        import caminhos
        pastas = [caminhos.CENTRAL.parent] + ([caminhos.pasta_antiga().parent] if caminhos.pasta_antiga() else [])
        for pasta in pastas:  # instalação portátil ao lado do Kinoglaz e o atalho antigo da lista Abrir
            cands.append(str(pasta / "Aplicativos" / "Plex Media Server" / "Plex Media Server.exe"))
            lnk = pasta / "Abrir Plex Media Server.lnk"
            if lnk.exists():
                cands.append(str(lnk))
    for p in cands:
        p = Path(os.path.expandvars(p))
        if p.exists():
            return p
    return None


def abrir_programa():
    """Abre o Plex Media Server que está instalado mas parado."""
    import subprocess
    p = programa()
    if not p:
        return {"ok": False, "erro": t("plex.e_sem_programa")}
    if str(p).endswith(".app"):
        subprocess.Popen(["open", "-a", str(p)])
    elif p.suffix.lower() == ".lnk":
        os.startfile(str(p))
    else:
        subprocess.Popen([str(p)], cwd=str(p.parent), creationflags=0x00000008 | 0x00000200)  # DETACHED_PROCESS | NEW_PROCESS_GROUP
    return {"ok": True}


_pin = {}


def login_inicio():
    """Pede um código de 4 letras ao plex.tv; a pessoa digita em plex.tv/link (já logada na conta dela)."""
    d = chamar("POST", "/pins", {"strong": "false"}, base=PLEX_TV, com_token=False)
    _pin.update(id=d.get("id"), code=d.get("code"), ate=time.time() + 15 * 60)
    return {"codigo": d.get("code", ""), "link": "https://plex.tv/link"}


def login_checar():
    if not _pin.get("id"):
        return {"ok": False, "erro": t("plex.e_sem_codigo")}
    if time.time() > _pin.get("ate", 0):
        _pin.clear()
        return {"ok": False, "expirou": True, "erro": t("plex.e_expirou")}
    d = chamar("GET", f"/pins/{_pin['id']}", base=PLEX_TV, com_token=False)
    tk = d.get("authToken")
    if not tk:
        return {"ok": False, "esperando": True}
    guardar_token(tk)
    _pin.clear()
    return {"ok": True, "estado": estado()}


def desconectar():
    guardar_token("")
    return {"ok": True}


# ------------------------------------------------------------------ bibliotecas
def secoes():
    out = []
    for s in mc(chamar("GET", "/library/sections")).get("Directory") or []:
        if s.get("type") != "movie":
            continue
        sid = s["key"]
        total = mc(chamar("GET", f"/library/sections/{sid}/all", {"type": 1, "X-Plex-Container-Start": 0, "X-Plex-Container-Size": 0}))
        pastas = [x.get("path", "") for x in s.get("Location") or []]
        varrida = int(s.get("scannedAt") or s.get("updatedAt") or 0)
        out.append({"id": sid, "titulo": s.get("title", ""), "pastas": pastas, "filmes": total.get("totalSize", total.get("size", 0)),
                    "varrida": varrida, "atualizando": bool(s.get("refreshing")), "nao_vistos": nao_vistos(pastas, varrida)})
    return {"secoes": out}


def _dentro(caminho, pastas):
    c = os.path.normcase(os.path.normpath(caminho))
    return any(c.startswith(os.path.normcase(os.path.normpath(p)) + os.sep) for p in pastas if p)


def nao_vistos(pastas, varrida):
    """Filmes que o Organizar pôs nas pastas desta biblioteca depois da última varredura do Plex."""
    import organizador
    n = 0
    for lote in b.ler_json(organizador.HIST, []):
        if lote.get("desfeito") or lote.get("quando", 0) <= varrida:
            continue
        for op in lote.get("ops") or []:
            para = op.get("para") or ""
            if _dentro(para, pastas) and Path(para).suffix.lower() in b.EXT_VIDEO:
                n += 1
    return n


def atualizar(sid=None, caminho=None):
    if sid:
        chamar("GET", f"/library/sections/{sid}/refresh", {"path": caminho} if caminho else None)
    else:
        for s in mc(chamar("GET", "/library/sections")).get("Directory") or []:
            if s.get("type") == "movie":
                chamar("GET", f"/library/sections/{s['key']}/refresh")
    return {"ok": True}


def atualizar_pasta(caminho):
    """Depois de organizar ou legendar: varre só a pasta do filme, na biblioteca do Plex que a contém."""
    if not token() or not b.config().get("plex_auto", True):
        return False
    pasta = str(Path(caminho).parent if Path(caminho).suffix else Path(caminho))
    for s in mc(chamar("GET", "/library/sections", timeout=6)).get("Directory") or []:
        if s.get("type") == "movie" and _dentro(pasta, [x.get("path", "") for x in s.get("Location") or []]):
            chamar("GET", f"/library/sections/{s['key']}/refresh", {"path": pasta}, timeout=6)
            return True
    return False


def avisar_em_segundo_plano(caminhos):
    """Chamado pelo Organizar e pelas legendas: não atrasa a tarefa nem falha por causa do Plex."""
    caminhos = [str(c) for c in caminhos if c]
    if not caminhos:
        return

    def vai():
        for c in dict.fromkeys(str(Path(x).parent) for x in caminhos):
            try:
                atualizar_pasta(c)
            except Exception:
                pass
    threading.Thread(target=vai, daemon=True).start()


# ------------------------------------------------------------------ coleções
def maquina():
    return mc(chamar("GET", "/identity", com_token=False)).get("machineIdentifier", "")


def uri_itens(ids):
    return f"server://{maquina()}/com.plexapp.plugins.library/library/metadata/{','.join(str(i) for i in ids)}"


def foto(caminho):
    return f"/api/plex/imagem?c={urllib.parse.quote(caminho)}" if caminho else ""


def colecoes(sid):
    d = mc(chamar("GET", f"/library/sections/{sid}/collections", {"includeCollections": 1}))
    promovidas = promocoes(sid)
    escolhidos = b.config().get("plex_paises") or {}
    return {"colecoes": [{"id": c["ratingKey"], "titulo": c.get("title", ""), "n": int(c.get("childCount") or 0), "capa": foto(c.get("thumb")),
                          "inteligente": str(c.get("smart", "0")) == "1", "inicio": promovidas.get(str(c["ratingKey"]), False),
                          "pais": escolhidos.get(str(c["ratingKey"]), "")}
                         for c in d.get("Metadata") or []]}


def escolher_pais(cid, codigo):
    """País de uma coleção cujo nome não bate com nenhum país (ex.: "Copa 1970 - Brasil"). "-" = não é de país."""
    c = b.config()
    p = dict(c.get("plex_paises") or {})
    if codigo:
        p[str(cid)] = str(codigo).upper()[:3] if codigo != "-" else "-"
    else:
        p.pop(str(cid), None)
    c["plex_paises"] = p
    b.salvar_config(c)
    return {"ok": True}


def _titulos():
    """Como o título dos filmes aparece nas coleções: como no Plex, como na biblioteca do Kinoglaz ou o original."""
    modo = b.config().get("plex_titulos") or "plex"
    if modo == "plex":
        return modo, {}
    return modo, {str(f["tmdb"]): f for f in b.cache_biblioteca().get("filmes") or [] if f.get("tmdb")}


def filme_publico(m, modo="plex", por_tmdb=None):
    titulo = m.get("title", "")
    if modo != "plex" and por_tmdb:
        tmdb = next((g["id"][7:] for g in m.get("Guid") or [] if str(g.get("id", "")).startswith("tmdb://")), "")
        f = por_tmdb.get(tmdb)
        if f:
            titulo = (f.get("titulo_original") or f["titulo"]) if modo == "original" else \
                b.titulo_exibir(f, b.config().get("idioma_titulos") or "en")
        elif modo == "original" and m.get("originalTitle"):
            titulo = m["originalTitle"]
    return {"id": m["ratingKey"], "titulo": titulo, "titulo_plex": m.get("title", ""), "ano": m.get("year", ""), "capa": foto(m.get("thumb")),
            "paises": [x.get("tag", "") for x in m.get("Country") or []]}


def colecao_itens(cid):
    modo, por_tmdb = _titulos()
    d = mc(chamar("GET", f"/library/collections/{cid}/children", {"includeGuids": 1}))
    return {"filmes": [filme_publico(m, modo, por_tmdb) for m in d.get("Metadata") or []]}


def filmes_secao(sid, busca=""):
    modo, por_tmdb = _titulos()
    p = {"type": 1, "includeGuids": 1}
    if busca:
        p["title"] = busca
    d = mc(chamar("GET", f"/library/sections/{sid}/all", p))
    return {"filmes": [filme_publico(m, modo, por_tmdb) for m in (d.get("Metadata") or [])[:400]]}


def filtros(sid):
    """Valores para as regras das coleções automáticas: países, diretores, gêneros e décadas da biblioteca."""
    out = {}
    for campo in ("country", "director", "genre", "decade"):
        d = mc(chamar("GET", f"/library/sections/{sid}/{campo}"))
        out[campo] = [{"id": x.get("key"), "nome": x.get("title", "")} for x in d.get("Directory") or []]
    return out


def criar_colecao(sid, titulo, ids=None, regra=None):
    titulo = str(titulo or "").strip()
    if not titulo:
        raise ErroPlex(t("plex.e_titulo"))
    p = {"type": 1, "title": titulo, "sectionId": sid}
    if regra:  # coleção automática: o Plex mantém a lista sozinho pela regra
        campo, valor = regra.get("campo"), regra.get("valor")
        if campo not in ("country", "director", "genre", "decade") or not valor:
            raise ErroPlex(t("plex.e_regra"))
        filtro = urllib.parse.urlencode({"type": 1, campo: valor})
        p.update(smart=1, uri=f"server://{maquina()}/com.plexapp.plugins.library/library/sections/{sid}/all?{filtro}")
    else:
        p.update(smart=0)
        if ids:
            p["uri"] = uri_itens(ids)
    d = mc(chamar("POST", "/library/collections", p))
    novo = (d.get("Metadata") or [{}])[0]
    return {"ok": True, "id": novo.get("ratingKey", "")}


def renomear(cid, titulo):
    titulo = str(titulo or "").strip()
    if not titulo:
        raise ErroPlex(t("plex.e_titulo"))
    chamar("PUT", f"/library/metadata/{cid}", {"type": 18, "title.value": titulo, "title.locked": 1})
    return {"ok": True}


def apagar(cid):
    chamar("DELETE", f"/library/collections/{cid}")
    return {"ok": True}


def adicionar(cid, ids):
    chamar("PUT", f"/library/collections/{cid}/items", {"uri": uri_itens(ids)})
    return {"ok": True}


def tirar(cid, item):
    chamar("DELETE", f"/library/collections/{cid}/items/{item}")
    return {"ok": True}


def capa(cid, dados=None, url=None, de_filme=None):
    """Troca a capa: bytes de uma imagem, um link, ou o pôster de um filme (copiado do próprio Plex)."""
    if de_filme:
        m = (mc(chamar("GET", f"/library/metadata/{de_filme}")).get("Metadata") or [{}])[0]
        if not m.get("thumb"):
            raise ErroPlex(t("plex.e_sem_poster"))
        dados = imagem(m["thumb"])[0]
    if url:
        chamar("POST", f"/library/metadata/{cid}/posters", {"url": url})
    elif dados:
        chamar("POST", f"/library/metadata/{cid}/posters", corpo=dados, tipo="image/jpeg")
    else:
        raise ErroPlex(t("plex.e_sem_imagem"))
    return {"ok": True}


def imagem(caminho, largura=360):
    """Pôster vindo do Plex, redimensionado por ele (o token não vai para a página)."""
    if not caminho.startswith("/"):
        raise ErroPlex(t("plex.e_sem_imagem"))
    url = url_servidor() + "/photo/:/transcode?" + urllib.parse.urlencode(
        {"url": caminho, "width": largura, "height": largura * 3 // 2, "minSize": 1, "upscale": 1})
    req = urllib.request.Request(url, headers=cabecalhos())
    try:
        with _SEM_PROXY.open(req, timeout=20) as r:
            return r.read(), r.headers.get("Content-Type", "image/jpeg")
    except (urllib.error.URLError, OSError) as e:
        raise ErroPlex(t("plex.e_offline")) from e


HISTORICAS = __import__("caminhos").CENTRAL / "web" / "bandeiras"  # URSS, Iugoslávia...: vêm no app (Wikimedia Commons)


def bandeira(codigo):
    """Bandeira do país (PNG, de flagcdn.com), guardada depois da primeira vez. A página monta a capa 2:3 com ela."""
    codigo = "".join(ch for ch in str(codigo).lower() if ch.isalpha())[:2]
    if len(codigo) != 2:
        raise ErroPlex(t("plex.e_sem_imagem"))
    if (HISTORICAS / f"{codigo}.png").exists():
        return (HISTORICAS / f"{codigo}.png").read_bytes()
    BANDEIRAS.mkdir(parents=True, exist_ok=True)
    arq = BANDEIRAS / f"{codigo}.png"
    if not arq.exists():
        req = urllib.request.Request(f"https://flagcdn.com/w640/{codigo}.png", headers={"User-Agent": b.UA})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                arq.write_bytes(r.read())
        except (urllib.error.URLError, OSError) as e:
            raise ErroPlex(t("plex.e_bandeira")) from e
    return arq.read_bytes()


# ------------------------------------------------------------------ tela inicial (hubs)
def promocoes(sid):
    try:
        d = mc(chamar("GET", f"/hubs/sections/{sid}/manage"))
    except ErroPlex:
        return {}
    out = {}
    for h in d.get("Hub") or []:
        idf = str(h.get("identifier", ""))
        if idf.startswith("custom.collection."):
            cid = idf.split(".")[-1]
            out[cid] = bool(h.get("promotedToOwnHome") or h.get("promotedToRecommended"))
    return out


def tela_inicial(sid, cid, ligar):
    v = 1 if ligar else 0
    ja = str(cid) in promocoes(sid)
    if ja:
        chamar("PUT", f"/hubs/sections/{sid}/manage/custom.collection.{sid}.{cid}",
               {"promotedToRecommended": v, "promotedToOwnHome": v, "promotedToSharedHome": 0})
    elif ligar:
        chamar("POST", f"/hubs/sections/{sid}/manage",
               {"metadataItemId": cid, "promotedToRecommended": 1, "promotedToOwnHome": 1, "promotedToSharedHome": 0})
    return {"ok": True}


# ------------------------------------------------------------------ entrada da API
def acao(d):
    a = d.get("acao")
    try:
        if a == "estado":
            return estado()
        if a == "abrir_programa":
            return abrir_programa()
        if a == "login":
            return login_inicio()
        if a == "login_checar":
            return login_checar()
        if a == "desconectar":
            return desconectar()
        if a == "pais_colecao":
            return escolher_pais(d["colecao"], d.get("pais") or "")
        if a == "titulos":
            c = b.config()
            c["plex_titulos"] = d.get("valor") if d.get("valor") in ("plex", "kinoglaz", "original") else "plex"
            b.salvar_config(c)
            return {"ok": True}
        if a == "auto":
            c = b.config()
            c["plex_auto"] = bool(d.get("valor"))
            b.salvar_config(c)
            return {"ok": True}
        if a == "secoes":
            return secoes()
        if a == "atualizar":
            return atualizar(d.get("secao"))
        if a == "colecoes":
            return colecoes(d["secao"])
        if a == "itens":
            return colecao_itens(d["colecao"])
        if a == "filmes":
            return filmes_secao(d["secao"], d.get("busca", ""))
        if a == "filtros":
            return filtros(d["secao"])
        if a == "criar":
            return criar_colecao(d["secao"], d.get("titulo"), d.get("filmes"), d.get("regra"))
        if a == "renomear":
            return renomear(d["colecao"], d.get("titulo"))
        if a == "apagar":
            return apagar(d["colecao"])
        if a == "adicionar":
            return adicionar(d["colecao"], d.get("filmes") or [])
        if a == "tirar":
            return tirar(d["colecao"], d["filme"])
        if a == "capa":
            import base64
            dados = base64.b64decode(d["imagem"].split(",", 1)[-1]) if d.get("imagem") else None
            return capa(d["colecao"], dados=dados, url=d.get("url"), de_filme=d.get("filme"))
        if a == "inicio":
            return tela_inicial(d["secao"], d["colecao"], d.get("valor"))
    except ErroPlex as e:
        return {"ok": False, "erro": str(e)}
    except KeyError:
        return {"ok": False, "erro": t("plex.e_pedido")}
    return {"ok": False, "erro": t("plex.e_pedido")}
