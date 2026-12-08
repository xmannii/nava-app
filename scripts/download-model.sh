#!/usr/bin/env bash
set -euo pipefail

# Downloads the Shenava-Rizeh-v1.6 streaming int8 model files from Hugging Face
# into app/bundled-models/shenava-rizeh-v1.6-streaming/ so `npx expo prebuild`
# bundles them directly inside the Android APK (100% offline from first launch).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_DIR="$APP_DIR/bundled-models/shenava-rizeh-v16-streaming"
BASE_URL="https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx/resolve/main"

mkdir -p "$TARGET_DIR"

echo "Downloading Shenava-Rizeh-v1.6 streaming (int8) into:"
echo "  $TARGET_DIR"
echo ""

download_file() {
  local remote="$1"
  local local_name="$2"
  local dest="$TARGET_DIR/$local_name"

  if [ -f "$dest" ] && [ -s "$dest" ]; then
    echo "✓ Already present: $local_name"
    return
  fi

  echo "↓ Downloading $local_name ..."
  curl -fL --progress-bar "$BASE_URL/$remote" -o "$dest.tmp"
  mv "$dest.tmp" "$dest"
  echo "✓ Saved $local_name"
}

download_file "streaming/encoder.int8.onnx" "encoder.int8.onnx"
download_file "decoder.int8.onnx" "decoder.int8.onnx"
download_file "joiner.int8.onnx" "joiner.int8.onnx"
download_file "tokens.txt" "tokens.txt"

echo ""
echo "All model files ready! Run 'npx expo prebuild --platform android' or 'npx expo run:android' to bundle them."
