#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -f settings.yml ]; then
  umask 077
  python3 - <<'PYSECRET'
from pathlib import Path
import secrets
p = Path('settings.yml.example')
Path('settings.yml').write_text(p.read_text().replace('REPLACE_WITH_RANDOM_SECRET', secrets.token_hex(32)))
PYSECRET
fi
docker compose -f compose.yaml up -d
