#!/usr/bin/env bash
# One-time setup, run ON the server by a person with sudo:  bash server-setup.sh "<deploy public key>"
#  1. lets the GitHub Actions deploy key log in    2. creates the app folders
#  3. adds the unscripted.quadgentics.com site to Caddy (backup, validate, then reload; other sites are untouched)
# Safe to run again: every step checks first.
set -euo pipefail
DOMAIN="${DOMAIN:-unscripted.quadgentics.com}"
PUBKEY="${1:-}"

if [ -n "$PUBKEY" ]; then
  install -m 700 -d ~/.ssh
  touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
  grep -qF "$PUBKEY" ~/.ssh/authorized_keys || { echo "$PUBKEY" >> ~/.ssh/authorized_keys; echo "deploy key added"; }
fi

sudo mkdir -p /opt/unscripted /var/www/unscripted
sudo chown "$(id -u):$(id -g)" /opt/unscripted /var/www/unscripted
[ -f /opt/unscripted/.env ] || echo "NOTE: /opt/unscripted/.env does not exist yet (database, API keys, ADMIN_PASSWORD, AUTH_SECRET)"

if grep -q "^$DOMAIN" /etc/caddy/Caddyfile; then
  echo "Caddy already serves $DOMAIN"
else
  sudo cp -p /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak-before-unscripted-$(date +%Y%m%d-%H%M%S)"
  cp /etc/caddy/Caddyfile /tmp/Caddyfile.new
  cat >> /tmp/Caddyfile.new <<CADDY

$DOMAIN {
	encode zstd gzip

	# API, story stream (SSE) and uploaded images
	handle /api/* {
		reverse_proxy 127.0.0.1:8010 {
			flush_interval -1
		}
	}

	# The React app; unknown paths (/studio, /play, /admin) fall back to index.html
	handle {
		root * /var/www/unscripted
		try_files {path} /index.html
		file_server
	}
}
CADDY
  sudo caddy validate --config /tmp/Caddyfile.new
  sudo cp /tmp/Caddyfile.new /etc/caddy/Caddyfile && rm /tmp/Caddyfile.new
  sudo systemctl reload caddy
  echo "Caddy now serves $DOMAIN (DNS: an A record must point it to this server)"
fi
