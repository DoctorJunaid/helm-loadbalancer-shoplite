#!/usr/bin/env bash
# Sets up Let's Encrypt Certbot SSL for shoplite.muhammadjunaid.dev and configures monthly auto-renewal cronjob.
# Usage: sudo ./scripts/setup-ssl.sh [domain] [email]
set -euo pipefail

DOMAIN="${1:-shoplite.muhammadjunaid.dev}"
EMAIL="${2:-contact@muhammadjunaid.dev}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "== [1/4] Installing Certbot =="
if ! command -v certbot >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y certbot
fi

echo "== [2/4] Preparing webroot directory =="
sudo mkdir -p /var/www/certbot /etc/letsencrypt

echo "== [3/4] Requesting SSL Certificate for $DOMAIN =="
if docker ps --format '{{.Names}}' | grep -q '^frontend$'; then
  echo "Frontend container is running; using --webroot mode (zero downtime)..."
  sudo certbot certonly --webroot -w /var/www/certbot \
    -d "$DOMAIN" \
    --non-interactive --agree-tos -m "$EMAIL" \
    --keep-until-expiring
  echo "Restarting frontend container to activate HTTPS on port 443..."
  docker restart frontend
else
  echo "Frontend container not running; using --standalone mode..."
  sudo certbot certonly --standalone \
    -d "$DOMAIN" \
    --non-interactive --agree-tos -m "$EMAIL" \
    --keep-until-expiring
fi

echo "== [4/4] Installing Monthly Auto-Renewal Cronjob =="
sudo mkdir -p /opt/shoplite/scripts
sudo cp "$ROOT/scripts/renew-ssl.sh" /opt/shoplite/scripts/renew-ssl.sh
sudo chmod +x /opt/shoplite/scripts/renew-ssl.sh

cat << 'EOF' | sudo tee /etc/cron.d/shoplite-certbot-renew >/dev/null
# Monthly SSL Certificate Renewal for ShopLite (Runs 1st of every month at 03:00 AM)
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
0 3 1 * * root /opt/shoplite/scripts/renew-ssl.sh >> /var/log/shoplite-certbot.log 2>&1
EOF

sudo chmod 644 /etc/cron.d/shoplite-certbot-renew

echo "=== SSL Setup Complete! ==="
echo "Domain: https://$DOMAIN"
echo "Monthly Cronjob installed at: /etc/cron.d/shoplite-certbot-renew"
