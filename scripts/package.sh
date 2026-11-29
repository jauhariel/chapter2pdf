#!/usr/bin/env bash
# Membuat zip rilis untuk di-upload ke GitHub Releases.
#
# Pemakaian (dari root repo):
#   bash scripts/package.sh
#
# Hasil: dist/chapter2pdf-v<versi>.zip
#
# Zip berisi folder `chapter2pdf/` yang di dalamnya langsung ada
# manifest.json — persis seperti yang dibutuhkan Chrome pada "Load unpacked".

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXT="$ROOT/chapter2pdf"
OUT="$ROOT/dist"

# Ambil versi dari manifest.json
# (sed, bukan node — path Git Bash seperti /c/... tidak dikenali Node di Windows)
VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$EXT/manifest.json" | head -1)"
if [ -z "$VERSION" ]; then
  echo "Gagal membaca versi dari manifest.json" >&2
  exit 1
fi

NAME="chapter2pdf-v$VERSION"
ZIP="$OUT/$NAME.zip"

echo "Versi  : $VERSION"
echo "Sumber : $EXT"
echo "Hasil  : $ZIP"

mkdir -p "$OUT"
rm -f "$ZIP"

# Folder sementara agar struktur di dalam zip rapi (chapter2pdf/...)
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/chapter2pdf"

# Salin hanya file yang perlu dikirim ke pengguna.
# README ikut disertakan supaya isi zip bisa dipahami tanpa buka GitHub.
(
  cd "$EXT"
  find . -type f \
    -not -path "./.git/*" \
    -not -path "./dist/*" \
    -not -name "*.zip" \
    -not -name "*.log" \
    -not -name ".gitignore" \
    -not -name ".gitattributes" \
    -print0 |
    while IFS= read -r -d '' f; do
      mkdir -p "$STAGE/chapter2pdf/$(dirname "$f")"
      cp "$f" "$STAGE/chapter2pdf/$f"
    done
)

# Pastikan file wajib ada sebelum di-zip
for required in manifest.json background/service-worker.js popup/popup.html; do
  if [ ! -f "$STAGE/chapter2pdf/$required" ]; then
    echo "File wajib tidak ditemukan: $required" >&2
    exit 1
  fi
done

# --- Membuat zip ---
# Memakai Python (zipfile) karena selalu ada di mesin dev dan menulis
# pemisah path dengan forward slash sesuai spesifikasi ZIP. PowerShell
# Compress-Archive memakai backslash dan bisa membuat Chrome gagal membaca
# manifest.json.
if ! command -v python >/dev/null 2>&1; then
  echo "Python tidak ditemukan. Pasang Python 3 lalu jalankan ulang script ini." >&2
  echo "Alternatif manual: buat zip dari isi folder $EXT dengan nama" >&2
  echo "chapter2pdf-v$VERSION.zip, pastikan manifest.json ada di level teratas" >&2
  echo "di dalam folder 'chapter2pdf/'." >&2
  exit 1
fi
python "$ROOT/scripts/_zip_build.py" "$STAGE" "$ZIP" "chapter2pdf"

# Ringkasan
COUNT="$(unzip -l "$ZIP" 2>/dev/null | awk 'NR>3 && $4 {c++} END{print c+0}')"
SIZE="$(du -h "$ZIP" | cut -f1)"
echo
echo "Selesai: $NAME.zip ($COUNT file, $SIZE)"
echo "Upload file ini ke GitHub Releases sebagai aset."
