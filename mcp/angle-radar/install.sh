#!/usr/bin/env bash
# Cài Angle Radar MCP vào máy/VPS. Chạy: bash install.sh [DEST]
# Mặc định DEST=$HOME/angle-radar
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${1:-$HOME/angle-radar}"

mkdir -p "$DEST" "$DEST/data/raw" "$DEST/data/data"
echo "==> Copy kit -> $DEST"
cp -f "$SRC/server.py" "$SRC/engine.py" "$SRC/classify.py" "$SRC/requirements.txt" "$SRC/test_client.py" "$DEST/"
mkdir -p "$DEST/assets" "$DEST/mcp-configs"
cp -f "$SRC/assets/filters.json" "$DEST/assets/"
cp -f "$SRC"/mcp-configs/* "$DEST/mcp-configs/" 2>/dev/null || true

PY="${PYTHON_BIN:-python3}"
echo "==> Cài Python packages (playwright, pillow)"
"$PY" -m pip install --quiet --upgrade pip >/dev/null 2>&1 || true
"$PY" -m pip install --quiet -r "$DEST/requirements.txt"

echo "==> Cài Chromium cho Playwright (1 lần, ~150MB)"
"$PY" -m playwright install chromium

cat <<EOF

XONG. Đường dẫn:
  server : $DEST/server.py
  data   : $DEST/data

Kiểm tra nhanh:
  python3 $DEST/test_client.py --server $DEST/server.py

Thêm vào agent (ví dụ Claude Code, chạy trong thư mục project):
  claude mcp add angle-radar \\
    -e ANGLE_RADAR_HOME=$DEST/data \\
    -e ANGLE_RADAR_PUBLISH_DIR=<thư-mục-public-của-web-app> \\
    -- python3 $DEST/server.py
EOF
