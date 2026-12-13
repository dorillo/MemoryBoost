#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username postgres --dbname memoryboost <<'SQL'
\getenv app_password APP_PASSWORD
CREATE ROLE trainer LOGIN PASSWORD :'app_password';
ALTER SCHEMA public OWNER TO trainer;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SQL
