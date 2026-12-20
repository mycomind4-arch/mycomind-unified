#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -f dist/web/index.html || { echo "Run npm run build first." >&2; exit 1; }
export MYCOMIND_HOME="${MYCOMIND_HOME:-$HOME/.mycomind}"
export PORT="${PORT:-4392}"
export MYCOMIND_API_PORT="${MYCOMIND_API_PORT:-$PORT}"
export MYCOMIND_WEB_PORT="${MYCOMIND_WEB_PORT:-5276}"
export MYCOMIND_WEB_ORIGIN="http://127.0.0.1:$MYCOMIND_WEB_PORT"
echo "MycoMind production UI: $MYCOMIND_WEB_ORIGIN"
echo "Local data: $MYCOMIND_HOME"
exec ./node_modules/.bin/concurrently -k -n api,web \
  "./node_modules/.bin/tsx apps/server/src/index.ts" \
  "./node_modules/.bin/vite preview --config apps/web/vite.config.ts --host 127.0.0.1 --port $MYCOMIND_WEB_PORT --strictPort"
