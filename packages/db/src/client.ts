import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as relations from "./relations";
import * as schema from "./schema";

const fullSchema = { ...schema, ...relations };

function connect(url: string) {
  // A handful of connections per app is plenty for one owner and a portfolio's traffic.
  const sql = postgres(url, { max: 5, idle_timeout: 60, connect_timeout: 10 });
  return drizzle(sql, { schema: fullSchema });
}

export type Db = ReturnType<typeof connect>;

const cache = globalThis as unknown as { __db?: Db };

/**
 * The app's one connection pool. Each app connects as its own Postgres role:
 * the site as `site_reader` (reads visible rows only), the admin as `app_admin`.
 */
export function db(): Db {
  if (!cache.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Missing DATABASE_URL");
    cache.__db = connect(url);
  }
  return cache.__db;
}
