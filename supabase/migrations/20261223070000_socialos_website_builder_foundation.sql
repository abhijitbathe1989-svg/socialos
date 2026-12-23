-- SocialOS website builder: tenant-scoped draft projects and versioned page configuration.
create table if not exists public.website_projects (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$'),
  site_type text not null default 'business' check (site_type in ('business','portfolio','storefront','booking','restaurant','agency','professional','landing','blog','property')),
  status text not null default 'draft' check (status in ('draft','review')),
  page_config jsonb not null default '{"version":1,"theme":"midnight","sections":[]}'::jsonb
    check (jsonb_typeof(page_config) = 'object' and octet_length(page_config::text) <= 524288),
  seo jsonb not null default '{}'::jsonb
    check (jsonb_typeof(seo) = 'object' and octet_length(seo::text) <= 16384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, slug),
  unique(business_id, name)
);
create index if not exists website_projects_business_updated_idx
  on public.website_projects(business_id, updated_at desc);
alter table public.website_projects enable row level security;
revoke all on public.website_projects from anon, authenticated;
grant select, insert, update, delete on public.website_projects to authenticated;
drop policy if exists website_projects_owner_select on public.website_projects;
create policy website_projects_owner_select on public.website_projects for select to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.business_profiles b where b.id = website_projects.business_id and b.owner_id = (select auth.uid())
));
drop policy if exists website_projects_owner_insert on public.website_projects;
create policy website_projects_owner_insert on public.website_projects for insert to authenticated
with check (owner_id = (select auth.uid()) and exists (
  select 1 from public.business_profiles b where b.id = website_projects.business_id and b.owner_id = (select auth.uid())
));
drop policy if exists website_projects_owner_update on public.website_projects;
create policy website_projects_owner_update on public.website_projects for update to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.business_profiles b where b.id = website_projects.business_id and b.owner_id = (select auth.uid())
))
with check (owner_id = (select auth.uid()) and exists (
  select 1 from public.business_profiles b where b.id = website_projects.business_id and b.owner_id = (select auth.uid())
));
drop policy if exists website_projects_owner_delete on public.website_projects;
create policy website_projects_owner_delete on public.website_projects for delete to authenticated
using (owner_id = (select auth.uid()) and exists (
  select 1 from public.business_profiles b where b.id = website_projects.business_id and b.owner_id = (select auth.uid())
));
create or replace function public.socialos_website_projects_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists website_projects_touch_updated_at on public.website_projects;
create trigger website_projects_touch_updated_at before update on public.website_projects
for each row execute function public.socialos_website_projects_touch_updated_at();
comment on table public.website_projects is 'Tenant-owned website builder drafts. Publishing and public serving are intentionally separate release capabilities.';
