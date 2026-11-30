#!/usr/bin/env bash
# Runs on the server as the forced command of the CI deploy key, so that key
# can do this and nothing else. CI sends a short-lived GitHub token on stdin
# to pull the images.
set -euo pipefail
cd /opt/oguzkaganhan

token=$(head -c 1024)
printf '%s' "$token" | docker login ghcr.io -u ootws1307 --password-stdin >/dev/null
trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT

docker compose pull --quiet migrate web admin
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
docker compose ps --format '{{.Service}}: {{.Status}}'
