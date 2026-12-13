#!/bin/sh
set -eu
umask 077
mkdir -p backups
file=backups/mb-$(date -u +%Y%m%dT%H%M%SZ).dump
test ! -e "$file"
docker compose exec -T db pg_dump -U postgres -Fc "${MB_DATABASE:-memoryboost}" >"$file.tmp"
docker compose exec -T db pg_restore --list <"$file.tmp" >/dev/null
mv "$file.tmp" "$file"
echo "$file"
