"""Modelo de transcrição baixado sob demanda (e o pacote da placa NVIDIA, quando há uma).

Só o app instalado usa isto. Os arquivos vêm dos endereços oficiais (Hugging Face e PyPI), com a soma
SHA-256 conferida, e um download interrompido continua de onde parou.
"""
import hashlib
import os
import shutil
import threading
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

from caminhos import COMPLEMENTOS, MAC

MODELO = COMPLEMENTOS / "modelo-medium"
CUDA = COMPLEMENTOS / "nvidia"
HF = "https://huggingface.co/Systran/faster-whisper-medium/resolve/08e178d48790749d25932bbc082711ddcfdfbc4f/"
PY = "https://files.pythonhosted.org/packages/"
ARQ_MODELO = [  # nome, tamanho, sha256
    ("config.json", 2257, "3622a2ddc41ec0e0fd4e68c13c6830f03b90c38d89aaad184de02c8c642cf807"),
    ("tokenizer.json", 2203239, "fb7b63191e9bb045082c79fd742a3106a12c99513ab30df4a0d47fa6cb6fd0ab"),
    ("vocabulary.txt", 459861, "34ce3fe1c5041027b3f8d42912270993f986dbc4bb34cf27f951e34a1e453913"),
    ("model.bin", 1527906378, "9b45e1009dcc4ab601eff815b61d80e60ce3fd8c74c1a14f4a282258286b51ae"),
]
ARQ_CUDA = [  # nome, tamanho, sha256, endereço, bibliotecas que interessam
    ("cublas.whl", 434535005, "e1f70bee38b964eac1907293b336bceb24498a4243e61eaf91a52977c59aebc4",
     PY + "93/7a/2e502382b268277c4c36d26fb1c3aab13efa37a3d058fc993bd024ced8fe/nvidia_cublas_cu12-12.6.3.3-py3-none-win_amd64.whl"),
    ("cudnn.whl", 698319054, "69e3b98a4307d9981cdb9503e252a9c7d1d760ded838b5728db98b714ba97088",
     PY + "3e/fe/ed733d2337cdde5af83f6520778c90d5fe6bd5e5cbca16e368e8392ae5f8/nvidia_cudnn_cu12-9.29.0.40-py3-none-win_amd64.whl"),
]
if MAC:  # o mesmo modelo medium, no formato do mlx-whisper (placa de vídeo do Apple Silicon)
    MODELO = COMPLEMENTOS / "modelo-medium-mlx"
    HF = "https://huggingface.co/mlx-community/whisper-medium-mlx/resolve/7fc08c4eac4c316526498f147dfdee6f6303f975/"
    ARQ_MODELO = [
        ("config.json", 268, "3ff0b3f17a5a3a614327ffd835a3c8f6c78f39cbd39e84dbff4b0ae267c4d2e4"),
        ("weights.npz", 1524924912, "10b597c2bcb1bcc38b2d3d24cd4f0885f461a7cd70e8444d6ad5a763ece549ea"),
    ]
trava = threading.Lock()  # o botão "Baixar agora" e uma transcrição podem pedir ao mesmo tempo


def tem_nvidia():
    return os.name == "nt" and (Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "nvcuda.dll").exists()


def modelo_pronto():
    return (MODELO / "pronto.txt").exists()


def cuda_pronto():
    return (CUDA / "pronto.txt").exists()


def faltando():
    """Lista de (pacote, bytes) que ainda precisam ser baixados neste computador."""
    f = []
    if not modelo_pronto():
        f.append(("modelo", sum(a[1] for a in ARQ_MODELO)))
    if tem_nvidia() and not cuda_pronto():
        f.append(("nvidia", sum(a[1] for a in ARQ_CUDA)))
    return f


def _tamanho(arq):
    try:  # durante o download o arquivo pode mudar de nome entre ser listado e medido
        return arq.stat().st_size if arq.is_file() else 0
    except OSError:
        return 0


def estado():
    f = faltando()
    ocupado = sum(_tamanho(a) for a in COMPLEMENTOS.rglob("*")) if COMPLEMENTOS.exists() else 0
    return {"pronto": not f, "falta_mb": round(sum(t for _, t in f) / 1e6), "nvidia": tem_nvidia(),
            "ocupado_mb": round(ocupado / 1e6), "pasta": str(COMPLEMENTOS)}


