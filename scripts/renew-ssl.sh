#!/usr/bin/env bash
# Monthly Certbot renewal script for ShopLite.
# Invoked automatically by /etc/cron.d/shoplite-certbot-renew on the 1st of every month.
set -euo pipefail

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting monthly Certbot SSL renewal check..."

certbot renew --quiet

if docker ps --format '{{.Names}}' | grep -q '^frontend$'; then
  echo "Reloading Nginx inside frontend container..."
  docker exec frontend nginx -s reload
fi

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] SSL renewal check completed."
