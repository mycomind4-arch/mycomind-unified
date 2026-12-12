#!/bin/zsh
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
if [[ ! -x "$ROOT/.venv/bin/uvicorn" ]]; then
  echo "Python environment missing. Run: python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt"
  exit 1
fi
if [[ ! -d "$ROOT/node_modules" ]]; then
  echo "Node dependencies missing. Run: npm install"
  exit 1
fi
mkdir -p "$ROOT/.logs"
"$ROOT/.venv/bin/uvicorn" backend.main:app --host 127.0.0.1 --port 4326 > "$ROOT/.logs/api.log" 2>&1 &
API_PID=$!
cleanup() { kill "$API_PID" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
npm run dev
