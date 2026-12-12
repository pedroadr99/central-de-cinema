"""Cena do filme mostrada no topo da Biblioteca: um quadro tirado do próprio arquivo de vídeo, guardado em dados/cenas."""
import subprocess
import sys
import threading
from pathlib import Path

import biblioteca
from caminhos import DADOS

CENAS = DADOS / "cenas"
NO_WINDOW = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
PONTOS = (0.07, 0.16, 0.27, 0.38, 0.49, 0.6)  # o fim fica de fora: não estraga a história
LARG = 320
uma_por_vez = threading.Lock()


def _ffmpeg(antes, video, filtro, *saida):
    cmd = [biblioteca.srv.FFMPEG, "-v", "error", "-nostdin", "-y", "-noaccurate_seek", "-ss", f"{antes:.2f}", "-i", video,
           "-map", "0:v:0", "-frames:v", "1", "-vf", filtro, *saida]
    return subprocess.run([str(x) for x in cmd], capture_output=True, stdin=subprocess.DEVNULL, timeout=40,
                          creationflags=NO_WINDOW).stdout


def _faixas(px, larg, alt):
    """Tarjas pretas (cima, baixo, esquerda, direita), em fração do quadro."""
    linha = [max(px[y * larg:(y + 1) * larg]) for y in range(alt)]
    coluna = [max(px[x::larg]) for x in range(larg)]

    def conta(v):
        n = 0
        while n < len(v) * 0.3 and v[n] < 34:
            n += 1
        return n / len(v)
    return conta(linha), conta(linha[::-1]), conta(coluna), conta(coluna[::-1])


def _nota(px, larg, alt):
    """Quadros claros o bastante, com contraste e nitidez, ganham; tela preta, letreiro liso e borrão perdem."""
    am = px[::3]
    media = sum(am) / len(am)
    desvio = (sum((v - media) ** 2 for v in am) / len(am)) ** 0.5
    nitidez = sum(abs(px[i] - px[i + 2]) for i in range(0, len(px) - 2, 3)) / (len(px) / 3)
    return min(desvio, 60) + 2 * min(nitidez, 14) - abs(media - 100) * 0.55


def cena(fid, n=0):
    """Caminho do quadro n deste filme, ou None se não deu para tirar."""
    n = max(0, min(int(n), 9))
    f = biblioteca.filme_por_id(fid)
    if not f:
        return None
    destino = CENAS / f"{fid}-{n}.jpg"
    if destino.is_file():
        return destino
    with uma_por_vez:
        if destino.is_file():
            return destino
        video, dur = Path(f["video"]), float(f.get("duracao") or 0)
        if not video.is_file() or dur < 2:
            return None
        if dur > 12 * 3600:  # arquivo com a duração errada no cabeçalho
            dur = 5400
        quadros = []
        for p in PONTOS:
            t = dur * (p + n * 0.011)
            px = _ffmpeg(t, video, f"scale=iw*sar:ih,scale={LARG}:-2,format=gray", "-f", "rawvideo", "-")
            alt = len(px) // LARG
            if alt > 40:
                px = px[:alt * LARG]
                quadros.append((_nota(px, LARG, alt), t, _faixas(px, LARG, alt)))
        if not quadros:
            return None
        meio = [sorted(q[2][i] for q in quadros)[len(quadros) // 2] for i in range(4)]  # mediana: uma cena escura não engana
        c, b, e, d = ((m + 0.008) if m > 0.01 else 0 for m in meio)
        t = max(quadros)[1]
        CENAS.mkdir(parents=True, exist_ok=True)
        tmp = destino.with_suffix(".tmp.jpg")
        _ffmpeg(t, video, f"scale=iw*sar:ih,crop=iw*{1 - e - d:.4f}:ih*{1 - c - b:.4f}:iw*{e:.4f}:ih*{c:.4f},"
                          "scale='min(1600,iw)':-2", "-q:v", "4", tmp)
        if not tmp.is_file() or not tmp.stat().st_size:
            return None
        tmp.replace(destino)
        return destino
