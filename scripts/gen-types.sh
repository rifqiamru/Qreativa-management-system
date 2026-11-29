#!/usr/bin/env bash
# Rebuild src/types/database.ts from the migrations using a local PostgreSQL.
# On a real project you may instead run: npx supabase gen types typescript --project-id <ref>
set -euo pipefail
export PGCONNECT_TIMEOUT=10
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_URL="${DATABASE_ADMIN_URL:-postgres://postgres:postgres@localhost:5432/postgres}"
BASE="${ADMIN_URL%/*}"
DB="qms_types_$$"
psql "$ADMIN_URL" -qX -c "create database $DB" >/dev/null
trap 'psql "$ADMIN_URL" -qX -c "drop database if exists $DB with (force)" >/dev/null' EXIT
sed "s/current_database_placeholder/$DB/" "$ROOT/supabase/tests/00_supabase_stub.sql" | psql "$BASE/$DB" -qX -v ON_ERROR_STOP=1 >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  { echo "set role migrator;"; cat "$f"; } | psql "$BASE/$DB" -qX -v ON_ERROR_STOP=1 >/dev/null
done
mkdir -p "$ROOT/src/types"
DATABASE_URL="$BASE/$DB" python3 "$ROOT/scripts/gen-db-types.py" > "$ROOT/src/types/database.ts"
echo "Generated src/types/database.ts"
