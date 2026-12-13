#!/usr/bin/env bash
# Start the game. Binds to all interfaces so phones on the same Wi-Fi can join.
set -e
cd "$(dirname "$0")"
PORT="${1:-8765}"
BIND="${BIND:-0.0.0.0}"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"

echo "進撃 RHYTHM"
echo "  本机   http://127.0.0.1:${PORT}/"
if [ -n "$IP" ]; then
  echo "  手机   http://${IP}:${PORT}/   （同一 Wi-Fi）"
fi
echo "Ctrl+C 停止"
if [ "${2:-}" = "--open" ] && command -v open >/dev/null 2>&1; then
  ( sleep 0.6; open "http://127.0.0.1:${PORT}/" ) &
fi
exec python3 -m http.server "$PORT" --bind "$BIND"
