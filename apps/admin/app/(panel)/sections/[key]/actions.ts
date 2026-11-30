"use server";

import { type SectionKey, sectionKeys, sectionSchemas } from "@repo/content";
import { schema as tables } from "@repo/db/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";

export async function saveSection(key: SectionKey, input: unknown): Promise<ActionResult> {
  try {
    const sectionKey = z.enum(sectionKeys).parse(key);
    const schema = z.object({
      content: sectionSchemas[sectionKey].content,
      options: sectionSchemas[sectionKey].options,
      is_visible: z.boolean(),
    });
    const values = schema.parse(input);

    const { db } = await requireAdmin();
    await db
      .update(tables.sections)
      .set({ content: values.content, options: values.options, is_visible: values.is_visible })
      .where(eq(tables.sections.key, sectionKey));

    return { ok: true, revalidated: await revalidateSite(["sections"]) };
  } catch (error) {
    return failure(error);
  }
}
