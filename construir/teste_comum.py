"""Peças comuns aos testes do app pronto (testar_mac.py e testar_windows.py), que rodam no GitHub Actions.

Os resultados viram anotações visíveis na página da execução.
"""
import json
import os
import subprocess
import sys
import time
import traceback
import urllib.request
from pathlib import Path

AMB = dict(os.environ)  # cada teste completa com a porta e a pasta de dados que usa
FRASE = "Good evening. Welcome to the cinema. The movie starts in ten minutes. Please find your seat and turn off your phone."
falhou, passou = [], []


def anota(nivel, titulo, texto):
    texto = str(texto)[-3000:].replace("%", "%25").replace("\r", "").replace("\n", "%0A")
    print(f"::{nivel} title={titulo}::{texto}", flush=True)


def teste(nome, essencial=True):
    def deco(f):
        t = time.time()
        try:
            r = f()
            passou.append(f"ok - {nome} ({time.time() - t:.0f}s): {str(r if r is not None else '')[-700:]}")
            print(passou[-1], flush=True)
        except BaseException as e:
            anota("error" if essencial else "warning", f"FALHOU - {nome}", f"{type(e).__name__}: {e}\n{traceback.format_exc()[-700:]}")
            if essencial:
                falhou.append(nome)
        return f
    return deco


def roda(*cmd, timeout=900, env=None):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, env={**AMB, **(env or {})})
    if r.returncode:
        raise RuntimeError(f"código {r.returncode}: {(r.stdout + r.stderr)[-1800:]}")
    return r.stdout + r.stderr


def api(rota, dados=None, timeout=60):
    q = urllib.request.Request(f"http://127.0.0.1:{AMB.get('CENTRAL_PORTA') or 8765}{rota}", data=json.dumps(dados).encode() if dados is not None else None,
                               headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(q, timeout=timeout) as r:
        return json.loads(r.read().decode())


def espera_tarefa(i, limite):
    fim = time.time() + limite
    while time.time() < fim:
        j = next(x for x in api("/api/estado?log=" + i)["jobs"] if x["id"] == i)
        if j["status"] not in ("fila", "rodando", "cancelando"):
            if j["status"] != "ok":
                raise RuntimeError(f"{j['status']}: {j['detalhe']}\n" + "\n".join(j["log"][-15:]))
            return j
        time.sleep(1)
    raise TimeoutError(f"passou de {limite}s: {j['detalhe']}\n" + "\n".join(j["log"][-10:]))


def palavras_certas(srt):
    t = Path(srt).read_text(encoding="utf-8").lower()
    achadas = [p for p in ("evening", "cinema", "movie", "minutes", "seat", "phone") if p in t]
    if len(achadas) < 4:
        raise RuntimeError(f"transcrição errada: {t[:400]}")
    return f"{len(achadas)} de 6 palavras; {t.count('-->')} falas"


def resultado():
    for i in range(0, len(passou), 4):  # o GitHub mostra no máximo 10 anotações por etapa
        anota("notice", f"O que passou ({i // 4 + 1})", "\n".join(passou[i:i + 4]))
    if falhou:
        anota("error", "Resultado", "Falhou: " + ", ".join(falhou))
        sys.exit(1)
    anota("notice", "Resultado", "Tudo o que é essencial passou")
