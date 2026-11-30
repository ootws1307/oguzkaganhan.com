"use server";

import { contactLinkInputSchema } from "@repo/content";
import { schema } from "@repo/db/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";
import { nextPosition } from "@/lib/rows";

const { contactLinks } = schema;

export async function createContactLink(): Promise<ActionResult<{ id: string; position: number }>> {
  try {
    const { db } = await requireAdmin();
    const position = await nextPosition(db, contactLinks);
    // Starts hidden so a half-filled link never reaches the site.
    const [created] = await db
      .insert(contactLinks)
      .values({
        kind: "website",
        label: "Yeni bağlantı",
        url: "https://",
        is_visible: false,
        position,
      })
      .returning({ id: contactLinks.id });
    if (!created) throw new Error("Bağlantı oluşturulamadı.");
    return { ok: true, revalidated: false, data: { id: created.id, position } };
  } catch (error) {
    return failure(error);
  }
}

export async function updateContactLink(id: string, input: unknown): Promise<ActionResult> {
  try {
    const values = contactLinkInputSchema.parse(input);
    const { db } = await requireAdmin();
    await db
      .update(contactLinks)
      .set(values)
      .where(eq(contactLinks.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(["contact_links"]) };
  } catch (error) {
    return failure(error);
  }
}
