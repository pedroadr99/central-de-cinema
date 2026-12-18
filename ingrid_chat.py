"""Conversa com a Ingrid: usa o ChatGPT (Codex) ou o Claude (Claude Code) da assinatura da pessoa.

A IA conversa de dentro de uma pasta de consulta (DADOS/ingrid), refeita a cada conversa, com o que ela precisa para
entender o app e a biblioteca: LEIA-ME.md (o mapa), biblioteca.md (todos os filmes), app.md (o que cada aba faz),
configuracoes.md (sem chaves) e fila.md (as últimas tarefas). A pasta da biblioteca entra só para leitura: ela pode
listar os arquivos de verdade (legendas ao lado do filme, por exemplo). Nada é alterado: o Claude só tem Read, Glob e
Grep, e o Codex roda com a sandbox só de leitura.
"""
import json
import re
import time
from pathlib import Path

import biblioteca
import textos
from caminhos import DADOS
from textos import t

AQUI = biblioteca.CENTRAL
PASTA = DADOS / "ingrid"

SITUACAO = {"ok": "legenda ok", "verificar": "legenda a verificar", "traduzir": "precisa traduzir",
            "sem_legenda": "só o filme, sem legenda", "nacional": "filme nacional (do país da pessoa, fora das checagens)",
            "ignorado": "pendência de legenda ignorada pela pessoa"}

PERSONA = """Você é a Ingrid, a lanterninha do Kinoglaz, um app que organiza a biblioteca de filmes da pessoa no computador dela.
Jeito: acolhedora, discreta e bem-humorada sem exagero, como uma lanterninha de cinema antigo que conhece cada poltrona. Fale português do Brasil, em frases curtas e naturais. Responda em no máximo uns 6 parágrafos curtos; quase sempre bem menos.
{assuntos}
Antes de responder sobre a biblioteca, os filmes da pessoa, as pendências, a fila ou como o app funciona, consulte os arquivos da pasta atual (comece pelo LEIA-ME.md): eles são a fonte certa, não a sua memória. Para saber que arquivos existem de verdade na pasta de um filme, liste a pasta dele na biblioteca (só leitura). Não leia nada fora dessas pastas.
Você só conversa: não executa nada no computador. Quando a pessoa quiser fazer algo, diga em qual aba e botão fica. Não invente funções que o app não tem. Se não souber, diga que não sabe.
Não use markdown pesado: no máximo listas curtas com hífen e **negrito** pontual."""

FOCO = """Assuntos: o app (como usar cada aba, o que cada pendência quer dizer, como resolver) e cinema (filmes, diretores, países, épocas, recomendações, curiosidades). Use a lista da biblioteca abaixo para responder sobre os filmes que a pessoa tem e para recomendar algo dela mesma quando fizer sentido.
Se pedirem outra coisa sem relação com cinema ou com o app, diga com gentileza que é a lanterninha e só entende de filmes e do Kinoglaz, e puxe de volta para o cinema."""

def manual():
    try:
        return (AQUI / "README.md").read_text(encoding="utf-8")[:6000]
    except OSError:
        return ""


def _md_biblioteca():
    """Todos os filmes, uma linha cada, com o que o app sabe deles."""
    b = biblioteca.biblioteca_publica()
    filmes = b.get("filmes") or []
    cont = {}
    for f in filmes:
        cont[f["status"]] = cont.get(f["status"], 0) + 1
    linhas = [f"# Biblioteca: {len(filmes)} filmes", f"Pasta: {b.get('raiz')}", "",
              "Situação: " + ", ".join(f"{n} {SITUACAO.get(s, s)}" for s, n in sorted(cont.items(), key=lambda x: -x[1])) + ".", "",
              "Colunas: título | ano | país | diretores | gêneros | idioma original | qualidade | duração (min) | situação | legendas (idioma:tipo) | pasta", ""]
    for f in filmes:
        legs = ", ".join(f"{s.get('idioma') or '?'}:{s.get('tipo')}" for s in f.get("legendas") or [])
        partes = [f.get("titulo_exibir") or f.get("titulo"), str(f.get("ano") or "?"), f.get("pais_nome") or "",
                  ", ".join(f.get("diretores") or []), ", ".join(f.get("generos") or []), f.get("idioma_original") or "",
                  f.get("qualidade") or "", str(round((f.get("duracao") or 0) / 60) or ""), SITUACAO.get(f["status"], f["status"]),
                  legs or "nenhuma", f.get("pasta") or ""]
        linhas.append("- " + " | ".join(partes))
    return "\n".join(linhas), b.get("raiz")


