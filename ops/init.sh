#!/bin/sh
set -eu
umask 077
set -C
{
  echo "POSTGRES_PASSWORD=$(openssl rand -hex 32)"
  echo "APP_PASSWORD=$(openssl rand -hex 32)"
  echo "ORIGIN=${1:-http://localhost:8080}"
} >.env
