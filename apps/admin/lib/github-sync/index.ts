// Syncs the owner's public GitHub repositories into `github_repos` and opens a
// (hidden by default) `projects` row for every new one.
//
// Callers:
//   - the server's systemd timer, every 6 hours, via POST /api/sync with a secret
//   - the admin panel's "Sync now" button, as the signed-in admin
import { type Db, schema } from "@repo/db/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidateSite } from "../revalidate";
import {
  findRemovedRepoIds,
  type GithubApiRepo,
  needsReadme,
  planNewProjects,
  toRepoRow,
} from "./map";

const { githubRepos, projects, siteSettings } = schema;

function githubHeaders(accept: string): HeadersInit {
  const token = process.env.GITHUB_TOKEN;
  return {
    Accept: accept,
    "User-Agent": "oguzkaganhan.com-sync",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchAllRepos(username: string): Promise<GithubApiRepo[]> {
  const repos: GithubApiRepo[] = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`;
    const res = await fetch(url, {
      headers: githubHeaders("application/vnd.github+json"),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`GitHub repos request failed: ${res.status} ${await res.text()}`);
    const batch = (await res.json()) as GithubApiRepo[];
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

async function fetchReadme(fullName: string): Promise<string | null> {
  const res = await fetch(`https://api.github.com/repos/${fullName}/readme`, {
    headers: githubHeaders("application/vnd.github.raw+json"),
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`README request for ${fullName} failed: ${res.status}`);
  return await res.text();
}

export async function runGithubSync(db: Db) {
  const now = new Date().toISOString();

  const [settings] = await db
    .select({
      github_username: siteSettings.github_username,
      auto_publish_new_repos: siteSettings.auto_publish_new_repos,
    })
    .from(siteSettings)
    .limit(1);
  if (!settings) throw new Error("site_settings has no row");

  const fetched = await fetchAllRepos(settings.github_username);
  const publicRepos = fetched.filter((r) => !r.private);

  const stored = await db
    .select({
      id: githubRepos.id,
      pushed_at: githubRepos.pushed_at,
      readme_md: githubRepos.readme_md,
    })
    .from(githubRepos);
  const storedById = new Map(stored.map((r) => [r.id, r]));

  // Upsert repo data. README is only refetched when the repo changed since last sync.
  const rows = [];
  let readmesFetched = 0;
  for (const repo of publicRepos) {
    const previous = storedById.get(repo.id);
    const changed = needsReadme(previous, repo.pushed_at);
    const readme = changed ? await fetchReadme(repo.full_name) : (previous?.readme_md ?? null);
    if (changed) readmesFetched++;
    rows.push({ ...toRepoRow(repo, now), readme_md: readme });
  }
  if (rows.length > 0) {
    const excluded = (column: string) => sql.raw(`excluded."${column}"`);
    await db
      .insert(githubRepos)
      .values(rows)
      .onConflictDoUpdate({
        target: githubRepos.id,
        set: Object.fromEntries(
          Object.keys(rows[0] as object)
            .filter((key) => key !== "id")
            .map((key) => [key, excluded(key)]),
        ),
      });
  }

  // Mark vanished repos and hide their projects.
  const removedIds = findRemovedRepoIds([...storedById.keys()], fetched);
  if (removedIds.length > 0) {
    await db
      .update(githubRepos)
      .set({ removed_at: now })
      .where(and(inArray(githubRepos.id, removedIds), isNull(githubRepos.removed_at)));
    await db
      .update(projects)
      .set({ is_visible: false })
      .where(inArray(projects.github_repo_id, removedIds));
  }

  // Open a project row for each repo that has none yet.
  const existing = await db
    .select({
      slug: projects.slug,
      github_repo_id: projects.github_repo_id,
      position: projects.position,
    })
    .from(projects);
  const linked = new Set(
    existing.map((p) => p.github_repo_id).filter((id): id is number => id != null),
  );
  const takenSlugs = new Set(existing.map((p) => p.slug));
  const nextPosition = existing.reduce((max, p) => Math.max(max, p.position + 1), 0);
  const newProjects = planNewProjects(
    publicRepos,
    linked,
    takenSlugs,
    settings.auto_publish_new_repos,
    nextPosition,
  );
  if (newProjects.length > 0) await db.insert(projects).values(newProjects);

  await db.update(siteSettings).set({ last_github_sync_at: now }).where(eq(siteSettings.id, true));

  const revalidated = await revalidateSite(["projects", "github_repos", "site_settings"]);
  return {
    fetched: publicRepos.length,
    readmesFetched,
    created: newProjects.length,
    removed: removedIds.length,
    revalidated,
  };
}
