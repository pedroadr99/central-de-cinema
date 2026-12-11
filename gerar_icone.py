"""Gera icone.ico (claquete vinho com play âmbar) sem bibliotecas externas."""
import struct
import zlib
from pathlib import Path

VINHO = (122, 28, 51)
ESCURO = (20, 10, 14)
LAMPADA = (255, 179, 71)


def dentro_arredondado(x, y, n, r):
    cx = min(max(x, r), n - 1 - r)
    cy = min(max(y, r), n - 1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def pixel(x, y, n):
    if not dentro_arredondado(x, y, n, n * 0.2):
        return (0, 0, 0, 0)
    u, v = x / n, y / n
    # faixas de película em cima e embaixo
    if v < 0.2 or v > 0.8:
        furo = (int(u * 6) % 1 == 0) and 0.25 < (u * 6) % 1 < 0.75
        meio = 0.07 < v < 0.13 or 0.87 < v < 0.93
        if furo and meio:
            return (*VINHO, 255)
        return (*ESCURO, 255)
    # triângulo de play
    if 0.36 <= u <= 0.70:
        meia = (0.70 - u) / (0.70 - 0.36) * 0.21
        if abs(v - 0.5) <= meia:
            return (*LAMPADA, 255)
    return (*VINHO, 255)


def png(n, amostras=4):
    linhas = []
    for y in range(n):
        linha = bytearray([0])
        for x in range(n):
            acc = [0, 0, 0, 0]
            for sy in range(amostras):
                for sx in range(amostras):
                    p = pixel(x + (sx + 0.5) / amostras, y + (sy + 0.5) / amostras, n)
                    for i in range(4):
                        acc[i] += p[i] * (p[3] if i < 3 else 1)
            a = acc[3] / (amostras * amostras)
            if acc[3]:
                cor = [round(acc[i] / acc[3]) for i in range(3)]
            else:
                cor = [0, 0, 0]
            linha += bytes(cor + [round(a)])
        linhas.append(bytes(linha))
    dados = zlib.compress(b"".join(linhas), 9)

    def chunk(tipo, d):
        return struct.pack(">I", len(d)) + tipo + d + struct.pack(">I", zlib.crc32(tipo + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", dados) + chunk(b"IEND", b""))


def main():
    tamanhos = [16, 24, 32, 48, 64, 128, 256]
    imgs = [png(n) for n in tamanhos]
    cab = struct.pack("<HHH", 0, 1, len(imgs))
    deslocamento = 6 + 16 * len(imgs)
    entradas, corpo = b"", b""
    for n, im in zip(tamanhos, imgs):
        entradas += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(im), deslocamento + len(corpo))
        corpo += im
    destino = Path(__file__).with_name("icone.ico")
    destino.write_bytes(cab + entradas + corpo)
    print(destino)


if __name__ == "__main__":
    main()
