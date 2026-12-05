#!/usr/bin/env bash
# Runs ON the server (from .github/workflows/deploy.yml, over SSH). Expects in /tmp:
#   unscripted-api.tar.gz   the API source          unscripted-dist.tar.gz   the built frontend
# Touches only /opt/unscripted, /var/www/unscripted and the unscripted-api container: the server is shared.
set -euo pipefail

APP=/opt/unscripted
WEB=/var/www/unscripted
NAME=unscripted-api
PORT=8010

# The logs of a public repo are public: never print connection strings or keys.
redact() { sed -E 's#(postgres(ql)?(\+asyncpg)?://)[^ @]+@#\1***@#g; s#(key|token|password|secret)=[^ &]+#\1=***#Ig'; }

[ -f "$APP/.env" ] || { echo "Missing $APP/.env (the server keeps the secrets)"; exit 1; }
[ -s /tmp/unscripted-api.tar.gz ] && [ -s /tmp/unscripted-dist.tar.gz ] || { echo "The release files are missing in /tmp"; exit 1; }

echo "== check the frontend release"
sudo rm -rf "$WEB.new"
sudo mkdir -p "$WEB.new" && sudo chown "$(id -u):$(id -g)" "$WEB.new"
tar -xzf /tmp/unscripted-dist.tar.gz -C "$WEB.new"
[ -f "$WEB.new/index.html" ] || { echo "The frontend release has no index.html"; exit 1; }
chmod -R a+rX "$WEB.new"

echo "== build the API image"
rm -rf "$APP/src_new" && mkdir -p "$APP/src_new"
tar -xzf /tmp/unscripted-api.tar.gz -C "$APP/src_new"
docker build -q -t unscripted-api:new "$APP/src_new" >/dev/null

run_container() {
  docker run -d --name "$NAME" --restart unless-stopped --env-file "$APP/.env" \
    -p "127.0.0.1:$PORT:7860" --memory 700m "$1" >/dev/null
}
healthy() {
  local code
  for _ in $(seq 1 18); do
    code=$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/scenarios" || true)
    [ "$code" = 200 ] && return 0
    sleep 5
  done
  return 1
}

echo "== switch the API"
# Images are kept by name, never by ID: :live is the version that last passed its health check,
# :prev is what we go back to if the new one fails. (There is no :prev on the very first deploy.)
if docker image inspect unscripted-api:live >/dev/null 2>&1; then
  docker tag unscripted-api:live unscripted-api:prev
fi
docker rm -f "$NAME" >/dev/null 2>&1 || true
run_container unscripted-api:new
if ! healthy; then
  echo "The new version did not become healthy. Last log lines:"
  docker logs --tail 40 "$NAME" 2>&1 | redact || true
  docker rm -f "$NAME" >/dev/null
  if docker image inspect unscripted-api:prev >/dev/null 2>&1; then
    echo "Rolling back to the previous version"
    run_container unscripted-api:prev
    healthy && echo "Rolled back: the previous version is running" || echo "The previous version is also unhealthy"
  fi
  sudo rm -rf "$WEB.new"
  exit 1
fi
echo "API healthy"
docker tag unscripted-api:new unscripted-api:live

echo "== switch the frontend"
sudo rm -rf "$WEB.old"
[ -d "$WEB" ] && sudo mv "$WEB" "$WEB.old"
sudo mv "$WEB.new" "$WEB"
sudo rm -rf "$WEB.old"

rm -rf "$APP/src_new" /tmp/unscripted-api.tar.gz /tmp/unscripted-dist.tar.gz
echo "== done: $NAME is $(docker inspect -f '{{.State.Status}}' "$NAME")"
