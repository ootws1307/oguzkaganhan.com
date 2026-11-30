# oguzkaganhan.com

Bilingual (TR/EN) personal portfolio with an admin panel. Public GitHub repositories are synced automatically, projects can also be added by hand, and every section of the site is edited, reordered and toggled from the admin.

Everything runs on one server with Docker Compose: the two Next.js apps, Postgres, and Caddy for TLS and uploaded files. See [docs/server.md](docs/server.md).

## Structure

```
apps/web          Public site (Next.js 16, next-intl)                 :3000
apps/admin        Admin panel (Next.js 16, shadcn/ui, Better Auth)    :3001
packages/content  zod schemas + locale helpers shared by both apps
packages/db       Drizzle schema, migrations, queries (postgres.js)
packages/ui       Design tokens (Tailwind v4) shared by both apps
deploy/           Production compose file, Caddyfile, deploy script, sync timer
Dockerfile        One image per app (--build-arg APP=web|admin)
```

## Local setup

Requirements: Bun 1.3+, Docker Desktop.

```bash
bun install
bun run db:start          # Postgres on 127.0.0.1:5433, uploads served on :3002
```

1. Create `.env.local` at the repo root with `MIGRATE_DATABASE_URL`, `SITE_READER_PASSWORD` and `APP_ADMIN_PASSWORD` (see `packages/db/migrate.mjs`), then `bun run db:migrate`.
2. Copy `apps/web/.env.example` → `apps/web/.env.local` and `apps/admin/.env.example` → `apps/admin/.env.local` (same `REVALIDATE_SECRET` in both).
3. Admin login needs a GitHub OAuth App with the callback `http://localhost:3001/api/auth/callback/github`. Only the owner's GitHub account exists (created by the access migration); sign-up is disabled.

```bash
bun run dev               # both apps
bun run db:generate       # turn schema changes in packages/db/src/schema.ts into a migration
bun run db:migrate        # apply migrations
```

## Checks

```bash
bun run lint              # Biome
bun run typecheck
bun run test              # bun test (schemas, project resolution, GitHub mapping)
bun run build
```

## How content reaches the site

The site reads Postgres as the `site_reader` role, which row level security limits to visible rows. Reads are cached with `unstable_cache` and tagged with table names (`apps/web/lib/data.ts`). The admin's server actions and the GitHub sync call `POST /api/revalidate` with those tags after writing, so a save shows up on the next page load without a redeploy.

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`: checks, builds both images to GHCR, then runs `deploy/deploy.sh` on the server through a key that can run nothing else.
