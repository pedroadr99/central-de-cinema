"""Gera icone.ico e web/icone.png (olho-lente do Kinoglaz) a partir de web/icone.svg.

Só é preciso rodar quando o desenho mudar: os arquivos gerados ficam no repositório.
Requer: pip install cairosvg
"""
import struct
from pathlib import Path

import cairosvg

RAIZ = Path(__file__).parent
SVG = (RAIZ / "web" / "icone.svg").read_bytes()


def png(n):
    return cairosvg.svg2png(bytestring=SVG, output_width=n, output_height=n)


def main():
    tamanhos = [16, 24, 32, 48, 64, 128, 256]
    imgs = [png(n) for n in tamanhos]
    cab = struct.pack("<HHH", 0, 1, len(imgs))
    deslocamento = 6 + 16 * len(imgs)
    entradas, corpo = b"", b""
    for n, im in zip(tamanhos, imgs):
        entradas += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(im), deslocamento + len(corpo))
        corpo += im
    (RAIZ / "icone.ico").write_bytes(cab + entradas + corpo)
    (RAIZ / "web" / "icone.png").write_bytes(png(512))
    print(RAIZ / "icone.ico", RAIZ / "web" / "icone.png")


if __name__ == "__main__":
    main()
