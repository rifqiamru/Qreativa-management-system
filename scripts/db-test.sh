#!/usr/bin/env bash
# Apply all migrations to a throw-away PostgreSQL database (as a NON-superuser,
# like Supabase) and run the SQL integration tests in supabase/tests.
# Usage: DATABASE_ADMIN_URL=postgres://postgres:postgres@localhost:5432/postgres scripts/db-test.sh
set -euo pipefail
export PGCONNECT_TIMEOUT=10
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_URL="${DATABASE_ADMIN_URL:-postgres://postgres:postgres@localhost:5432/postgres}"
DB="qms_test_$$"
BASE="${ADMIN_URL%/*}"
psql "$ADMIN_URL" -qX -c "create database $DB" >/dev/null
if [ -z "${KEEP_DB:-}" ]; then
  trap 'psql "$ADMIN_URL" -qX -c "drop database if exists $DB with (force)" >/dev/null' EXIT
else
  echo "Keeping database $DB"
fi
URL="$BASE/$DB"
sed "s/current_database_placeholder/$DB/" "$ROOT/supabase/tests/00_supabase_stub.sql" | psql "$URL" -qX -v ON_ERROR_STOP=1 >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate: $(basename "$f")"
  { echo "set role migrator;"; cat "$f"; } | psql "$URL" -qX -v ON_ERROR_STOP=1 >/dev/null
done
for f in "$ROOT"/supabase/tests/[1-9]*.sql; do
  echo "test:    $(basename "$f")"
  psql "$URL" -qX -v ON_ERROR_STOP=1 -o /dev/null -f "$f"
done
echo "All database tests passed."