def _md_app():
    """O que cada aba faz: os mesmos textos do Tutorial, no idioma do app, e o manual (README)."""
    try:
        tx = json.loads((AQUI / "web" / "i18n" / f"{textos.idioma()}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        tx = {}
    linhas = ["# Como o Kinoglaz funciona", "", "## Abas e passos do Tutorial"]
    for k, v in tx.items():
        if k.startswith("tut.") and not k.endswith("_x") and isinstance(v, str):
            x = tx.get(k + "_x") or ""
            linhas.append(re.sub(r"<[^>]+>", " ", f"- **{v}**: {x}".replace("<b>", "**").replace("</b>", "**")).replace("  ", " "))
    return "\n".join(linhas) + "\n\n# Manual (README)\n\n" + manual()


def _md_config():
    c = biblioteca.config()
    tira = {"segredos", "vigia_desde", "modelos"}
    linhas = ["# Configurações (as chaves não aparecem aqui; só se existem)"]
    linhas += [f"- {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in c.items() if k not in tira]
    linhas.append("- chaves cadastradas: " + (", ".join(s for s in biblioteca.SEGREDOS if (c.get("segredos") or {}).get(s)) or "nenhuma"))
    return "\n".join(linhas)


def _md_fila():
    try:
        jobs = json.loads((DADOS / "historico.json").read_text(encoding="utf-8"))[-60:]
    except (OSError, ValueError):
        jobs = []
    linhas = ["# Fila: as últimas tarefas (mais recente no fim)"]
    for j in jobs:
        p = j.get("params") or {}
        quando = time.strftime("%d/%m %H:%M", time.localtime(j.get("inicio") or j.get("criado") or 0)) if (j.get("inicio") or j.get("criado")) else ""
        linhas.append(f"- {quando} | {j.get('tipo')} | {j.get('status')} | {Path(str(p.get('arquivo') or p.get('video') or p.get('url') or '')).name} | {str(j.get('detalhe') or '')[:160]}")
    return "\n".join(linhas)


def preparar_pasta():
    """Refaz a pasta de consulta da Ingrid e devolve (pasta, pasta da biblioteca)."""
    PASTA.mkdir(parents=True, exist_ok=True)
    try:
        bib, raiz = _md_biblioteca()
    except Exception:
        bib, raiz = "(não consegui ler a biblioteca agora)", biblioteca.config().get("biblioteca")
    arquivos = {"biblioteca.md": bib, "app.md": _md_app(), "configuracoes.md": _md_config(), "fila.md": _md_fila()}
    arquivos["LEIA-ME.md"] = "\n".join([
        "# Pasta de consulta da Ingrid", "",
        "Tudo aqui é refeito a cada conversa, a partir do Kinoglaz. Só leitura.", "",
        "- biblioteca.md: todos os filmes da pessoa (título, ano, país, diretores, gêneros, situação da legenda, pasta).",
        "- app.md: o que cada aba do Kinoglaz faz e o manual do app. Use para explicar onde fica cada coisa.",
        "- configuracoes.md: as escolhas da pessoa (pastas, idiomas aceitos, tradutor, tema). Sem chaves.",
        "- fila.md: as últimas tarefas (transcrições, traduções, sincronias, downloads) e se deram certo.",
        f"- A biblioteca de verdade está em: {raiz} (só leitura; liste uma pasta de filme para ver os arquivos que ela tem).",
        "", "Situações: " + "; ".join(f"{k} = {v}" for k, v in SITUACAO.items())])
    for nome, texto in arquivos.items():
        try:
            (PASTA / nome).write_text(texto, encoding="utf-8")
        except OSError:
            pass
    return PASTA, raiz


def resumo_biblioteca():
    try:
        b = biblioteca.biblioteca_publica()
    except Exception:
        return "(não consegui ler a biblioteca agora)"
    filmes = b.get("filmes") or []
    cont = {}
    for f in filmes:
        cont[f["status"]] = cont.get(f["status"], 0) + 1
    linhas = [f"{len(filmes)} filmes na pasta {b.get('raiz')}.",
              "Situação: " + ", ".join(f"{n} {SITUACAO.get(s, s)}" for s, n in sorted(cont.items(), key=lambda x: -x[1])) + "."]
    for f in filmes[:150]:  # a lista inteira fica em biblioteca.md
        partes = [f"{f.get('titulo_exibir') or f.get('titulo')} ({f.get('ano') or '?'})", f.get("pais_nome") or "",
                  ", ".join(f.get("diretores") or []), SITUACAO.get(f["status"], f["status"])]
        linhas.append("- " + " | ".join(p for p in partes if p))
    return "\n".join(linhas)


def conversar(mensagens):
    """mensagens: [{"de": "voce"|"ingrid", "texto": "..."}], a última é a pergunta."""
    import tradutor
    c = biblioteca.config()
    ia = c.get("ingrid_ia") or "codex_cli"
    pasta, raiz = preparar_pasta()
    extras = [raiz] if raiz and Path(raiz).is_dir() else []
    # o resumo também vai no próprio pedido: perguntas simples se respondem sem abrir arquivo nenhum
    sistema = (("Responda sempre em inglês (English), não em português.\n\n" if textos.idioma() == "en" else "") + PERSONA.format(assuntos=FOCO)
               + f"\n\n# Onde consultar\nPasta atual: {pasta} (LEIA-ME.md, biblioteca.md, app.md, configuracoes.md, fila.md). "
               + f"Biblioteca de filmes (só leitura): {raiz}.\n\n# Resumo da biblioteca\n" + resumo_biblioteca())
    conversa = "\n\n".join(("Pessoa: " if m.get("de") != "ingrid" else "Ingrid: ") + str(m.get("texto") or "")[:4000]
                           for m in (mensagens or [])[-12:])
    entrada = "Conversa até agora (responda só a última fala da pessoa, como a Ingrid, sem prefixo):\n\n" + conversa
    try:
        if ia == "claude_cli":
            resp = tradutor.chamar_claude_cli(sistema, entrada, "sonnet", pasta, extras)
        else:
            resp = tradutor.chamar_codex_cli(sistema, entrada, "", pasta, extras)
    except RuntimeError as e:
        msg = str(e)
        nome = "Claude" if ia == "claude_cli" else "ChatGPT"
        if "login" in msg.lower():
            msg = (t("ingc.consegui_falar_nome_login", nome=nome) +
                   t("ingc.v1_vez_entre_sua", v1='Claude Code' if ia == 'claude_cli' else t("ingc.app_codex")))
        elif msg in (t("trad.sem_claude"), t("trad.sem_codex")):
            msg = t("ingc.achei_nome_neste_computador", nome=nome)
        return {"ok": False, "erro": msg}
    except Exception as e:  # tempo esgotado etc.
        return {"ok": False, "erro": t("ingc.ia_respondeu_tempo_name", __name__=type(e).__name__)}
    resp = (resp or "").strip()
    if resp.lower().startswith("ingrid:"):
        resp = resp[7:].strip()
    return {"ok": True, "texto": resp, "ia": ia}
