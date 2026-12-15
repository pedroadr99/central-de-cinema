"""Confere os textos por idioma (web/i18n/*.json). Roda em qualquer PC, sem instalar nada.

Uso: python construir/testar_textos.py
- pt.json e en.json têm as mesmas chaves e os mesmos {campos} em cada texto;
- toda chave escrita no código (t('...'), T('...'), window.t('...')) existe no pt.json;
- não sobrou texto em português escrito direto nas telas principais.
"""
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
I18N = RAIZ / "web/i18n"
CAMPO = re.compile(r"\{[a-z_0-9]+\}")
# Textos em português que ficam de propósito: nomes de pastas, o easter egg do tema Swan,
# a escolha do idioma (bilíngue) e o que o servidor lê na saída dos programas.
PERMITIDOS = {"Vídeos", "Legendas", "Torrents", "System Failure", "Português", "Configurações", "Věra Chytilová"}
ACENTO = re.compile(r"[ãõçáéíóúâêôàÃÕÇÁÉÍÓÚÂÊÔ]")
erros = []
sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def carrega(nome):
    return json.loads((I18N / nome).read_text(encoding="utf-8"))


pt, en = carrega("pt.json"), carrega("en.json")
for k in sorted(set(pt) ^ set(en)):
    erros.append(f"chave só em {'pt' if k in pt else 'en'}.json: {k}")
for k in set(pt) & set(en):
    if sorted(set(CAMPO.findall(pt[k]))) != sorted(set(CAMPO.findall(en[k]))):
        erros.append(f"campos diferentes em {k}: {CAMPO.findall(pt[k])} x {CAMPO.findall(en[k])}")
    if not en[k].strip() and pt[k].strip():
        erros.append(f"texto vazio no en.json: {k}")

# Chaves usadas no código
USO = re.compile(r"""(?<![\w.])(?:window\.t|T|t)\(\s*(['"])([a-z][\w.-]*)\1""")
arquivos = list(RAIZ.glob("*.py")) + list((RAIZ / "web").glob("*.js")) + [RAIZ / "interface.html"]
for arq in arquivos:
    texto = arq.read_text(encoding="utf-8")
    for m in USO.finditer(texto):
        chave = m.group(2)
        if "." in chave and not chave.endswith((".", "_")) and chave not in pt:  # prefixos (T("bst." + s)) ficam de fora
            erros.append(f"{arq.name}: chave inexistente {chave}")
    if arq.name == "interface.html":
        for m in re.finditer(r"\{\{@?([\w.-]+)\}\}", texto):
            if m.group(1) not in pt:
                erros.append(f"interface.html: chave inexistente {m.group(1)}")


def sem_comentarios_js(s):
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return re.sub(r"(?m)^\s*//.*$|(?<=[;{},)])\s*//[^\n'\"`]*$", "", s)


# Texto em português escrito direto nas telas
TELAS = ["extra.js", "tutorial.js", "assistente.js", "ingrid.js", "redesign.js"]
for nome in TELAS:
    s = sem_comentarios_js((RAIZ / "web" / nome).read_text(encoding="utf-8"))
    for m in re.finditer(r"'([^'\n]*)'|\"([^\"\n]*)\"|`([^`]*)`", s):
        lit = next(g for g in m.groups() if g is not None)
        if ACENTO.search(lit) and lit.strip() not in PERMITIDOS:
            linha = s[: m.start()].count("\n") + 1
            erros.append(f"web/{nome} (~linha {linha}): texto fixo {lit[:60]!r}")
html = (RAIZ / "interface.html").read_text(encoding="utf-8")
html = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", "", html, flags=re.S)
for m in re.finditer(r">([^<>{}]+)<", html):
    if ACENTO.search(m.group(1)) and m.group(1).strip() not in PERMITIDOS:
        erros.append(f"interface.html: texto fixo {m.group(1).strip()[:60]!r}")

if erros:
    print("\n".join(erros))
    sys.exit(f"{len(erros)} problema(s) nos textos.")
print(f"Textos ok: {len(pt)} chaves em pt.json e en.json.")
