"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { runGithubSync } from "@/lib/github-sync";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";
import { editable } from "@/lib/rows";

// Generic row operations shared by every register. Table names are whitelisted
// here; requireAdmin() decides whether the caller may write at all.

const orderedTables = z.enum([
  "sections",
  "projects",
  "project_images",
  "experiences",
  "skill_groups",
  "skills",
  "contact_links",
]);
const visibleTables = z.enum([
  "sections",
  "projects",
  "experiences",
  "skill_groups",
  "contact_links",
]);
const deletableTables = z.enum([
  "projects",
  "project_images",
  "experiences",
  "skill_groups",
  "skills",
  "contact_links",
]);

/** Which cached tables on the site a change to `table` affects. */
function tagsFor(table: string): string[] {
  if (table === "skills" || table === "skill_groups") return ["skills", "skill_groups"];
  if (table === "project_images") return ["project_images", "projects"];
  return [table];
}

export async function reorderRows(table: string, ids: string[]): Promise<ActionResult> {
  try {
    const t = orderedTables.parse(table);
    const list = z.array(z.uuid()).max(500).parse(ids);
    const { db } = await requireAdmin();
    const target = editable[t];
    await db.transaction(async (tx) => {
      for (const [position, id] of list.entries()) {
        await tx.update(target).set({ position }).where(eq(target.id, id));
      }
    });
    return { ok: true, revalidated: await revalidateSite(tagsFor(t)) };
  } catch (error) {
    return failure(error);
  }
}

export async function setVisible(
  table: string,
  id: string,
  visible: boolean,
): Promise<ActionResult> {
  try {
    const t = visibleTables.parse(table);
    const { db } = await requireAdmin();
    const target = editable[t];
    await db
      .update(target)
      .set({ is_visible: z.boolean().parse(visible) })
      .where(eq(target.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(tagsFor(t)) };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteRow(table: string, id: string): Promise<ActionResult> {
  try {
    const t = deletableTables.parse(table);
    const { db } = await requireAdmin();
    const target = editable[t];
    await db.delete(target).where(eq(target.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(tagsFor(t)) };
  } catch (error) {
    return failure(error);
  }
}

/** Runs the GitHub sync now, as the signed-in admin. */
export async function syncGithub(): Promise<
  ActionResult<{ fetched: number; created: number; removed: number }>
> {
  try {
    const { db } = await requireAdmin();
    const result = await runGithubSync(db);
    return {
      ok: true,
      revalidated: result.revalidated,
      data: { fetched: result.fetched, created: result.created, removed: result.removed },
    };
  } catch (error) {
    return failure(error);
  }
}
