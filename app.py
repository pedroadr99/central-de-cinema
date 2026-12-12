"""Entrada do app instalado. O mesmo programa faz tudo, conforme o primeiro argumento:

  CentralDeCinema.exe                     abre o painel (igual a servidor.py)
  CentralDeCinema.exe --janela URL        só a janela
  CentralMotor.exe --transcrever ...      transcrever.py     (tarefas da fila, com saída em texto)
  CentralMotor.exe --tradutor ...         tradutor.py
  CentralMotor.exe --ffsubsync ...        ffsubsync
"""
import multiprocessing
import sys


def main():
    modo = sys.argv[1] if len(sys.argv) > 1 else ""
    if modo in ("--janela", "--atalho", "--transcrever", "--tradutor", "--ffsubsync"):
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        for f in (sys.stdout, sys.stderr):
            if f:
                f.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
        if modo == "--janela":
            import janela
            return janela.main()
        if modo == "--atalho":
            import janela
            return janela.identificar_atalho(sys.argv[1])
        if modo == "--transcrever":
            import transcrever
            return transcrever.main()
        if modo == "--tradutor":
            import tradutor
            return tradutor.main()
        from ffsubsync import main as sincronizar
        return sincronizar()
    import servidor
    servidor.main()


if __name__ == "__main__":
    multiprocessing.freeze_support()
    sys.exit(main())
