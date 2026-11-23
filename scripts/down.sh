#!/usr/bin/env bash
# Stops and removes containers and networks. Keeps the pgdata volume
# unless --purge is passed.
# Usage: ./scripts/down.sh [--purge]
set -uo pipefail
export MSYS_NO_PATHCONV=1

PURGE=false
if [ "${1:-}" = "--purge" ]; then
  PURGE=true
fi

for c in frontend orders inventory catalog postgres; do
  if docker rm -f "$c" >/dev/null 2>&1; then
    echo "removed container $c"
  fi
done

for n in frontend-net backend-net; do
  if docker network rm "$n" >/dev/null 2>&1; then
    echo "removed network $n"
  fi
done

if [ "$PURGE" = true ]; then
  if docker volume rm pgdata >/dev/null 2>&1; then
    echo "removed volume pgdata (data deleted)"
  fi
else
  echo "kept volume pgdata (use --purge to delete data)"
fi