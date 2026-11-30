import { relations } from "drizzle-orm";
import { githubRepos, projects, skillGroups, skills } from "./schema";

// Relation names match the row shapes the app already reads
// (`project.github_repos`, `group.skills`).

export const projectsRelations = relations(projects, ({ one }) => ({
  github_repos: one(githubRepos, {
    fields: [projects.github_repo_id],
    references: [githubRepos.id],
  }),
}));

export const skillGroupsRelations = relations(skillGroups, ({ many }) => ({
  skills: many(skills),
}));

export const skillsRelations = relations(skills, ({ one }) => ({
  group: one(skillGroups, { fields: [skills.group_id], references: [skillGroups.id] }),
}));
