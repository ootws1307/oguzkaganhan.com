import { timingSafeEqual } from "node:crypto";
import { db } from "@repo/db/server";
import { runGithubSync } from "@/lib/github-sync";

// The server's systemd timer calls this every 6 hours with the shared secret.
// The admin's "Sync now" button calls runGithubSync directly instead.

function authorized(request: Request): boolean {
  const expected = process.env.SYNC_SECRET;
  const given = request.headers.get("x-sync-secret");
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return Response.json({ ok: true, ...(await runGithubSync(db())) });
  } catch (error) {
    console.error("github sync failed:", error);
    return Response.json({ ok: false, error: "Sync failed" }, { status: 500 });
  }
}
