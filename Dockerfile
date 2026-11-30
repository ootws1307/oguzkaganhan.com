# One image per app: docker build --build-arg APP=web (or admin) .
# Bun installs and builds; the image runs Next.js's standalone server on Node.

FROM node:22-alpine AS base
COPY --from=oven/bun:1.3.2-alpine /usr/local/bin/bun /usr/local/bin/bun
ENV NEXT_TELEMETRY_DISABLED=1

# Dependencies first, so source edits reuse this layer.
FROM base AS deps
WORKDIR /repo
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/config/package.json packages/config/
COPY packages/content/package.json packages/content/
COPY packages/db/package.json packages/db/
COPY packages/ui/package.json packages/ui/
RUN bun install --frozen-lockfile

FROM deps AS build
ARG APP
# Inlined into the bundle at build time.
ARG NEXT_PUBLIC_SITE_URL=https://oguzkaganhan.com
ARG NEXT_PUBLIC_MEDIA_URL=https://oguzkaganhan.com/media
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_MEDIA_URL=$NEXT_PUBLIC_MEDIA_URL
COPY . .
RUN bun run --cwd apps/$APP build
# The migration runner travels in the admin image as one self-contained file.
RUN bun build packages/db/migrate.mjs --target=node --outfile=/out/migrate/migrate.mjs \
 && cp -r packages/db/migrations /out/migrate/migrations

FROM node:22-alpine AS run
ARG APP
ENV APP=$APP NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# A fixed unprivileged user; the media volume is created owned by it.
RUN addgroup -S -g 1001 app && adduser -S -u 1001 -G app app \
 && mkdir -p /data/media && chown app:app /data/media
COPY --from=build --chown=app:app /repo/apps/$APP/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/$APP/.next/static ./apps/$APP/.next/static
COPY --from=build --chown=app:app /out/migrate ./migrate
USER app
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/$APP/server.js"]
