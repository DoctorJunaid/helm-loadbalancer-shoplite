#!/usr/bin/env bash
# Deploys ShopLite from AWS ECR on the cloud VM with rolling updates.
# Usage: IMAGE_TAG=<commit SHA> /opt/shoplite/deploy.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1

# Rule 1: Refuse to run without IMAGE_TAG
: "${IMAGE_TAG:?ERROR: IMAGE_TAG environment variable is required. Example: IMAGE_TAG=abc1234 ./scripts/deploy.sh}"

AWS_REGION="${AWS_REGION:-eu-north-1}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$SCRIPT_DIR/.env" ]; then
  ROOT="$SCRIPT_DIR"
else
  ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
fi
cd "$ROOT"

[ -f .env ] || { echo "ERROR: .env not found in $ROOT"; exit 1; }

# Load production .env
set -a
. <(tr -d '\r' < .env)
set +a

ACCOUNT_ID="${AWS_ACCOUNT_ID:-$(aws sts get-caller-identity --query Account --output text 2>/dev/null || echo '')}"
if [ -z "$ACCOUNT_ID" ]; then
  echo "ERROR: Unable to determine AWS Account ID. Set AWS_ACCOUNT_ID in .env or configure IAM role."
  exit 1
fi

REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
SERVER_NAME="${SERVER_NAME:-shoplite.test}"

echo "== [1/6] Logging into AWS ECR =="
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY"

echo "== [2/6] Pre-pulling all four images before stopping anything =="
# Rule 3: docker pull all four images first, so a wrong tag fails before anything is stopped
SERVICES=("catalog" "inventory" "orders" "frontend")
for svc in "${SERVICES[@]}"; do
  img="$REGISTRY/shoplite/$svc:$IMAGE_TAG"
  echo "Pulling $img..."
  docker pull "$img"
done

# Helper: wait up to 60s for health
wait_healthy() {
  local name="$1" status="unknown"
  local deadline=$((SECONDS + 60))
  echo "Waiting for $name to report healthy..."
  while [ "$SECONDS" -lt "$deadline" ]; do
    status=$(docker inspect --format '{{.State.Health.Status}}' "$name" 2>/dev/null || echo "missing")
    if [ "$status" = "healthy" ]; then
      echo "  $name is healthy"
      return 0
    fi
    sleep 2
  done
  echo "ERROR: $name failed health check within 60s (status: $status)"
  docker logs --tail 20 "$name" || true
  exit 1
}

# Networks & volume
docker network inspect frontend-net >/dev/null 2>&1 || docker network create frontend-net
docker network inspect backend-net  >/dev/null 2>&1 || docker network create --internal backend-net
docker volume  inspect pgdata       >/dev/null 2>&1 || docker volume create pgdata

echo "== [3/6] Verifying Database Tier =="
# Rule 4: Leave Postgres running if it already is
if ! docker ps --format '{{.Names}}' | grep -q '^postgres$'; then
  echo "Starting postgres..."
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
else
  echo "Postgres is already running, keeping active."
fi

echo "== [4/6] Rolling update: Replacing backends =="
deploy_backend() {
  local svc="$1"
  local img="$REGISTRY/shoplite/$svc:$IMAGE_TAG"
  echo "Updating $svc to $IMAGE_TAG..."
  docker rm -f "$svc" >/dev/null 2>&1 || true
  docker run -d --name "$svc" \
    --network backend-net \
    --env-file .env \
    --restart unless-stopped \
    "$img" >/dev/null
  docker network connect frontend-net "$svc"
  wait_healthy "$svc"
}

deploy_backend catalog
deploy_backend inventory
deploy_backend orders

echo "== [5/6] Rolling update: Replacing frontend =="
sudo mkdir -p /etc/letsencrypt /var/www/certbot
docker rm -f frontend >/dev/null 2>&1 || true
docker run -d --name frontend \
  --network frontend-net \
  -p 80:80 \
  -p 443:443 \
  -v /etc/letsencrypt:/etc/letsencrypt:ro \
  -v /var/www/certbot:/var/www/certbot \
  -e SERVER_NAME="$SERVER_NAME" \
  --restart unless-stopped \
  "$REGISTRY/shoplite/frontend:$IMAGE_TAG" >/dev/null
wait_healthy frontend

# Rule 5: Wait for frontend to answer /api/catalog/health, exit non-zero if it doesn't within 60s
echo "== Verifying end-to-end smoke test =="
smoke_deadline=$((SECONDS + 60))
smoke_passed=false
while [ "$SECONDS" -lt "$smoke_deadline" ]; do
  if curl -sf -H "Host: $SERVER_NAME" "http://127.0.0.1/api/catalog/health" | grep -q '"status":"ok"'; then
    smoke_passed=true
    break
  fi
  sleep 2
done

if [ "$smoke_passed" = false ]; then
  echo "ERROR: Smoke test failed: /api/catalog/health did not return ok within 60 seconds."
  exit 1
fi
echo "Smoke test passed! Application successfully responding on http://$SERVER_NAME"

# Rule 6: Remove unused images older than 7 days
echo "== [6/6] Pruning unused images older than 7 days =="
docker image prune -af --filter until=168h || true

echo "=== Deployment of tag $IMAGE_TAG completed successfully! ==="
