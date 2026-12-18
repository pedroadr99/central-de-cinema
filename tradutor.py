"""Tradução de legendas .srt por outros motores além do DeepL.

Motores:
  claude_cli  - Claude pela assinatura (Claude Code no modo "claude -p")
  codex_cli   - ChatGPT pela assinatura (Codex no modo "codex exec")
  claude_api  - API paga da Anthropic (chave em Configurações)
  openai_api  - API paga da OpenAI (chave em Configurações)
  azure       - Microsoft Azure Translator (plano F0 grátis: chave + região)

Mantém o método dos blocos numerados: só o texto de cada fala vai para o tradutor, com o
número dela; os tempos ficam aqui e são remontados no final, então nunca saem do lugar.
Uso: tradutor.py entrada.srt PT-BR saida.srt --motor claude_cli [--source RU] [--bloco N] [--dry-run]
"""
import argparse
import glob
import html
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import biblioteca as bib  # noqa: E402  (segredos, configuração e leitura de texto)
from textos import t  # noqa: E402

NO_WINDOW = 0x08000000 if os.name == "nt" else 0
SFX_RE = re.compile(r"^\s*(\[[^\]]+\]|\([^)]+\)|[♪#]+)\s*$")
TEMPO_RE = re.compile(r"^\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}")
BLOCO_PADRAO = {"claude_cli": 300, "codex_cli": 300, "claude_api": 400, "openai_api": 400, "azure": 80}
NOMES = {"claude_cli": "Claude (assinatura)", "codex_cli": "ChatGPT (assinatura)", "claude_api": "Claude (API)",
         "openai_api": "OpenAI (API)", "azure": "Azure Translator"}
DESTINO_NOME = {"PT-BR": "português do Brasil", "PT-PT": "português de Portugal", "EN-US": "inglês americano",
                "EN-GB": "inglês britânico", "ES": "espanhol", "FR": "francês", "IT": "italiano", "DE": "alemão"}


# ------------------------------------------------------------------ SRT
def ler_srt(caminho):
    texto = bib.ler_texto(Path(caminho), 10 ** 9).replace("\r\n", "\n").replace("\r", "\n")
    itens = []
    for bloco in re.split(r"\n\s*\n", texto.strip("\n﻿")):
        linhas = bloco.strip("\n").split("\n")
        if len(linhas) < 2:
            continue
        i = 1 if TEMPO_RE.match(linhas[1].strip()) else 0 if TEMPO_RE.match(linhas[0].strip()) else -1
        if i < 0:
            continue
        itens.append({"n": len(itens) + 1, "tempo": linhas[i].strip(), "texto": "\n".join(linhas[i + 1:]).strip("\n")})
    return itens


def gravar_srt(caminho, itens):
    with open(caminho, "w", encoding="utf-8") as f:
        for k, it in enumerate(itens, 1):
            f.write(f"{k}\n{it['tempo']}\n{it['texto']}\n\n")


def blocos(lista, n):
    return [lista[i:i + n] for i in range(0, len(lista), n)]


# ------------------------------------------------------------------ IAs (mesmo formato para as quatro)
MARCA_RE = re.compile(r"^\s*\[\[(\d+)\]\]\s*$", re.M)


def instrucoes(origem, destino, titulo):
    alvo = DESTINO_NOME.get(destino.upper(), destino)
    de = f" do {bib.NOMES.get(bib.norm_idioma(origem), origem)}" if origem else ""
    return (
        f"Você é tradutor profissional de legendas de cinema. Traduza{de} para o {alvo} as falas do filme "
        f"“{titulo}”.\n"
        "Formato: cada fala começa com uma linha [[número]] e o texto vem nas linhas de baixo.\n"
        "Regras:\n"
        "1. Devolva TODAS as falas, na mesma ordem, cada uma com o mesmo marcador [[número]] da entrada. "
        "Nunca junte, divida, pule ou renumere falas, mesmo que uma frase continue na fala seguinte.\n"
        "2. Traduza só o texto. Mantenha as tags como <i>, </i>, <b>, {\\an8} exatamente onde estão.\n"
        "3. Mantenha a quebra de linha de cada fala (no máximo 2 linhas, cerca de 42 caracteres cada). "
        "Falas de dois personagens que começam com '-' continuam com '-'.\n"
        "4. Tradução natural e fluida, como legenda profissional: use o contexto das falas vizinhas, "
        "mantenha o tom (formal, gíria, palavrão), nomes próprios e trocadilhos com o melhor equivalente.\n"
        "5. Responda só com as falas no formato pedido, sem comentários, sem cercas de código.")


