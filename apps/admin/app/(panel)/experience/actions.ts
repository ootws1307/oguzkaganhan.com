"use server";

import { experienceInputSchema } from "@repo/content";
import { schema } from "@repo/db/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";
import { nextPosition } from "@/lib/rows";

const { experiences } = schema;

export async function saveExperience(
  id: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const values = experienceInputSchema.parse(input);
    const { db } = await requireAdmin();
    const row = { ...values, url: values.url || null };

    if (id) {
      await db
        .update(experiences)
        .set(row)
        .where(eq(experiences.id, z.uuid().parse(id)));
      return { ok: true, revalidated: await revalidateSite(["experiences"]), data: { id } };
    }

    const [created] = await db
      .insert(experiences)
      .values({ ...row, position: await nextPosition(db, experiences) })
      .returning({ id: experiences.id });
    if (!created) throw new Error("Kayıt oluşturulamadı.");
    return {
      ok: true,
      revalidated: await revalidateSite(["experiences"]),
      data: { id: created.id },
    };
  } catch (error) {
    return failure(error);
  }
}
