#!/usr/bin/env bash
# Builds, tags, and pushes all four ShopLite images to AWS ECR.
# Usage: ./scripts/push.sh
set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-south-1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Determine Git commit SHA as the immutable tag
TAG="$(git rev-parse --short HEAD)"
echo "Target Image Tag (Git Commit SHA): $TAG"

# Get AWS Account ID and Registry URL
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
echo "ECR Registry: $REGISTRY"

echo "== Logging into AWS ECR =="
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY"

SERVICES=("frontend" "catalog" "inventory" "orders")

for svc in "${SERVICES[@]}"; do
  local_img="shop-$svc:1.0.0"
  remote_img="$REGISTRY/shoplite/$svc:$TAG"
  
  echo "== Tagging and Pushing $svc =="
  docker tag "$local_img" "$remote_img"
  docker push "$remote_img"
done

echo "== All 4 images pushed successfully with tag: $TAG =="
echo "Check scan findings with:"
echo "aws ecr describe-image-scan-findings --repository-name shoplite/catalog --image-id imageTag=$TAG"
