#!/usr/bin/env bash
# One-time import of the content exported from the old host.
# Replaces every content row in one transaction (all or nothing); sign-in tables
# are left alone.
#
#   deploy/import-data.sh <postgres container> <data dump .sql>
set -euo pipefail
container="$1"
dump="$2"

{
  echo "truncate public.site_settings, public.sections, public.github_repos, public.projects,"
  echo "  public.project_images, public.experiences, public.skill_groups, public.skills,"
  echo "  public.contact_links cascade;"
  cat "$dump"
} | docker exec -i "$container" psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction -q
echo "imported $(basename "$dump") into $container"
