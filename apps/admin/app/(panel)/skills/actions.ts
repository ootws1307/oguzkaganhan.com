"use server";

import { localizedText } from "@repo/content";
import { schema } from "@repo/db/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";
import { nextPosition } from "@/lib/rows";

const { skillGroups, skills } = schema;
const TAGS = ["skill_groups", "skills"];

export async function createSkillGroup(): Promise<ActionResult<{ id: string; position: number }>> {
  try {
    const { db } = await requireAdmin();
    const position = await nextPosition(db, skillGroups);
    const [created] = await db
      .insert(skillGroups)
      .values({ name: { tr: "", en: "" }, position })
      .returning({ id: skillGroups.id });
    if (!created) throw new Error("Grup oluşturulamadı.");
    return {
      ok: true,
      revalidated: await revalidateSite(TAGS),
      data: { id: created.id, position },
    };
  } catch (error) {
    return failure(error);
  }
}

export async function renameSkillGroup(id: string, name: unknown): Promise<ActionResult> {
  try {
    const { db } = await requireAdmin();
    await db
      .update(skillGroups)
      .set({ name: localizedText.parse(name) })
      .where(eq(skillGroups.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(TAGS) };
  } catch (error) {
    return failure(error);
  }
}

export async function addSkill(
  groupId: string,
  name: string,
): Promise<ActionResult<{ id: string; position: number }>> {
  try {
    const { db } = await requireAdmin();
    const gid = z.uuid().parse(groupId);
    const skill = z.string().trim().min(1).max(60).parse(name);
    const position = await nextPosition(db, skills, eq(skills.group_id, gid));
    const [created] = await db
      .insert(skills)
      .values({ group_id: gid, name: skill, position })
      .returning({ id: skills.id });
    if (!created) throw new Error("Yetenek eklenemedi.");
    return {
      ok: true,
      revalidated: await revalidateSite(TAGS),
      data: { id: created.id, position },
    };
  } catch (error) {
    return failure(error);
  }
}
