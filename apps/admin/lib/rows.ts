import type { Db } from "@repo/db/server";
import { schema } from "@repo/db/server";
import { desc, type SQL, sql } from "drizzle-orm";

/** Tables the panel edits generically, by the names the UI and the site's cache tags use. */
export const editable = {
  sections: schema.sections,
  projects: schema.projects,
  project_images: schema.projectImages,
  experiences: schema.experiences,
  skill_groups: schema.skillGroups,
  skills: schema.skills,
  contact_links: schema.contactLinks,
} as const;

type Ordered = (typeof editable)[keyof typeof editable];

/** The position after the last row (optionally within a parent), for appending. */
export async function nextPosition(db: Db, table: Ordered, where?: SQL): Promise<number> {
  const [last] = await db
    .select({ position: table.position })
    .from(table)
    .where(where ?? sql`true`)
    .orderBy(desc(table.position))
    .limit(1);
  return (last?.position ?? -1) + 1;
}
