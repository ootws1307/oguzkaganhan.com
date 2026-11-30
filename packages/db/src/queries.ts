import { parseSection, type Section } from "@repo/content";
import { asc } from "drizzle-orm";
import type { Db } from "./client";
import type { ProjectImage } from "./images";
import { type ProjectRow, type ProjectView, resolveProject } from "./projects";
import { contactLinks, experiences, sections, siteSettings } from "./schema";
import type { Tables } from "./tables";
import type { Experience, SkillGroup } from "./views";

// These read through whatever connection they are given. As `site_reader` (the
// public site) Postgres returns only visible rows; as `app_admin` everything.

export async function getSiteSettings(client: Db): Promise<Tables<"site_settings">> {
  const [row] = await client.select().from(siteSettings).limit(1);
  if (!row) throw new Error("site_settings has no row");
  return row;
}

export async function getSections(client: Db): Promise<Section[]> {
  const rows = await client.select().from(sections).orderBy(asc(sections.position));
  return rows.map(parseSection).filter((s): s is Section => s !== null);
}

export async function getProjects(client: Db): Promise<ProjectView[]> {
  const rows = await client.query.projects.findMany({
    with: { github_repos: true },
    orderBy: (p, { asc }) => [asc(p.position)],
  });
  return (rows as ProjectRow[]).map(resolveProject);
}

export async function getProjectRow(client: Db, id: string): Promise<ProjectRow | null> {
  const row = await client.query.projects.findFirst({
    with: { github_repos: true },
    where: (p, { eq }) => eq(p.id, id),
  });
  return (row as ProjectRow | undefined) ?? null;
}

export async function getProjectBySlug(client: Db, slug: string): Promise<ProjectView | null> {
  const row = await client.query.projects.findFirst({
    with: { github_repos: true },
    where: (p, { eq }) => eq(p.slug, slug),
  });
  return row ? resolveProject(row as ProjectRow) : null;
}

export async function getProjectImages(client: Db, projectId: string): Promise<ProjectImage[]> {
  return (await client.query.projectImages.findMany({
    where: (i, { eq }) => eq(i.project_id, projectId),
    orderBy: (i, { asc }) => [asc(i.position)],
  })) as ProjectImage[];
}

export async function getExperiences(client: Db): Promise<Experience[]> {
  return (await client
    .select()
    .from(experiences)
    .orderBy(asc(experiences.position))) as Experience[];
}

export async function getSkillGroups(client: Db): Promise<SkillGroup[]> {
  return (await client.query.skillGroups.findMany({
    with: { skills: { orderBy: (s, { asc }) => [asc(s.position)] } },
    orderBy: (g, { asc }) => [asc(g.position)],
  })) as SkillGroup[];
}

export async function getContactLinks(client: Db): Promise<Tables<"contact_links">[]> {
  return client.select().from(contactLinks).orderBy(asc(contactLinks.position));
}

/** Every project row with its repo, unresolved; the admin list needs both views. */
export async function getProjectRows(client: Db): Promise<ProjectRow[]> {
  return (await client.query.projects.findMany({
    with: { github_repos: true },
    orderBy: (p, { asc }) => [asc(p.position)],
  })) as ProjectRow[];
}
