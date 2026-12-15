"""Transcrição: mesmo modelo e mesmas opções do Whisper original, num motor bem menor.

Windows: faster-whisper. Mac com Apple Silicon: mlx-whisper, que usa a placa de vídeo do próprio chip.

Uso: transcrever.py VIDEO --modelo PASTA --saida ARQUIVO.srt [--idioma Russian] [--cuda PASTA] [--ffmpeg FFMPEG]
A saída na tela segue o formato do Whisper original ("[00:01.000 --> 00:03.000] texto"), que o servidor já lê.
"""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from textos import t  # noqa: E402

NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def codigo_idioma(nome):
    """Aceita "Russian" ou "ru"; vazio = detectar."""
    nome = (nome or "").strip().lower()
    if not nome:
        return None
    nomes = {"russian": "ru", "spanish": "es", "english": "en", "french": "fr", "german": "de", "italian": "it",
             "portuguese": "pt", "japanese": "ja", "korean": "ko", "chinese": "zh", "polish": "pl", "czech": "cs",
             "hungarian": "hu", "dutch": "nl", "swedish": "sv", "turkish": "tr", "arabic": "ar", "greek": "el",
             "hindi": "hi", "ukrainian": "uk", "norwegian": "no", "danish": "da", "finnish": "fi", "romanian": "ro",
             "croatian": "hr", "serbian": "sr", "bosnian": "bs", "slovak": "sk", "slovenian": "sl", "georgian": "ka",
             "bulgarian": "bg", "persian": "fa", "hebrew": "he", "uzbek": "uz", "kazakh": "kk", "armenian": "hy",
             "azerbaijani": "az", "belarusian": "be", "estonian": "et", "latvian": "lv", "lithuanian": "lt",
             "icelandic": "is", "albanian": "sq", "macedonian": "mk", "catalan": "ca", "galician": "gl", "basque": "eu",
             "thai": "th", "vietnamese": "vi", "indonesian": "id", "malay": "ms", "tagalog": "tl", "bengali": "bn",
             "tamil": "ta", "telugu": "te", "urdu": "ur", "mongolian": "mn", "tajik": "tg", "turkmen": "tk",
             "yiddish": "yi", "latin": "la", "welsh": "cy", "afrikaans": "af", "swahili": "sw"}
    if nome in nomes:
        return nomes[nome]
    if len(nome) <= 3 and nome.isalpha():
        return nome  # já é o código
    raise SystemExit(t("transc.idioma_desconhecido_nome", nome=nome))


def audio_16k(ffmpeg, video):
    """Igual ao Whisper original: o próprio FFmpeg escolhe a faixa de áudio e converte para 16 kHz mono."""
    import numpy as np
    r = subprocess.run([str(ffmpeg), "-nostdin", "-v", "error", "-threads", "0", "-i", str(video), "-f", "s16le",
                        "-ac", "1", "-acodec", "pcm_s16le", "-ar", "16000", "-"],
                       capture_output=True, creationflags=NO_WINDOW)
    if r.returncode != 0 or not r.stdout:
        raise SystemExit(t("transc.ffmpeg_conseguiu_ler_audio") + r.stderr.decode("utf-8", "replace")[-300:])
    return np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768.0


