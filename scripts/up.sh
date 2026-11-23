#!/usr/bin/env bash
# Starts the whole ShopLite stack with plain docker commands.
# Usage: TAG=1.0.0 ./scripts/up.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1   # stops Git Bash on Windows from mangling container paths

TAG="${TAG:-1.0.0}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

[ -f .env ] || { echo "ERROR: .env not found. Copy .env.example to .env first."; exit 1; }

# load .env into this shell (needed for the Postgres health check)
set -a
. <(tr -d '\r' < .env)
set +a
SERVER_NAME="${SERVER_NAME:-shoplite.test}"

# wait up to 60s for a container to report healthy, else print last 20 log lines and fail
wait_healthy() {
  local name="$1" status="unknown"
  local deadline=$((SECONDS + 60))
  echo "Waiting for $name to be healthy..."
  while [ "$SECONDS" -lt "$deadline" ]; do
    status=$(docker inspect --format '{{.State.Health.Status}}' "$name" 2>/dev/null || echo "missing")
    if [ "$status" = "healthy" ]; then
      echo "  $name is healthy"
      return 0
    fi
    sleep 2
  done
  echo "ERROR: $name not healthy after 60s (status: $status)"
  docker logs --tail 20 "$name" || true
  exit 1
}

# backends start on backend-net, then also join frontend-net
start_backend() {
  local svc="$1"
  docker rm -f "$svc" >/dev/null 2>&1 || true
  docker run -d --name "$svc" \
    --network backend-net \
    --env-file .env \
    --restart unless-stopped \
    "shop-$svc:$TAG" >/dev/null
  docker network connect frontend-net "$svc"
}

echo "== Networks and volume =="
docker network inspect frontend-net >/dev/null 2>&1 || docker network create frontend-net
docker network inspect backend-net  >/dev/null 2>&1 || docker network create --internal backend-net
docker volume  inspect pgdata       >/dev/null 2>&1 || docker volume create pgdata

echo "== Tier 1: postgres =="
docker rm -f postgres >/dev/null 2>&1 || true
docker run -d --name postgres \
  --network backend-net \
  --env-file .env \
  -v pgdata:/var/lib/postgresql/data \
  -v "$ROOT/db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" \
  --health-cmd "pg_isready -U $POSTGRES_USER -d $POSTGRES_DB" \
  --health-interval 5s --health-timeout 3s --health-retries 10 \
  --restart unless-stopped \
  postgres:17-alpine >/dev/null
wait_healthy postgres

echo "== Tier 2: backends =="
start_backend catalog
start_backend inventory
start_backend orders
wait_healthy catalog
wait_healthy inventory
wait_healthy orders

echo "== Tier 3: frontend =="
docker rm -f frontend >/dev/null 2>&1 || true
docker run -d --name frontend \
  --network frontend-net \
  -p 80:80 \
  -e SERVER_NAME="$SERVER_NAME" \
  --restart unless-stopped \
  "shop-frontend:$TAG" >/dev/null
wait_healthy frontend

echo "All containers are up. Open http://$SERVER_NAME"