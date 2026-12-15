"""Conversa com a Ingrid: usa o ChatGPT (Codex) ou o Claude (Claude Code) da assinatura da pessoa."""

import biblioteca

AQUI = biblioteca.CENTRAL

SITUACAO = {"ok": "legenda ok", "verificar": "legenda a verificar", "traduzir": "precisa traduzir",
            "sem_legenda": "só o filme, sem legenda", "nacional": "filme nacional (do país da pessoa, fora das checagens)",
            "ignorado": "pendência de legenda ignorada pela pessoa"}

PERSONA = """Você é a Ingrid, a lanterninha do Kinoglaz, um app que organiza a biblioteca de filmes da pessoa no computador dela.
Jeito: acolhedora, discreta e bem-humorada sem exagero, como uma lanterninha de cinema antigo que conhece cada poltrona. Fale português do Brasil, em frases curtas e naturais. Responda em no máximo uns 6 parágrafos curtos; quase sempre bem menos.
{assuntos}
Você só conversa: não executa nada no computador. Quando a pessoa quiser fazer algo, diga em qual aba e botão fica. Não invente funções que o app não tem. Se não souber, diga que não sabe.
Não use markdown pesado: no máximo listas curtas com hífen e **negrito** pontual."""

FOCO = """Assuntos: o app (como usar cada aba, o que cada pendência quer dizer, como resolver) e cinema (filmes, diretores, países, épocas, recomendações, curiosidades). Use a lista da biblioteca abaixo para responder sobre os filmes que a pessoa tem e para recomendar algo dela mesma quando fizer sentido.
Se pedirem outra coisa sem relação com cinema ou com o app, diga com gentileza que é a lanterninha e só entende de filmes e do Kinoglaz, e puxe de volta para o cinema."""

LIVRE = """Assuntos: qualquer um. A pessoa liberou a conversa: responda o que ela perguntar, sobre qualquer tema, com a mesma personalidade e com a profundidade que a pergunta pedir (aí pode passar dos 6 parágrafos). Você continua sabendo tudo do app e da biblioteca abaixo, e usa isso quando o assunto for cinema."""


def manual():
    try:
        return (AQUI / "README.md").read_text(encoding="utf-8")[:6000]
    except OSError:
        return ""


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
    for f in filmes[:400]:
        partes = [f"{f.get('titulo_exibir') or f.get('titulo')} ({f.get('ano') or '?'})", f.get("pais_nome") or "",
                  ", ".join(f.get("diretores") or []), SITUACAO.get(f["status"], f["status"])]
        linhas.append("- " + " | ".join(p for p in partes if p))
    return "\n".join(linhas)


def conversar(mensagens):
    """mensagens: [{"de": "voce"|"ingrid", "texto": "..."}], a última é a pergunta."""
    import tradutor
    c = biblioteca.config()
    ia = c.get("ingrid_ia") or "codex_cli"
    sistema = PERSONA.format(assuntos=LIVRE if c.get("ingrid_assuntos") == "livre" else FOCO) + "\n\n# Manual do app\n" + manual() + "\n\n# Biblioteca da pessoa\n" + resumo_biblioteca()
    conversa = "\n\n".join(("Pessoa: " if m.get("de") != "ingrid" else "Ingrid: ") + str(m.get("texto") or "")[:4000]
                           for m in (mensagens or [])[-12:])
    entrada = "Conversa até agora (responda só a última fala da pessoa, como a Ingrid, sem prefixo):\n\n" + conversa
    try:
        if ia == "claude_cli":
            resp = tradutor.chamar_claude_cli(sistema, entrada, "sonnet")
        else:
            resp = tradutor.chamar_codex_cli(sistema, entrada, "")
    except RuntimeError as e:
        msg = str(e)
        nome = "Claude" if ia == "claude_cli" else "ChatGPT"
        if "login" in msg.lower():
            msg = (f"Não consegui falar com o {nome}: o login da sua assinatura venceu. Abra o "
                   f"{'Claude Code' if ia == 'claude_cli' else 'app do Codex'} uma vez, entre com a sua conta e tente de novo.")
        elif "Não achei" in msg:
            msg = f"Não achei o {nome} neste computador. Em Configurações > Ingrid dá para trocar a IA."
        return {"ok": False, "erro": msg}
    except Exception as e:  # tempo esgotado etc.
        return {"ok": False, "erro": f"A IA não respondeu a tempo ({type(e).__name__}). Tente de novo."}
    resp = (resp or "").strip()
    if resp.lower().startswith("ingrid:"):
        resp = resp[7:].strip()
    return {"ok": True, "texto": resp, "ia": ia}