def tempo(s, sep=".", horas=False):
    ms = max(0, round(s * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return (f"{h:02d}:" if h or horas else "") + f"{m:02d}:{s:02d}{sep}{ms:03d}"


def carregar(modelo, cuda=""):
    """Placa NVIDIA quando houver (e o pacote dela estiver baixado); senão, o processador."""
    if sys.platform == "darwin":
        return MotorMLX(modelo)
    if cuda and Path(cuda).is_dir() and os.name == "nt":
        os.add_dll_directory(str(cuda))
        os.environ["PATH"] = str(cuda) + os.pathsep + os.environ.get("PATH", "")
    import ctranslate2
    from faster_whisper import WhisperModel
    tem_dll = os.name != "nt" or bool(cuda and list(Path(cuda).glob("cublas64_*.dll")))
    if tem_dll and ctranslate2.get_cuda_device_count() > 0:
        tipos = ctranslate2.get_supported_compute_types("cuda")
        tipo = next((t for t in ("float16", "int8_float16", "float32") if t in tipos), "default")
        print(t("transc.usando_placa_video_tipo", tipo=tipo), flush=True)
        return WhisperModel(str(modelo), device="cuda", compute_type=tipo)
    print(t("transc.usando_processador_mais_lento"), flush=True)
    return WhisperModel(str(modelo), device="cpu", compute_type="int8")


class MotorMLX:
    """mlx-whisper com a mesma cara do faster-whisper: transcribe(som, ...) devolve (segmentos, info)."""

    def __init__(self, pasta):
        import mlx.core as mx
        self.pasta = str(pasta)
        if os.environ.get("CENTRAL_SEM_GPU") or not mx.metal.is_available():  # máquinas virtuais, por exemplo
            mx.set_default_device(mx.cpu)
            print(t("transc.usando_processador_mais_lento"), flush=True)
        else:
            print(t("transc.usando_placa_video_chip"), flush=True)

    def transcribe(self, som, language=None, condition_on_previous_text=True, mostrar=False, **_):
        from types import SimpleNamespace as N
        import mlx_whisper
        # mostrar=True: ele mesmo escreve cada fala na tela, no formato que o servidor lê
        r = mlx_whisper.transcribe(som, path_or_hf_repo=self.pasta, language=language, task="transcribe",
                                   word_timestamps=True, condition_on_previous_text=condition_on_previous_text,
                                   verbose=True if mostrar else None)
        segs = [N(start=s["start"], end=s["end"], text=s["text"],
                  words=[N(start=float(w["start"]), end=float(w["end"])) for w in s.get("words") or []])
                for s in r["segments"]]
        return segs, N(language=r["language"])


OPCOES = dict(task="transcribe", beam_size=5, best_of=5, word_timestamps=True, vad_filter=False)


def falas_de(segmentos, desloca=0.0):
    for s in segmentos:
        texto = s.text.strip()
        if texto:
            ini, fim = (s.words[0].start, s.words[-1].end) if s.words else (s.start, s.end)
            yield ini + desloca, fim + desloca, texto


def chave(texto):
    return " ".join(re.findall(r"[^\W_]+", texto.lower()))


def corrigir_repeticoes(modelo, som, falas, idioma):
    """O Whisper às vezes "engasga" e repete uma frase já dita no lugar das falas seguintes. Aqui os trechos com
    frase longa repetida em pouco tempo são ouvidos de novo, sem o texto anterior (que é o que causa a repetição)."""
    visto, suspeitas = {}, set()
    for i, (ini, _, texto) in enumerate(falas):
        c = chave(texto)
        if len(c.split()) >= 4 or len(c) >= 24:
            if c in visto and ini - visto[c] < 180:
                suspeitas.add(i)
            visto[c] = ini
    novas, i = [], 0
    while i < len(falas):
        if i not in suspeitas:
            novas.append(falas[i])
            i += 1
            continue
        f = i
        while f + 1 < len(falas) and f + 1 in suspeitas:
            f += 1
        de = falas[i - 1][1] if i else 0.0
        ate = falas[f + 1][0] if f + 1 < len(falas) else len(som) / 16000
        trecho = som[int(de * 16000):int(ate * 16000)]
        if len(trecho) >= 16000:
            print(t("transc.ouvindo_novo_trecho_frase", v1=tempo(de), v2=tempo(ate)), flush=True)
            segs, _ = modelo.transcribe(trecho, language=idioma, condition_on_previous_text=False, **OPCOES)
            refeitas = [x for x in falas_de(segs, de) if x[0] < ate]
            novas += refeitas or falas[i:f + 1]
        else:
            novas += falas[i:f + 1]
        i = f + 1
    return novas


def gravar(caminho, falas):
    provisorio = Path(str(caminho) + ".parte")
    with open(provisorio, "w", encoding="utf-8") as f:
        for n, (ini, fim, texto) in enumerate(falas, 1):
            f.write(f"{n}\n{tempo(ini, ',', True)} --> {tempo(fim, ',', True)}\n{texto.replace('-->', '->')}\n\n")
    os.replace(provisorio, caminho)


def main(args=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--modelo", required=True)
    ap.add_argument("--saida", required=True)
    ap.add_argument("--idioma", default="")
    ap.add_argument("--cuda", default="")
    ap.add_argument("--ffmpeg", default="ffmpeg")
    a = ap.parse_args(args)
    for f in (sys.stdout, sys.stderr):
        if f:
            f.reconfigure(encoding="utf-8", errors="replace")
    idioma = codigo_idioma(a.idioma)
    modelo = carregar(a.modelo, a.cuda)
    som = audio_16k(a.ffmpeg, a.video)
    # as mesmas opções do "whisper" de linha de comando; sem filtro de voz, que nos testes perdia falas baixas
    mac = {"mostrar": True} if isinstance(modelo, MotorMLX) else {}
    segmentos, info = modelo.transcribe(som, language=idioma, condition_on_previous_text=True, **OPCOES, **mac)
    if not idioma and not mac:
        print(f"Detected language: {info.language}", flush=True)
    falas = []
    for ini, fim, texto in falas_de(segmentos):
        falas.append((ini, fim, texto))
        if not mac:
            print(f"[{tempo(ini)} --> {tempo(fim)}]  {texto}", flush=True)
    falas = corrigir_repeticoes(modelo, som, falas, info.language)
    gravar(a.saida, falas)
    print(f"Legendas: {len(falas)}", flush=True)


if __name__ == "__main__":
    main()
