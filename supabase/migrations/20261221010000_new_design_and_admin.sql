-- Content model for the new design (site_* tables), plus admin access.
-- The tables from 20261221000000 hold the published site exactly as it was and are not touched here.

-- ---------- 1. admins ----------
create table public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy "admins read self" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- 2. media used by the new design ----------
create table public.site_media (
  path        text primary key,                       -- object path in the `media` bucket
  bytes       bigint not null,
  sha256      text   not null,
  width       int,
  height      int,
  source      text,                                   -- original repo path; null for admin uploads
  created_at  timestamptz not null default now()
);

-- ---------- 3. new design ----------
create table public.site_trades (
  key               text primary key,                 -- Hardscape, FinishingDecor, Facades, RaisedFloor, Renovation
  position          int  not null,                    -- story order on the home page
  color             text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  hero_project_ids  text[] not null default '{}',     -- home hero photos, strongest first
  hero_images       text[]                            -- single-project trade only: photos of hero_project_ids[1]
);

create table public.site_projects (
  id                text primary key check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  position          int  not null,
  trade             text not null references public.site_trades (key) on update cascade,
  place             text,                             -- key under projects.places.* in site_text
  name_en           text not null default '',
  name_ar           text not null default '',
  scope_en          text not null default '',
  scope_ar          text not null default '',
  details_en        text not null default '',
  details_ar        text not null default '',
  cover_alt_en      text not null default '',
  cover_alt_ar      text not null default '',
  published         boolean not null default false,
  featured_position int,                              -- home featured list, null = not featured
  wall_position     int,                              -- home work wall, null = not on the wall
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger site_projects_updated_at before update on public.site_projects
  for each row execute function public.set_updated_at();

create table public.site_project_images (
  id          bigint generated always as identity primary key,
  project_id  text not null references public.site_projects (id) on delete cascade on update cascade,
  position    int  not null,                          -- 1 = cover
  path        text not null references public.site_media (path) on update cascade,
  unique (project_id, position) deferrable initially deferred
);
create index site_project_images_project_id_idx on public.site_project_images (project_id);
create index site_project_images_path_idx on public.site_project_images (path);

create table public.site_text (
  key         text primary key,                       -- e.g. home.intro.title, legal.docs.privacy.sections.0.title
  en          text not null default '',
  ar          text not null default '',
  source      text not null default 'edited' check (source in ('published', 'redesign', 'edited')),
  updated_at  timestamptz not null default now()
);
comment on column public.site_text.source is
  'published = text from the published site; redesign = written for the new design, not yet reviewed; edited = saved in the admin.';
create trigger site_text_updated_at before update on public.site_text
  for each row execute function public.set_updated_at();

create table public.site_config (
  key         text primary key,
  value       jsonb not null,
  is_public   boolean not null default true,
  updated_at  timestamptz not null default now()
);
create trigger site_config_updated_at before update on public.site_config
  for each row execute function public.set_updated_at();

create table public.site_factory_photos (
  id        bigint generated always as identity primary key,
  position  int  not null,
  path      text not null references public.site_media (path) on update cascade,
  alt_en    text not null default '',
  alt_ar    text not null default ''
);
create index site_factory_photos_path_idx on public.site_factory_photos (path);

-- ---------- 4. row level security ----------
alter table public.site_trades         enable row level security;
alter table public.site_projects       enable row level security;
alter table public.site_project_images enable row level security;
alter table public.site_text   enable row level security;
alter table public.site_config  enable row level security;
alter table public.site_factory_photos enable row level security;
alter table public.site_media          enable row level security;

-- Visitors: read what is published.
create policy "public read" on public.site_trades         for select to anon, authenticated using (true);
create policy "public read" on public.site_projects       for select to anon, authenticated using (published);
create policy "public read" on public.site_project_images for select to anon, authenticated
  using (exists (select 1 from public.site_projects p where p.id = project_id and p.published));
create policy "public read" on public.site_text   for select to anon, authenticated using (true);
create policy "public read" on public.site_config  for select to anon, authenticated using (is_public);
create policy "public read" on public.site_factory_photos for select to anon, authenticated using (true);
create policy "public read" on public.site_media          for select to anon, authenticated using (true);

-- Admins: read and write everything.
create policy "admin all" on public.site_trades         for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_projects       for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_project_images for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_text   for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_config  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_factory_photos for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.site_media          for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin())) with check (bucket_id = 'media' and (select public.is_admin()));
create policy "media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy "media admin select" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

-- ---------- 5. atomic list writes (run as the caller, so RLS applies: admins only) ----------
create function public.set_project_images(p_project_id text, p_paths text[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.site_project_images where project_id = p_project_id;
  insert into public.site_project_images (project_id, position, path)
  select p_project_id, t.ord, t.path from unnest(p_paths) with ordinality as t(path, ord);
end $$;

create function public.reorder_projects(p_ids text[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.site_projects p set position = t.ord
  from unnest(p_ids) with ordinality as t(id, ord) where p.id = t.id;
end $$;

create function public.set_featured(p_ids text[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.site_projects set featured_position = null where featured_position is not null;
  update public.site_projects p set featured_position = t.ord
  from unnest(p_ids) with ordinality as t(id, ord) where p.id = t.id;
end $$;

create function public.set_wall(p_ids text[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.site_projects set wall_position = null where wall_position is not null;
  update public.site_projects p set wall_position = t.ord
  from unnest(p_ids) with ordinality as t(id, ord) where p.id = t.id;
end $$;

-- p_photos: [{ "path": "...", "alt_en": "...", "alt_ar": "..." }, ...] in display order
create function public.set_factory_photos(p_photos jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.site_factory_photos where true;
  insert into public.site_factory_photos (position, path, alt_en, alt_ar)
  select t.ord, t.v->>'path', coalesce(t.v->>'alt_en', ''), coalesce(t.v->>'alt_ar', '')
  from jsonb_array_elements(p_photos) with ordinality as t(v, ord);
end $$;

-- Replaces every translation key under a prefix (used for lists such as legal sections).
create function public.replace_translations(p_prefix text, p_rows jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.site_text where left(key, length(p_prefix)) = p_prefix;
  insert into public.site_text (key, en, ar, source)
  select r->>'key', coalesce(r->>'en', ''), coalesce(r->>'ar', ''), 'edited'
  from jsonb_array_elements(p_rows) as r;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'set_project_images(text, text[])', 'reorder_projects(text[])', 'set_featured(text[])',
    'set_wall(text[])', 'set_factory_photos(jsonb)', 'replace_translations(text, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
