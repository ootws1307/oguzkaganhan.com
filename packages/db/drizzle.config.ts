import { defineConfig } from "drizzle-kit";

// `bun run db:generate` turns schema changes into SQL under ./migrations.
// Migrations run with migrate.mjs (as the database owner), never from the apps.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  schemaFilter: ["public", "auth"],
});