def _baixar(url, destino: Path, tamanho, soma, avisa, cancelado):
    parte = destino.with_name(destino.name + ".parte")
    if destino.exists() and destino.stat().st_size == tamanho:
        avisa(tamanho)
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    for tentativa in range(5):
        ja = parte.stat().st_size if parte.exists() else 0
        if ja > tamanho:
            parte.unlink()
            ja = 0
        if ja == tamanho:
            break
        req = urllib.request.Request(url, headers={"User-Agent": "central-cinema"})
        if ja:
            req.add_header("Range", f"bytes={ja}-")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                if ja and r.status != 206:  # o servidor mandou desde o começo
                    ja = 0
                with open(parte, "ab" if ja else "wb") as f:
                    while True:
                        if cancelado():
                            raise InterruptedError
                        bloco = r.read(1 << 18)
                        if not bloco:
                            break
                        f.write(bloco)
                        ja += len(bloco)
                        avisa(ja)
        except (urllib.error.URLError, OSError) as e:
            if isinstance(e, InterruptedError):
                raise
            if tentativa == 4:
                raise RuntimeError(f"A internet falhou no meio do download ({e}). O que já baixou fica guardado: é só tentar de novo.")
            time.sleep(3 * (tentativa + 1))
    if parte.stat().st_size != tamanho:
        raise RuntimeError("O download veio incompleto. O que já baixou fica guardado: é só tentar de novo.")
    h = hashlib.sha256()
    with open(parte, "rb") as f:
        while bloco := f.read(1 << 20):
            h.update(bloco)
    if h.hexdigest() != soma:
        parte.unlink()
        raise RuntimeError("O arquivo baixado não confere com o original. Tente de novo.")
    os.replace(parte, destino)


def baixar(avisa, cancelado=lambda: False):
    """avisa(feito, total, texto). Levanta InterruptedError se cancelado() virar verdade."""
    while not trava.acquire(timeout=1):
        if cancelado():
            raise InterruptedError
        avisa(0, 0, "Esperando o download do modelo que já está em andamento")
    try:
        pacotes = [p for p, _ in faltando()]
        total = sum(t for _, t in faltando())
        if not total:
            return
        COMPLEMENTOS.mkdir(parents=True, exist_ok=True)
        livre = shutil.disk_usage(COMPLEMENTOS).free
        if livre < total * 2.2:  # os pacotes da NVIDIA abrem em quase o dobro
            raise RuntimeError(f"Falta espaço em disco: são precisos uns {total * 2.2 / 1e9:.0f} GB livres e há {livre / 1e9:.1f} GB.")
        base = 0

        def parcial(texto):
            return lambda n: avisa(base + n, total, texto)

        if "modelo" in pacotes:
            for nome, tam, soma in ARQ_MODELO:
                _baixar(HF + nome, MODELO / nome, tam, soma, parcial("Baixando o modelo de transcrição"), cancelado)
                base += tam
            (MODELO / "pronto.txt").write_text("medium", encoding="utf-8")
        if "nvidia" in pacotes:
            for nome, tam, soma, url in ARQ_CUDA:
                _baixar(url, CUDA / nome, tam, soma, parcial("Baixando o acelerador da placa NVIDIA"), cancelado)
                base += tam
            avisa(total, total, "Instalando o acelerador da placa NVIDIA")
            for nome, *_ in ARQ_CUDA:
                with zipfile.ZipFile(CUDA / nome) as z:
                    for i in z.infolist():
                        if i.filename.lower().endswith(".dll"):
                            with z.open(i) as de, open(CUDA / Path(i.filename).name, "wb") as para:
                                shutil.copyfileobj(de, para, 1 << 20)
            for nome, *_ in ARQ_CUDA:
                (CUDA / nome).unlink(missing_ok=True)
            (CUDA / "pronto.txt").write_text("ok", encoding="utf-8")
    finally:
        trava.release()


def apagar():
    with trava:
        shutil.rmtree(COMPLEMENTOS, ignore_errors=True)