def montar_entrada(lote):
    return "\n".join(f"[[{it['n']}]]\n{it['texto']}" for it in lote)


def ler_saida(texto):
    texto = re.sub(r"^```[a-z]*\s*|\s*```\s*$", "", texto.strip())
    partes = MARCA_RE.split(texto)
    out = {}
    for i in range(1, len(partes) - 1, 2):
        out[int(partes[i])] = partes[i + 1].strip("\n").strip()
    return out


def exe_mais_novo(padrao):
    achados = sorted(glob.glob(padrao), key=os.path.getmtime, reverse=True)
    return achados[0] if achados else ""


def claude_exe():
    import shutil
    if os.name == "nt":
        return exe_mais_novo(os.path.expandvars(r"%LOCALAPPDATA%\Claude-Data\*\claude-code\*\*\claude.exe")) or \
            exe_mais_novo(os.path.expanduser(r"~\.local\bin\claude.exe")) or shutil.which("claude")
    # Mac: Claude Code que vem com o app do Claude, o instalador oficial (~/.local/bin) ou o Homebrew/npm
    return exe_mais_novo(os.path.expanduser("~/Library/Application Support/Claude/claude-code/*/claude")) or \
        exe_mais_novo(os.path.expanduser("~/.local/bin/claude")) or shutil.which("claude") or \
        exe_mais_novo("/opt/homebrew/bin/claude")


def codex_exe():
    import shutil
    if os.name == "nt":
        return exe_mais_novo(os.path.expandvars(r"%LOCALAPPDATA%\OpenAI\Codex\bin\*\codex.exe")) or shutil.which("codex")
    return exe_mais_novo("/Applications/Codex.app/Contents/Resources/codex") or shutil.which("codex") or \
        exe_mais_novo("/opt/homebrew/bin/codex")


def chamar_claude_cli(sistema, entrada, modelo, pasta_leitura=None, extras=()):
    """pasta_leitura: a IA trabalha nessa pasta e pode LER arquivos dela (e das pastas em extras), sem escrever nem
    rodar comandos (só Read, Glob e Grep). Sem pasta_leitura: nenhuma ferramenta, uma resposta só (traduções)."""
    exe = claude_exe()
    if not exe:
        raise RuntimeError(t("trad.sem_claude"))
    if pasta_leitura:
        cmd = [exe, "-p", "--output-format", "json", "--tools", "Read,Glob,Grep", "--allowedTools", "Read", "Glob", "Grep",
               "--max-turns", "12", "--no-session-persistence", "--system-prompt", sistema]
        for d in extras:
            cmd += ["--add-dir", str(d)]
    else:
        cmd = [exe, "-p", "--output-format", "json", "--tools", "", "--max-turns", "1",
               "--no-session-persistence", "--system-prompt", sistema]
    if modelo:
        cmd += ["--model", modelo]
    with tempfile.TemporaryDirectory() as pasta:
        r = subprocess.run(cmd, input=entrada.encode("utf-8"), capture_output=True, cwd=str(pasta_leitura or pasta),
                           timeout=1800, creationflags=NO_WINDOW)
    try:
        d = json.loads(r.stdout.decode("utf-8", "replace").strip().splitlines()[-1])
    except (ValueError, IndexError):
        raise RuntimeError(t("trad.claude_code_respondeu") + r.stderr.decode("utf-8", "replace")[-300:])
    if d.get("is_error"):
        msg = str(d.get("result") or "")
        if "authenticate" in msg.lower() or "login" in msg.lower() or "oauth" in msg.lower():
            raise RuntimeError(t("trad.claude_code_precisa_login"))
        if "limit" in msg.lower():
            raise RuntimeError(t("trad.limite_uso_assinatura_claude") + msg[:200])
        raise RuntimeError("Claude Code: " + msg[:300])
    return d.get("result") or ""


