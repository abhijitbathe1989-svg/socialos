-- Public, crawlable website publishing. Draft rows remain tenant-private; only the publisher function writes public objects.
alter table public.website_projects
  drop constraint if exists website_projects_status_check;
alter table public.website_projects
  add constraint website_projects_status_check check (status in ('draft','review','published'));
alter table public.website_projects
  add column if not exists published_at timestamptz;

create unique index if not exists website_projects_published_slug_uidx
  on public.website_projects (lower(slug))
  where status = 'published';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'socialos-published-sites',
  'socialos-published-sites',
  true,
  1048576,
  array['text/html','application/xml','text/plain']::text[]
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- No anon/authenticated write policy is created for this bucket.
-- Public access is read-only through the public bucket; publisher writes use the Edge Function secret key.
comment on column public.website_projects.published_at is 'Timestamp of the latest successful public website publication.';
