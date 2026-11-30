import type * as s from "./schema";

/** Row types by table name, the shape the app reads everywhere. */
type TableMap = {
  site_settings: typeof s.siteSettings.$inferSelect;
  sections: typeof s.sections.$inferSelect;
  github_repos: typeof s.githubRepos.$inferSelect;
  projects: typeof s.projects.$inferSelect;
  project_images: typeof s.projectImages.$inferSelect;
  experiences: typeof s.experiences.$inferSelect;
  skill_groups: typeof s.skillGroups.$inferSelect;
  skills: typeof s.skills.$inferSelect;
  contact_links: typeof s.contactLinks.$inferSelect;
};

export type Tables<T extends keyof TableMap> = TableMap[T];
export type { Json } from "./schema";
