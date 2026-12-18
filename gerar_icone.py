"""Gera icone.ico e web/icone.png a partir do diafragma do logotipo (web/logo/lat-diafragma.png).

O ícone é o diafragma sozinho, no vermelho do logotipo, sobre fundo transparente.
Só é preciso rodar quando o logotipo mudar: os arquivos gerados ficam no repositório.
Requer: pip install pillow
"""
import io
import struct
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).parent
VERMELHO = (141, 26, 27)  # o vermelho da íris no logotipo original


def diafragma():
    m = Image.open(RAIZ / "web" / "logo" / "lat-diafragma.png").getchannel("A")
    m = m.crop(m.point(lambda v: 255 if v > 8 else 0).getbbox())
    lado = round(max(m.size) * 1.06)  # uma folga pequena em volta
    q = Image.new("L", (lado, lado), 0)
    q.paste(m, ((lado - m.width) // 2, (lado - m.height) // 2))
    im = Image.new("RGBA", q.size, VERMELHO + (0,))
    im.putalpha(q)
    return im


def png(base, n):
    b = io.BytesIO()
    base.resize((n, n), Image.LANCZOS).save(b, "PNG", optimize=True)
    return b.getvalue()


def main():
    base = diafragma()
    tamanhos = [16, 24, 32, 48, 64, 128, 256]
    imgs = [png(base, n) for n in tamanhos]
    cab = struct.pack("<HHH", 0, 1, len(imgs))
    deslocamento = 6 + 16 * len(imgs)
    entradas, corpo = b"", b""
    for n, im in zip(tamanhos, imgs):
        entradas += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(im), deslocamento + len(corpo))
        corpo += im
    (RAIZ / "icone.ico").write_bytes(cab + entradas + corpo)
    (RAIZ / "web" / "icone.png").write_bytes(png(base, 512))
    print(RAIZ / "icone.ico", RAIZ / "web" / "icone.png")


if __name__ == "__main__":
    main()
