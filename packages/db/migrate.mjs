// Applies ./migrations as the database owner, then sets the login passwords of
// the two app roles from the environment. Plain JS so the production image can
// run it with node, without a TypeScript toolchain.
//
//   MIGRATE_DATABASE_URL   owner connection (postgres superuser)
//   SITE_READER_PASSWORD   password for the public site's role
//   APP_ADMIN_PASSWORD     password for the admin panel's role
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.MIGRATE_DATABASE_URL;
if (!url) throw new Error("Missing MIGRATE_DATABASE_URL");

const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(sql), {
    migrationsFolder: fileURLToPath(new URL("./migrations", import.meta.url)),
  });

  for (const [role, envName] of [
    ["site_reader", "SITE_READER_PASSWORD"],
    ["app_admin", "APP_ADMIN_PASSWORD"],
  ]) {
    const password = process.env[envName];
    if (!password) throw new Error(`Missing ${envName}`);
    // ALTER ROLE takes no bind parameters; format(%L) quotes the value safely.
    const [{ stmt }] =
      await sql`select format('alter role %I login password %L', ${role}::text, ${password}::text) as stmt`;
    await sql.unsafe(stmt);
  }
  console.log("migrations applied, role passwords set");
} finally {
  await sql.end();
}
