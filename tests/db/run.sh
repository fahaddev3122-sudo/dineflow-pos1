#!/usr/bin/env bash
# Applies the migrations to a throwaway database and runs the security / money tests.
# Needs PostgreSQL 15+ and a superuser connection (PGHOST/PGUSER/PGPASSWORD as usual).
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=dineflow_test
dropdb --if-exists $DB; createdb $DB
run() { psql -v ON_ERROR_STOP=1 -q -d $DB -f "$1"; }
run tests/db/supabase_shim.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run tests/db/rls_and_orders.sql
echo "DATABASE TESTS PASSED"
