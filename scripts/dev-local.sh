#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Dedicated persistent MycoMind home. This is intentionally NOT ~/.mycomind-xx1.
# Prefer the isolated original-tools Python environment when available.
# An explicit MYCOMIND_PYTHON setting always takes precedence.
if [[ -z "${MYCOMIND_PYTHON:-}" ]]; then
  if [[ -x "$HOME/.mycomind-python/bin/python" ]]; then
    export MYCOMIND_PYTHON="$HOME/.mycomind-python/bin/python"
  elif [[ -x "$ROOT/.venv/bin/python" ]]; then
    export MYCOMIND_PYTHON="$ROOT/.venv/bin/python"
  fi
fi

export MYCOMIND_HOME="${MYCOMIND_HOME:-$HOME/.mycomind}"
export MYCOMIND_DB_PATH="${MYCOMIND_DB_PATH:-$MYCOMIND_HOME/db.sqlite}"
export MYCOMIND_APPROVAL_DB="${MYCOMIND_APPROVAL_DB:-$MYCOMIND_HOME/approvals.sqlite}"
export MYCOMIND_DATA_DIR="${MYCOMIND_DATA_DIR:-$MYCOMIND_HOME/original-tools-data}"
export MYCOMIND_PUBLIC_DIR="${MYCOMIND_PUBLIC_DIR:-$MYCOMIND_HOME/original-tools-public}"
export MYCOMIND_PROJECT_PATH="${MYCOMIND_PROJECT_PATH:-$MYCOMIND_HOME/tool-workspace}"
export MYCOMIND_PROJECTS_ROOT="${MYCOMIND_PROJECTS_ROOT:-$MYCOMIND_HOME/workspace/projects}"

# Keep the isolated verification preview separate from XX1's normal ports.
export PORT="${PORT:-4391}"
export MYCOMIND_API_PORT="${MYCOMIND_API_PORT:-$PORT}"
export MYCOMIND_WEB_PORT="${MYCOMIND_WEB_PORT:-5275}"
export MYCOMIND_WEB_ORIGIN="${MYCOMIND_WEB_ORIGIN:-http://127.0.0.1:$MYCOMIND_WEB_PORT}"

mkdir -p "$MYCOMIND_HOME" "$MYCOMIND_DATA_DIR" "$MYCOMIND_PUBLIC_DIR" "$MYCOMIND_PROJECT_PATH" "$MYCOMIND_PROJECTS_ROOT"
printf 'MycoMind data home: %s\n' "$MYCOMIND_HOME"
printf 'MycoMind workspace: %s\n' "$MYCOMIND_PROJECTS_ROOT"
printf 'MycoMind API: http://127.0.0.1:%s\n' "$MYCOMIND_API_PORT"
printf 'MycoMind UI: http://127.0.0.1:%s\n' "$MYCOMIND_WEB_PORT"

exec npm run dev
