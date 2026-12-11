#!/bin/bash
# Instalador da Central de Cinema para Mac com Apple Silicon (M1 ou mais novo).
# Uso: abra o Terminal, arraste esta pasta para ele depois de digitar "cd " e rode:  bash instalar.sh
# Pode rodar de novo para consertar ou atualizar.
set -e
CENTRAL="$(cd "$(dirname "$0")" && pwd)"
TOOLS="$CENTRAL/tools"
mkdir -p "$TOOLS/modelos"
passo(){ printf "\n\033[36m== %s\033[0m\n" "$1"; }

if [ "$(uname -m)" != "arm64" ]; then
  echo "Este instalador é para Mac com Apple Silicon (M1, M2, M3...). Em Mac com Intel o Whisper fica lento demais."
  exit 1
fi

passo "Homebrew"
if ! command -v brew >/dev/null 2>&1; then
  [ -x /opt/homebrew/bin/brew ] || /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  eval "$(/opt/homebrew/bin/brew shellenv)"
fi

passo "Programas: Python, FFmpeg, yt-dlp e Deno"
brew install python@3.11 ffmpeg yt-dlp deno
PY="$(brew --prefix python@3.11)/bin/python3.11"

venv(){ [ -x "$TOOLS/$1/bin/python" ] || "$PY" -m venv "$TOOLS/$1"; "$TOOLS/$1/bin/python" -m pip install --upgrade pip --quiet; }

passo "Whisper para Apple Silicon (mlx-whisper)"
venv whisper-venv
"$TOOLS/whisper-venv/bin/python" -m pip install mlx-whisper --quiet

passo "ffsubsync (sincronia)"
venv ffsubsync-venv
"$TOOLS/ffsubsync-venv/bin/python" -m pip install ffsubsync --quiet

passo "Tradutores por API (Claude e OpenAI)"
venv ia-venv
"$TOOLS/ia-venv/bin/python" -m pip install anthropic openai --quiet

passo "alass (sincronia por trechos)"
if [ ! -x "$TOOLS/alass/alass-cli" ]; then
  # não há versão pronta para Mac: compila com o Rust (só na primeira vez, alguns minutos)
  brew install rust
  cargo install alass-cli --root "$TOOLS/alass-build"
  mkdir -p "$TOOLS/alass"
  cp "$TOOLS/alass-build/bin/alass-cli" "$TOOLS/alass/alass-cli"
  rm -rf "$TOOLS/alass-build"
fi

passo "App na pasta Aplicativos"
APP="$HOME/Applications/Central de Cinema.app"
mkdir -p "$APP/Contents/MacOS"
cat > "$APP/Contents/MacOS/central" <<EOF
#!/bin/bash
cd "$CENTRAL"
exec "$TOOLS/whisper-venv/bin/python" "$CENTRAL/servidor.py"
EOF
chmod +x "$APP/Contents/MacOS/central"
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Central de Cinema</string>
  <key>CFBundleIdentifier</key><string>com.centraldecinema</string>
  <key>CFBundleExecutable</key><string>central</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSUIElement</key><true/>
</dict></plist>
EOF

printf "\n\033[32mPronto.\033[0m Abra a Central de Cinema em ~/Applications (ou pelo Spotlight).\n"
echo "Na primeira vez, o assistente pede as pastas e as chaves do TMDB e do OpenSubtitles."
echo "A janela abre no Google Chrome (ou Edge) se houver; senão, no navegador padrão."
echo "O modelo do Whisper (cerca de 1,5 GB) é baixado sozinho na primeira transcrição."
