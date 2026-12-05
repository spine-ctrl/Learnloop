#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
data="${TEST_PG_DATA:-$root/.test-pg}"
port="${TEST_PG_PORT:-55432}"
host="127.0.0.1"
socket="${TEST_PG_SOCKET:-/tmp/opencode/learnloop-pg}"

mkdir -p "$socket"

ensure_cluster() {
  if [ ! -f "$data/PG_VERSION" ]; then
    mkdir -p "$data"
    initdb -D "$data" -U learnloop -A trust --no-locale --encoding=UTF8 >/dev/null
  fi

  if ! pg_isready -h "$host" -p "$port" -q >/dev/null 2>&1; then
    pg_ctl -D "$data" -l "$data/server.log" \
      -o "-p $port -h $host -k $socket" start >/dev/null
  fi

  for database in learnloop learnloop_test; do
    found="$(psql -h "$host" -p "$port" -U learnloop -d postgres -Atc \
      "SELECT 1 FROM pg_database WHERE datname = '$database'")"
    if [ "$found" != "1" ]; then
      createdb -h "$host" -p "$port" -U learnloop "$database"
    fi
  done
}

case "${1:-ensure}" in
  ensure)
    ensure_cluster
    ;;
  url)
    ensure_cluster
    echo "postgresql+psycopg://learnloop@$host:$port/learnloop_test"
    ;;
  stop)
    if pg_isready -h "$host" -p "$port" -q >/dev/null 2>&1; then
      pg_ctl -D "$data" stop -m fast >/dev/null
    fi
    ;;
  *)
    echo "Usage: $0 [ensure|url|stop]" >&2
    exit 2
    ;;
esac
