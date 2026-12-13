#!/bin/sh
# Восстановление только в новую базу. Основная остаётся нетронутой.
set -eu
file=${1:?Передайте путь к резервной копии}
test -s "$file"
name=restored_$(date -u +%Y%m%d%H%M%S)
docker compose exec -T db createdb -U postgres -O trainer "$name"
docker compose exec -T db pg_restore -U postgres -d "$name" --single-transaction --exit-on-error <"$file"
echo "$name"
