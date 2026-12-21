-- Content schema for the MAZ site. Seeded from content-snapshot/live by scripts/seed-supabase.mjs.
-- Text is bilingual (en/ar). Image paths are object paths in the public `media` storage bucket,
-- identical to the old /public paths without the leading slash (e.g. 'IMG_2290.JPG').

create table public.categories (
  value     text primary key,           -- 'Hardscape', 'Finishing Decor', ...
  position  int  not null,
  label_en  text not null,
  label_ar  text not null
);

create table public.projects (
  id              text primary key,     -- URL segment: /projects/<id>
  position        int  not null,
  category        text not null references public.categories (value) on update cascade,
  name_en         text not null,
  name_ar         text not null,
  description_en  text not null,
  description_ar  text not null,
  details_en      text not null,
  details_ar      text not null,
  cover_path      text not null,
  published       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.project_images (
  id          bigint generated always as identity primary key,
  project_id  text not null references public.projects (id) on delete cascade on update cascade,
  position    int  not null,
  path        text not null,
  unique (project_id, position)
);
create index project_images_project_id_idx on public.project_images (project_id);

-- Every other piece of site text, keyed as in the published messages files (e.g. 'Hero.title').
create table public.translations (
  key  text primary key,
  en   text,
  ar   text
);

-- Page structure: which images, links and icons each section uses. Text fields hold translation keys.
create table public.page_sections (
  page     text  not null,
  section  text  not null,
  data     jsonb not null,
  primary key (page, section)
);

create table public.site_settings (
  key        text primary key,
  value      jsonb not null,
  is_public  boolean not null default true
);

-- Inventory of every file in the media bucket, with the hash it had on the published site.
create table public.media (
  path        text primary key,
  bytes       bigint not null,
  sha256      text   not null,
  referenced  boolean not null,          -- used by the published site
  source      text   not null            -- original location in the repo
);

-- Row level security: public read only. Writes go through the secret key (seed) or a future admin.
alter table public.categories     enable row level security;
alter table public.projects       enable row level security;
alter table public.project_images enable row level security;
alter table public.translations   enable row level security;
alter table public.page_sections  enable row level security;
alter table public.site_settings  enable row level security;
alter table public.media          enable row level security;

create policy "public read" on public.categories     for select to anon, authenticated using (true);
create policy "public read" on public.projects       for select to anon, authenticated using (published);
create policy "public read" on public.project_images for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.published));
create policy "public read" on public.translations   for select to anon, authenticated using (true);
create policy "public read" on public.page_sections  for select to anon, authenticated using (true);
create policy "public read" on public.site_settings  for select to anon, authenticated using (is_public);
create policy "public read" on public.media          for select to anon, authenticated using (true);

-- Public bucket for all site images.
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;
