"""Confere o Quero ver com os dados de uma pasta (CENTRAL_DADOS): cada filme do Letterboxd tem que abrir a ficha certa.

Uso: CENTRAL_DADOS=saida/teste-lb3 python construir/testar_quero_ver.py
- "já tenho" só quando o filme da Biblioteca tem o mesmo código do TMDB (ou um dos dois não tem código e o nome bate);
- nenhum casamento por título vazio (títulos só em outro alfabeto);
- o cartão de quem já tenho usa o título e o pôster da Biblioteca (os mesmos da ficha que abre);
- o cartão de quem não tenho segue o idioma de títulos e de pôsteres das Configurações, e a ficha usa os mesmos.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import biblioteca as b  # noqa: E402
import letterboxd as L  # noqa: E402


def main():
    e = L.estado()
    if not e.get("importado"):
        print("Nada importado nesta pasta.")
        return 1
    c = b.config()
    idioma = c.get("idioma_titulos") or "en"
    bib = {f["id"]: f for f in b.biblioteca_publica()["filmes"]}
    cache = b.ler_json(L.CACHE_TMDB, {})
    erros, conferir, sem = [], [], []
    for k, f in e["filmes"].items():
        rot = f"{f['nome']} ({f['ano']})"
        if not L.norm(f["nome"]):
            erros.append(f"{rot}: nome vazio depois de normalizar")
        if f["tenho"]:
            m = bib.get(f["tenho"])
            if not m:
                erros.append(f"{rot}: 'já tenho' aponta para um filme que não existe")
                continue
            if f["tmdb"] and m.get("tmdb") and str(m["tmdb"]) != f["tmdb"]:
                erros.append(f"{rot}: abre {m.get('titulo')} ({m.get('ano')}), outro filme no TMDB")
            if f["titulo"] != m.get("titulo_exibir") or f["poster_url"] != (m.get("poster_url") or ""):
                erros.append(f"{rot}: cartão com título/pôster diferente da ficha da Biblioteca")
        else:
            info = cache.get(k) or {}
            if idioma == "en" and f["titulo"] != f["nome"]:
                erros.append(f"{rot}: título em inglês deveria ser o do Letterboxd, veio '{f['titulo']}'")
            if f["tmdb"] and not f["poster_url"] and (info.get("poster") or (info.get("posters") or {}).get("original")):
                erros.append(f"{rot}: tem pôster no TMDB mas o cartão ficou sem")
        if f.get("conferir"):
            conferir.append(rot)
        if not f["tmdb"]:
            sem.append(rot)
    print(f"{len(e['filmes'])} filmes, {sum(1 for f in e['filmes'].values() if f['tenho'])} já na Biblioteca.")
    print(f"Achados pela página do Letterboxd: {sum(1 for x in cache.values() if isinstance(x, dict) and x.get('fonte') == 'letterboxd')}")
    if conferir:
        print("Achados só pelo título (conferir):", "; ".join(conferir))
    if sem:
        print("Sem filme no TMDB:", "; ".join(sem))
    for x in erros:
        print("ERRO:", x)
    print("Quero ver ok." if not erros else f"{len(erros)} erro(s).")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main())
