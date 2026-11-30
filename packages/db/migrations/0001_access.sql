-- =============================================================================
-- Who may read and write what. Two login roles, one per app:
--   site_reader  the public site: SELECT on content, and Postgres itself hides
--                every row that is not visible (row level security).
--   app_admin    the admin panel: reads and writes content and sign-in tables,
--                no DDL. Owns nothing, so a leaked admin password cannot drop tables.
-- Passwords are set by migrate.mjs from the environment, never stored in git.
-- =============================================================================

do $$
begin
  if not exists (select from pg_roles where rolname = 'site_reader') then
    create role site_reader nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'app_admin') then
    create role app_admin nologin bypassrls;
  end if;
  execute format('revoke all on database %I from public', current_database());
  execute format('grant connect on database %I to site_reader, app_admin', current_database());
end;
$$;
--> statement-breakpoint
revoke all on schema public from public;
--> statement-breakpoint
revoke all on schema auth from public;
--> statement-breakpoint
grant usage on schema public to site_reader, app_admin;
--> statement-breakpoint
grant usage on schema auth to app_admin;
--> statement-breakpoint

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
grant select on
  public.site_settings, public.sections, public.github_repos, public.projects,
  public.project_images, public.experiences, public.skill_groups, public.skills,
  public.contact_links
  to site_reader;
--> statement-breakpoint
grant select, update on public.site_settings to app_admin;
--> statement-breakpoint
grant select, insert, update, delete on
  public.sections, public.github_repos, public.projects, public.project_images,
  public.experiences, public.skill_groups, public.skills, public.contact_links
  to app_admin;
--> statement-breakpoint
grant select, insert, update, delete on all tables in schema auth to app_admin;
--> statement-breakpoint

-- -----------------------------------------------------------------------------
-- Row level security: visitors read only visible rows.
-- app_admin has BYPASSRLS; site_reader has only the policies below.
-- -----------------------------------------------------------------------------
alter table public.site_settings enable row level security;
--> statement-breakpoint
alter table public.sections enable row level security;
--> statement-breakpoint
alter table public.github_repos enable row level security;
--> statement-breakpoint
alter table public.projects enable row level security;
--> statement-breakpoint
alter table public.project_images enable row level security;
--> statement-breakpoint
alter table public.experiences enable row level security;
--> statement-breakpoint
alter table public.skill_groups enable row level security;
--> statement-breakpoint
alter table public.skills enable row level security;
--> statement-breakpoint
alter table public.contact_links enable row level security;
--> statement-breakpoint
create policy "site_settings: public read" on public.site_settings
  for select to site_reader using (true);
--> statement-breakpoint
create policy "sections: visible" on public.sections
  for select to site_reader using (is_visible);
--> statement-breakpoint
create policy "projects: visible" on public.projects
  for select to site_reader using (is_visible);
--> statement-breakpoint
create policy "experiences: visible" on public.experiences
  for select to site_reader using (is_visible);
--> statement-breakpoint
create policy "skill_groups: visible" on public.skill_groups
  for select to site_reader using (is_visible);
--> statement-breakpoint
create policy "contact_links: visible" on public.contact_links
  for select to site_reader using (is_visible);
--> statement-breakpoint
-- The subqueries below are themselves filtered by the policies above.
create policy "skills: with visible group" on public.skills
  for select to site_reader
  using (exists (select 1 from public.skill_groups g where g.id = group_id));
--> statement-breakpoint
create policy "project_images: with visible project" on public.project_images
  for select to site_reader
  using (exists (select 1 from public.projects p where p.id = project_id));
--> statement-breakpoint
create policy "github_repos: linked to a visible project" on public.github_repos
  for select to site_reader
  using (exists (select 1 from public.projects p where p.github_repo_id = github_repos.id));
--> statement-breakpoint

-- -----------------------------------------------------------------------------
-- updated_at, kept by the database so every writer gets it right.
-- -----------------------------------------------------------------------------
create schema if not exists private;
--> statement-breakpoint
revoke all on schema private from public;
--> statement-breakpoint
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
--> statement-breakpoint
create trigger set_updated_at before update on public.site_settings
  for each row execute function private.set_updated_at();
--> statement-breakpoint
create trigger set_updated_at before update on public.sections
  for each row execute function private.set_updated_at();
--> statement-breakpoint
create trigger set_updated_at before update on public.projects
  for each row execute function private.set_updated_at();
--> statement-breakpoint
create trigger set_updated_at before update on public.experiences
  for each row execute function private.set_updated_at();
--> statement-breakpoint
create trigger set_updated_at before update on public.skill_groups
  for each row execute function private.set_updated_at();
--> statement-breakpoint

-- -----------------------------------------------------------------------------
-- Admin sign-in: one GitHub account, created here. Sign-up is disabled in the
-- app, so this is the only account that can ever exist.
-- -----------------------------------------------------------------------------
create unique index account_provider_account_idx on auth.account (provider_id, account_id);
--> statement-breakpoint
insert into auth."user" (id, name, email, email_verified, created_at, updated_at)
values ('owner', 'Oğuz Kağan Han', '123778747+ootws1307@users.noreply.github.com', true, now(), now())
on conflict do nothing;
--> statement-breakpoint
insert into auth.account (id, account_id, provider_id, user_id, created_at, updated_at)
values ('owner-github', '123778747', 'github', 'owner', now(), now())
on conflict do nothing;
--> statement-breakpoint

-- -----------------------------------------------------------------------------
-- Rows the site cannot work without (content is filled in from the admin).
-- -----------------------------------------------------------------------------
insert into public.site_settings (site_name, github_username, seo_title, seo_description)
values ('Oğuz Kağan Han', 'ootws1307', '{"tr": "Oğuz Kağan Han", "en": "Oğuz Kağan Han"}', '{"tr": "", "en": ""}')
on conflict do nothing;
--> statement-breakpoint
insert into public.sections (key, position, content, options) values
  ('hero', 0,
   '{"tr": {"title": "Oğuz Kağan Han", "subtitle": "", "body_md": "", "status": ""},
     "en": {"title": "Oğuz Kağan Han", "subtitle": "", "body_md": "", "status": ""}}',
   '{"show_photo": true, "show_status": false, "show_cv": true}'),
  ('about', 1,
   '{"tr": {"title": "Hakkımda", "body_md": ""}, "en": {"title": "About", "body_md": ""}}',
   '{"show_photo": false}'),
  ('projects', 2,
   '{"tr": {"title": "Projeler", "intro": ""}, "en": {"title": "Projects", "intro": ""}}',
   '{"max_items": 0, "featured_only": false, "show_github_stats": true}'),
  ('experience', 3,
   '{"tr": {"title": "Deneyim", "intro": ""}, "en": {"title": "Experience", "intro": ""}}',
   '{"show_education": true}'),
  ('skills', 4,
   '{"tr": {"title": "Yetenekler", "intro": ""}, "en": {"title": "Skills", "intro": ""}}',
   '{}'),
  ('contact', 5,
   '{"tr": {"title": "İletişim", "body_md": ""}, "en": {"title": "Contact", "body_md": ""}}',
   '{"show_email": true}')
on conflict (key) do nothing;