def chamar_codex_cli(sistema, entrada, modelo, pasta_leitura=None, extras=()):
    """pasta_leitura: o Codex trabalha nessa pasta (sandbox só de leitura: lê, não altera nada)."""
    exe = codex_exe()
    if not exe:
        raise RuntimeError(t("trad.sem_codex"))
    with tempfile.TemporaryDirectory() as pasta:
        saida = Path(pasta) / "resposta.txt"
        cmd = [exe, "exec", "--skip-git-repo-check", "--sandbox", "read-only", "--ephemeral",
               "-o", str(saida), "-"]
        if pasta_leitura:
            cmd[2:2] = ["--cd", str(pasta_leitura)]
        if modelo:
            cmd[2:2] = ["-m", modelo]
        r = subprocess.run(cmd, input=(sistema + "\n\n---\n\n" + entrada).encode("utf-8"), capture_output=True,
                           cwd=str(pasta_leitura or pasta), timeout=1800, creationflags=NO_WINDOW)
        if r.returncode != 0 or not saida.exists():
            err = (r.stderr.decode("utf-8", "replace") + r.stdout.decode("utf-8", "replace"))[-400:]
            if "login" in err.lower() or "auth" in err.lower():
                raise RuntimeError(t("trad.codex_precisa_login_novo"))
            if "limit" in err.lower():
                raise RuntimeError(t("trad.limite_uso_assinatura_chatgpt") + err[-200:])
            raise RuntimeError("Codex: " + err)
        return saida.read_text(encoding="utf-8", errors="replace")


def chamar_claude_api(sistema, entrada, modelo):
    import anthropic
    chave = bib.segredo("anthropic")
    if not chave:
        raise RuntimeError(t("trad.falta_chave_api_anthropic"))
    client = anthropic.Anthropic(api_key=chave)
    with client.beta.messages.stream(
            model=modelo or "claude-opus-5-5", max_tokens=64000, system=sistema,
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            messages=[{"role": "user", "content": entrada}]) as stream:
        r = stream.get_final_message()
    if r.stop_reason == "refusal":
        raise RuntimeError("O Claude recusou este trecho.")
    return "".join(b.text for b in r.content if b.type == "text")


def chamar_openai_api(sistema, entrada, modelo):
    import openai
    chave = bib.segredo("openai")
    if not chave:
        raise RuntimeError(t("trad.falta_chave_api_openai"))
    client = openai.OpenAI(api_key=chave)
    r = client.responses.create(model=modelo or "gpt-6.2-sol", instructions=sistema, input=entrada)
    return r.output_text


CHAMADAS = {"claude_cli": chamar_claude_cli, "codex_cli": chamar_codex_cli,
            "claude_api": chamar_claude_api, "openai_api": chamar_openai_api}


