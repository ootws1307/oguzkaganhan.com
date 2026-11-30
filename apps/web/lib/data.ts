import {
  db,
  getContactLinks,
  getExperiences,
  getProjectBySlug,
  getProjectImages,
  getProjects,
  getSections,
  getSiteSettings,
  getSkillGroups,
} from "@repo/db/server";
import { unstable_cache } from "next/cache";
import { cache } from "react";

/**
 * Every read is cached and tagged with the tables it touches, plus the umbrella
 * tag "site". The admin panel and the GitHub sync call /api/revalidate with
 * table names after they write, so pages refresh without a redeploy.
 * The connection is the `site_reader` role: Postgres returns visible rows only.
 */
const tagged = <A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  key: string,
  tables: string[],
) => unstable_cache(fn, [key], { tags: ["site", ...tables] });

const settings = tagged(() => getSiteSettings(db()), "site_settings", ["site_settings"]);
const sections = tagged(() => getSections(db()), "sections", ["sections"]);
const projects = tagged(() => getProjects(db()), "projects", ["projects", "github_repos"]);
const experiences = tagged(() => getExperiences(db()), "experiences", ["experiences"]);
const skillGroups = tagged(() => getSkillGroups(db()), "skill_groups", ["skill_groups", "skills"]);
const contactLinks = tagged(() => getContactLinks(db()), "contact_links", ["contact_links"]);
const projectBySlug = tagged((slug: string) => getProjectBySlug(db(), slug), "project_by_slug", [
  "projects",
  "github_repos",
]);
const projectImages = tagged(
  (projectId: string) => getProjectImages(db(), projectId),
  "project_images",
  ["project_images", "projects"],
);

export const loadSite = cache(async () => {
  const [s, sec, p, e, sg, c] = await Promise.all([
    settings(),
    sections(),
    projects(),
    experiences(),
    skillGroups(),
    contactLinks(),
  ]);
  return {
    settings: s,
    sections: sec,
    projects: p,
    experiences: e,
    skillGroups: sg,
    contactLinks: c,
  };
});

export type SiteData = Awaited<ReturnType<typeof loadSite>>;

export const loadProject = cache(async (slug: string) => {
  const project = await projectBySlug(slug);
  if (!project) return null;
  const images = await projectImages(project.id);
  return { project, images };
});
