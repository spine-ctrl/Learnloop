#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

python_bin="$root/.venv/bin/python"
ruff_bin="$root/.venv/bin/ruff"

if [ ! -x "$python_bin" ]; then
  echo "Run ./scripts/setup.sh first." >&2
  exit 1
fi
if [ ! -d "$root/web/node_modules" ]; then
  echo "Run ./scripts/setup.sh first." >&2
  exit 1
fi

chmod +x "$root/scripts/test-db.sh"
TEST_DATABASE_URL="$("$root/scripts/test-db.sh" url)"
export TEST_DATABASE_URL
trap '"$root/scripts/test-db.sh" stop' EXIT

(
  cd "$root/backend"
  "$ruff_bin" check --config pyproject.toml .
  "$python_bin" -m pytest -q
)

(
  cd "$root/web"
  npm run lint
  npm run test
  npm run build
)
