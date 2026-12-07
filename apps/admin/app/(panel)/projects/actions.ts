"use server";

import { localizedText, projectInputSchema } from "@repo/content";
import { schema } from "@repo/db/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { removeMedia } from "@/lib/media";
import { type ActionResult, failure } from "@/lib/result";
import { revalidateSite } from "@/lib/revalidate";
import { nextPosition } from "@/lib/rows";

const { projects, projectImages } = schema;
const nullIfEmpty = (v: string) => (v.trim() ? v.trim() : null);

export async function setFeatured(id: string, featured: boolean): Promise<ActionResult> {
  try {
    const { db } = await requireAdmin();
    await db
      .update(projects)
      .set({ is_featured: z.boolean().parse(featured) })
      .where(eq(projects.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(["projects"]) };
  } catch (error) {
    return failure(error);
  }
}

/** Creates a hand-added project (id = null) or updates any project. */
export async function saveProject(
  id: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const values = projectInputSchema.parse(input);
    const { db } = await requireAdmin();
    const row = {
      ...values,
      repo_url: nullIfEmpty(values.repo_url),
      live_url: nullIfEmpty(values.live_url),
      app_store_url: nullIfEmpty(values.app_store_url),
      play_store_url: nullIfEmpty(values.play_store_url),
    };

    let projectId = id;
    if (id) {
      await db
        .update(projects)
        .set(row)
        .where(eq(projects.id, z.uuid().parse(id)));
    } else {
      const [created] = await db
        .insert(projects)
        .values({ ...row, source: "custom", position: await nextPosition(db, projects) })
        .returning({ id: projects.id });
      projectId = created?.id ?? null;
    }

    return {
      ok: true,
      revalidated: await revalidateSite(["projects"]),
      data: { id: projectId as string },
    };
  } catch (error) {
    return failure(error);
  }
}

/** Only hand-added projects can be deleted; GitHub ones would come back on the next sync. */
export async function deleteProject(id: string): Promise<ActionResult> {
  try {
    const { db } = await requireAdmin();
    const projectId = z.uuid().parse(id);
    const images = await db
      .select({ path: projectImages.path })
      .from(projectImages)
      .where(eq(projectImages.project_id, projectId));
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.source, "custom")))
      .returning({ id: projects.id });
    if (deleted.length > 0) await removeMedia(images.map((i) => i.path));
    return { ok: true, revalidated: await revalidateSite(["projects", "project_images"]) };
  } catch (error) {
    return failure(error);
  }
}

const imageInput = z.object({
  path: z.string().min(1),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});

export async function addProjectImage(
  projectId: string,
  input: unknown,
): Promise<ActionResult<{ id: string; position: number }>> {
  try {
    const image = imageInput.parse(input);
    const { db } = await requireAdmin();
    const pid = z.uuid().parse(projectId);
    const position = await nextPosition(db, projectImages, eq(projectImages.project_id, pid));
    const [created] = await db
      .insert(projectImages)
      .values({ project_id: pid, ...image, position })
      .returning({ id: projectImages.id });
    if (!created) throw new Error("Görsel kaydedilemedi.");
    return {
      ok: true,
      revalidated: await revalidateSite(["project_images"]),
      data: { id: created.id, position },
    };
  } catch (error) {
    return failure(error);
  }
}

export async function updateProjectImageAlt(id: string, alt: unknown): Promise<ActionResult> {
  try {
    const { db } = await requireAdmin();
    await db
      .update(projectImages)
      .set({ alt: localizedText.parse(alt) })
      .where(eq(projectImages.id, z.uuid().parse(id)));
    return { ok: true, revalidated: await revalidateSite(["project_images"]) };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteProjectImage(id: string): Promise<ActionResult> {
  try {
    const { db } = await requireAdmin();
    const [deleted] = await db
      .delete(projectImages)
      .where(eq(projectImages.id, z.uuid().parse(id)))
      .returning({ path: projectImages.path });
    if (!deleted) throw new Error("Görsel bulunamadı.");
    await removeMedia([deleted.path]);
    return { ok: true, revalidated: await revalidateSite(["project_images"]) };
  } catch (error) {
    return failure(error);
  }
}
