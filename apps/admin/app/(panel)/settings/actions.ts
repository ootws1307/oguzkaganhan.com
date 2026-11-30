"use server";

import { siteSettingsInputSchema } from "@repo/content";
import { schema } from "@repo/db/server";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";

export async function saveSettings(input: unknown): Promise<ActionResult> {
  try {
    const values = siteSettingsInputSchema.parse(input);
    const { db } = await requireAdmin();
    await db.update(schema.siteSettings).set(values).where(eq(schema.siteSettings.id, true));
    // The name and photo appear on every page, so refresh everything.
    return { ok: true, revalidated: await revalidateSite(["site"]) };
  } catch (error) {
    return failure(error);
  }
}