def traduzir_ia(motor, itens, origem, destino, titulo, tam, modelo):
    sistema = instrucoes(origem, destino, titulo)
    traduzidos = {}
    fila = blocos(itens, tam)
    total = len(fila)
    feitos = 0
    while fila:
        lote = fila.pop(0)
        feitos += 1
        print(f"Chunk {min(feitos, total)}/{total}", flush=True)
        print(f"  Falas: {len(lote)} ({lote[0]['n']} a {lote[-1]['n']})", flush=True)
        inicio = time.time()
        for tentativa in range(3):
            try:
                resp = CHAMADAS[motor](sistema, montar_entrada(lote), modelo)
                break
            except RuntimeError as e:
                if "login" in str(e) or "Falta" in str(e) or "Limite" in str(e) or tentativa == 2:
                    raise SystemExit(str(e))
                print(f"  Falhou ({e}); tentando de novo", flush=True)
                time.sleep(5 * (tentativa + 1))
        segs = ler_saida(resp)
        faltam = [it for it in lote if it["n"] not in segs or not segs[it["n"]].strip()]
        for it in lote:
            if it["n"] in segs and segs[it["n"]].strip():
                traduzidos[it["n"]] = segs[it["n"]]
        print(f"  Recebidas: {len(lote) - len(faltam)} em {time.time() - inicio:.0f} s", flush=True)
        if faltam:
            if len(faltam) > 3 and len(lote) > 20:
                print(f"  {len(faltam)} falas voltaram faltando; mando de novo em blocos menores", flush=True)
                fila[0:0] = blocos(faltam, max(10, len(faltam) // 2))
                total += len(blocos(faltam, max(10, len(faltam) // 2)))
            else:
                print(f"  Ficaram no original: {', '.join(str(x['n']) for x in faltam)}", flush=True)
    return traduzidos


# ------------------------------------------------------------------ Azure Translator
def azure_codigo(c):
    c = c.upper()
    especiais = {"PT-BR": "pt", "PT-PT": "pt-pt", "EN-US": "en", "EN-GB": "en", "ZH": "zh-Hans"}
    return especiais.get(c, c.split("-")[0].lower())


def traduzir_azure(itens, origem, destino, tam):
    chave = bib.segredo("azure")
    regiao = (bib.config().get("azure_regiao") or "").strip()
    if not chave:
        raise SystemExit(t("trad.falta_chave_azure_translator"))
    url = "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&textType=html&to=" + azure_codigo(destino)
    if origem:
        url += "&from=" + azure_codigo(origem)
    headers = {"Ocp-Apim-Subscription-Key": chave, "Content-Type": "application/json; charset=UTF-8"}
    if regiao:
        headers["Ocp-Apim-Subscription-Region"] = regiao
    traduzidos = {}
    lista = blocos(itens, tam)
    tags_ok = re.compile(r"&lt;(/?)(i|b|u)&gt;", re.I)
    for k, lote in enumerate(lista, 1):
        print(f"Chunk {k}/{len(lista)}", flush=True)
        partes = []
        for it in lote:
            tx = tags_ok.sub(r"<\1\2>", html.escape(it["texto"], quote=False)).replace("\n", "<br>")
            partes.append(f'<div id="s{it["n"]}">{tx}</div>')
        corpo = json.dumps([{"Text": "".join(partes)}]).encode("utf-8")
        for tentativa in range(4):
            try:
                req = urllib.request.Request(url, data=corpo, headers=headers, method="POST")
                with urllib.request.urlopen(req, timeout=60) as r:
                    d = json.loads(r.read().decode("utf-8"))
                break
            except urllib.error.HTTPError as e:
                msg = e.read().decode("utf-8", "replace")[:300]
                if e.code == 429 and tentativa < 3:
                    time.sleep(10 * (tentativa + 1))
                    continue
                if e.code in (401, 403):
                    raise SystemExit(t("trad.azure_recusou_chave_ou") + msg)
                raise SystemExit(t("trad.azure_respondeu_erro_code", code=e.code, msg=msg))
        texto = d[0]["translations"][0]["text"]
        for m in re.finditer(r'<div id="s(\d+)">(.*?)</div>', texto, re.S):
            tx = re.sub(r"<br\s*/?>", "\n", m.group(2))
            traduzidos[int(m.group(1))] = html.unescape(tx).strip()
        print(f"  Recebidas: {sum(1 for it in lote if it['n'] in traduzidos)} de {len(lote)}", flush=True)
    return traduzidos


# ------------------------------------------------------------------ principal
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entrada")
    ap.add_argument("destino")
    ap.add_argument("saida")
    ap.add_argument("--motor", required=True, choices=list(NOMES))
    ap.add_argument("--source", default="")
    ap.add_argument("--bloco", type=int, default=0)
    ap.add_argument("--modelo", default="")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    itens = ler_srt(a.entrada)
    if not itens:
        raise SystemExit(t("trad.consegui_ler_legenda"))
    traduziveis = [it for it in itens if it["texto"].strip() and not SFX_RE.match(it["texto"])]
    tam = a.bloco or BLOCO_PADRAO[a.motor]
    chars = sum(len(it["texto"]) for it in traduziveis)
    print(t("trad.v1_v2_falas_v3", v1=NOMES[a.motor], v2=len(itens), v3=len(traduziveis), chars=chars) +
          t("trad.blocos_tam", tam=tam), flush=True)
    if a.dry_run:
        print("DRY-RUN: nada foi enviado.")
        gravar_srt(a.saida, itens)
        return
    titulo = re.sub(r"\.[a-z]{2,3}(-[a-z]{2})?$", "", Path(a.entrada).stem, flags=re.I)
    if a.motor == "azure":
        trad = traduzir_azure(traduziveis, a.source, a.destino, tam)
    else:
        trad = traduzir_ia(a.motor, traduziveis, a.source, a.destino, titulo, tam, a.modelo)
    faltando = 0
    for it in traduziveis:
        if it["n"] in trad:
            it["texto"] = trad[it["n"]]
        else:
            faltando += 1
    gravar_srt(a.saida, itens)
    print(f"\n=== RESUMO ===\nTraduzidas: {len(traduziveis) - faltando} de {len(traduziveis)}"
          + (f" ({faltando} ficaram no original)" if faltando else ""), flush=True)
    if faltando > len(traduziveis) * 0.2:
        raise SystemExit(t("trad.muitas_falas_voltaram_sem"))


if __name__ == "__main__":
    main()
