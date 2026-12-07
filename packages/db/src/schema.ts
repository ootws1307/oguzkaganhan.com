// Database schema. Localized columns are jsonb shaped { "tr": ..., "en": ... } and
// validated by the zod schemas in packages/content. Row access (visitors see only
// visible rows) is enforced in Postgres itself; see the access migration.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/**
 * timestamptz read as an ISO 8601 string. Values cross the Next.js cache as
 * JSON, so a Date would come back as a string anyway; this keeps one shape.
 */
const timestamptz = customType<{ data: string; driverData: string }>({
  dataType: () => "timestamp with time zone",
  fromDriver: (value) => new Date(value).toISOString(),
});

const localized = (name: string) => jsonb(name).$type<Json>().notNull().default({ tr: "", en: "" });

// -----------------------------------------------------------------------------
// Site content
// -----------------------------------------------------------------------------

export const siteSettings = pgTable(
  "site_settings",
  {
    id: boolean("id").primaryKey().default(true),
    site_name: text("site_name").notNull(),
    seo_title: localized("seo_title"),
    seo_description: localized("seo_description"),
    og_image_path: text("og_image_path"),
    avatar_path: text("avatar_path"),
    // Downloadable CV per locale: { "tr": "<media path>" | null, "en": ... }
    cv_paths: jsonb("cv_paths").$type<Json>().notNull().default({ tr: null, en: null }),
    github_username: text("github_username").notNull(),
    auto_publish_new_repos: boolean("auto_publish_new_repos").notNull().default(false),
    last_github_sync_at: timestamptz("last_github_sync_at"),
    updated_at: timestamptz("updated_at").notNull().default(sql`now()`),
  },
  (t) => [check("site_settings_single_row", sql`${t.id}`)],
);

export const sectionKey = pgEnum("section_key", [
  "hero",
  "about",
  "projects",
  "experience",
  "skills",
  "contact",
]);

export const sections = pgTable(
  "sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: sectionKey("key").notNull().unique(),
    position: integer("position").notNull().default(0),
    is_visible: boolean("is_visible").notNull().default(true),
    content: jsonb("content").$type<Json>().notNull().default({}),
    options: jsonb("options").$type<Json>().notNull().default({}),
    updated_at: timestamptz("updated_at").notNull().default(sql`now()`),
  },
  (t) => [
    check("sections_content_object", sql`jsonb_typeof(${t.content}) = 'object'`),
    check("sections_options_object", sql`jsonb_typeof(${t.options}) = 'object'`),
  ],
);

/** Raw cache of the owner's public repositories, written only by the sync. */
export const githubRepos = pgTable("github_repos", {
  id: bigint("id", { mode: "number" }).primaryKey(),
  name: text("name").notNull(),
  full_name: text("full_name").notNull(),
  description: text("description"),
  html_url: text("html_url").notNull(),
  homepage: text("homepage"),
  language: text("language"),
  topics: text("topics").array().notNull().default(sql`'{}'`),
  stars: integer("stars").notNull().default(0),
  forks: integer("forks").notNull().default(0),
  is_fork: boolean("is_fork").notNull().default(false),
  is_archived: boolean("is_archived").notNull().default(false),
  pushed_at: timestamptz("pushed_at"),
  readme_md: text("readme_md"),
  synced_at: timestamptz("synced_at").notNull().default(sql`now()`),
  removed_at: timestamptz("removed_at"),
});

export const projectSource = pgEnum("project_source", ["github", "custom"]);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: projectSource("source").notNull(),
    github_repo_id: bigint("github_repo_id", { mode: "number" })
      .unique()
      .references(() => githubRepos.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: localized("title"),
    summary: localized("summary"),
    body_md: localized("body_md"),
    tech: text("tech").array().notNull().default(sql`'{}'`),
    repo_url: text("repo_url"),
    live_url: text("live_url"),
    // Store pages, for projects that ship as mobile apps.
    app_store_url: text("app_store_url"),
    play_store_url: text("play_store_url"),
    cover_path: text("cover_path"),
    is_featured: boolean("is_featured").notNull().default(false),
    is_visible: boolean("is_visible").notNull().default(false),
    position: integer("position").notNull().default(0),
    started_on: date("started_on", { mode: "string" }),
    ended_on: date("ended_on", { mode: "string" }),
    created_at: timestamptz("created_at").notNull().default(sql`now()`),
    updated_at: timestamptz("updated_at").notNull().default(sql`now()`),
  },
  (t) => [
    check("projects_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check(
      "projects_github_has_repo",
      sql`${t.source} = 'custom' or ${t.github_repo_id} is not null`,
    ),
    index("projects_position_idx").on(t.position),
  ],
);

/** Screenshots shown on a project's detail page, in admin-defined order. */
export const projectImages = pgTable(
  "project_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    project_id: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    alt: localized("alt"),
    width: integer("width"),
    height: integer("height"),
    position: integer("position").notNull().default(0),
    created_at: timestamptz("created_at").notNull().default(sql`now()`),
  },
  (t) => [index("project_images_project_id_idx").on(t.project_id, t.position)],
);

export const experienceKind = pgEnum("experience_kind", ["work", "education"]);

export const experiences = pgTable(
  "experiences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: experienceKind("kind").notNull(),
    organization: text("organization").notNull(),
    role: localized("role"),
    location: text("location").notNull().default(""),
    url: text("url"),
    description_md: localized("description_md"),
    started_on: date("started_on", { mode: "string" }).notNull(),
    ended_on: date("ended_on", { mode: "string" }),
    is_visible: boolean("is_visible").notNull().default(true),
    position: integer("position").notNull().default(0),
    updated_at: timestamptz("updated_at").notNull().default(sql`now()`),
  },
  (t) => [
    check(
      "experiences_dates_ordered",
      sql`${t.ended_on} is null or ${t.ended_on} >= ${t.started_on}`,
    ),
  ],
);

export const skillGroups = pgTable("skill_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: localized("name"),
  is_visible: boolean("is_visible").notNull().default(true),
  position: integer("position").notNull().default(0),
  updated_at: timestamptz("updated_at").notNull().default(sql`now()`),
});

export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    group_id: uuid("group_id")
      .notNull()
      .references(() => skillGroups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("skills_group_id_idx").on(t.group_id)],
);

export const contactKind = pgEnum("contact_kind", [
  "email",
  "github",
  "linkedin",
  "x",
  "website",
  "other",
]);

export const contactLinks = pgTable("contact_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: contactKind("kind").notNull(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  is_visible: boolean("is_visible").notNull().default(true),
  position: integer("position").notNull().default(0),
});

// -----------------------------------------------------------------------------
// Admin sign-in (Better Auth). A separate schema the public site's role cannot see.
// -----------------------------------------------------------------------------

export const authSchema = pgSchema("auth");

export const user = authSchema.table("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const session = authSchema.table(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .$onUpdate(() => new Date()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = authSchema.table(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = authSchema.table(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);
