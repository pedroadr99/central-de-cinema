"""Textos que aparecem na tela, em cada idioma do app (web/i18n/pt.json e en.json).

t("chave", var=valor) devolve o texto no idioma escolhido em Configurações (config "idioma_app"),
com {var} trocado pelo valor. Se faltar a chave nesse idioma, usa o português; se faltar também, a própria chave.
Uma chave pode ter a variante "<chave>@mac", usada no Mac no lugar da original.
Os mesmos arquivos servem à interface (web/i18n.js). As tarefas que rodam em outro processo recebem o idioma
pela variável KINOGLAZ_IDIOMA.
"""
import json
import os
import re
import sys

from caminhos import CENTRAL, DADOS

IDIOMAS = ("pt", "en")
PADRAO = "pt"
PASTA = CENTRAL / "web" / "i18n"
_textos = {}
_config = {"mtime": None, "idioma": PADRAO}
_VAR = re.compile(r"\{(\w+)\}")


def textos(idioma):
    """O dicionário de um idioma (lido uma vez)."""
    if idioma not in _textos:
        try:
            _textos[idioma] = json.loads((PASTA / f"{idioma}.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            _textos[idioma] = {}
    return _textos[idioma]


def idioma():
    """Idioma do app: o da variável KINOGLAZ_IDIOMA (tarefas da fila) ou o de Configurações."""
    v = os.environ.get("KINOGLAZ_IDIOMA")
    if v in IDIOMAS:
        return v
    arq = DADOS / "config.json"
    try:
        mtime = arq.stat().st_mtime
    except OSError:
        return PADRAO
    if mtime != _config["mtime"]:
        try:
            v = json.loads(arq.read_text(encoding="utf-8")).get("idioma_app")
        except (OSError, ValueError):
            v = None
        _config.update(mtime=mtime, idioma=v if v in IDIOMAS else PADRAO)
    return _config["idioma"]


def preencher(texto, vars):
    return _VAR.sub(lambda m: str(vars[m[1]]) if m[1] in vars else m[0], texto) if vars else texto


MAC = sys.platform == "darwin"


def t(chave, **vars):
    """No Mac vale primeiro a versão "<chave>@mac", quando existe (Finder no lugar do Explorer etc.)."""
    for k in ((chave + "@mac", chave) if MAC else (chave,)):
        texto = textos(idioma()).get(k)
        if texto is None:
            texto = textos(PADRAO).get(k)
        if texto is not None:
            return preencher(texto, vars)
    return chave
