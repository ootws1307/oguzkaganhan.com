import { db, schema } from "@repo/db/server";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth, OWNER_GITHUB_ID } from "./better-auth";

/**
 * The signed-in owner, or null. Sign-up is closed, so the owner is the only
 * user; the account check makes a stray session harmless even if that changed.
 */
export async function currentAdmin() {
  // Read the request first: it marks the page dynamic before anything touches the database.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const client = db();
  const [owner] = await client
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(
      and(
        eq(schema.account.userId, session.user.id),
        eq(schema.account.providerId, "github"),
        eq(schema.account.accountId, OWNER_GITHUB_ID),
      ),
    )
    .limit(1);
  return owner ? { db: client, session } : null;
}

/** Every page and server action goes through this. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/login?error=forbidden");
  return admin;
}
