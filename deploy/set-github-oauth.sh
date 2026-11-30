#!/usr/bin/env bash
# Puts the production GitHub OAuth App's client id and secret into the server's
# .env and restarts the admin. The secret is typed hidden and goes straight to
# the server over SSH; it is never printed or written on this Mac.
#
#   deploy/set-github-oauth.sh            (uses the ssh host "han")
set -euo pipefail
host="${1:-han}"

read -r -p "GitHub OAuth Client ID: " client_id
read -r -s -p "GitHub OAuth Client secret (hidden): " client_secret
echo
[[ "$client_id" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "That client id looks wrong." >&2; exit 1; }
[[ "$client_secret" =~ ^[A-Za-z0-9]+$ ]] || { echo "That secret looks wrong." >&2; exit 1; }

printf '%s\n%s\n' "$client_id" "$client_secret" | ssh "$host" '
  set -e
  read -r id; read -r secret
  cd /opt/oguzkaganhan
  sed -i "s|^GITHUB_CLIENT_ID=.*|GITHUB_CLIENT_ID=$id|; s|^GITHUB_CLIENT_SECRET=.*|GITHUB_CLIENT_SECRET=$secret|" .env
  if docker compose ps --status running --services 2>/dev/null | grep -qx admin; then
    docker compose up -d admin >/dev/null
    echo "Saved; admin restarted."
  else
    echo "Saved."
  fi
'
