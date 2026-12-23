-- Extend campaign market targeting to every ISO alpha-2 country and optional region/city.
alter table public.campaigns
  drop constraint if exists campaigns_country_code_allowed;
alter table public.campaigns
  add constraint campaigns_country_code_allowed
  check (country_code = 'GLOBAL' or country_code ~ '^[A-Z]{2}$');

alter table public.campaigns
  add column if not exists target_region text,
  add column if not exists target_city_id uuid;

alter table public.campaigns
  drop constraint if exists campaigns_target_city_id_fkey;
alter table public.campaigns
  add constraint campaigns_target_city_id_fkey
  foreign key (target_city_id) references public.global_cities(id) on delete set null;

create index if not exists campaigns_target_city_id_idx
  on public.campaigns(target_city_id);
create index if not exists campaigns_country_region_idx
  on public.campaigns(country_code, target_region);

alter table public.business_profiles
  drop constraint if exists business_profiles_target_market_check;
alter table public.business_profiles
  add constraint business_profiles_target_market_check
  check (target_market = 'GLOBAL' or target_market ~ '^[A-Z]{2}$');

create table if not exists public.global_regions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.global_countries(country_code) on update cascade on delete cascade,
  region_code text not null,
  region_name text not null,
  admin_level text not null default 'admin1',
  source text not null default 'derived-from-city-catalog',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  constraint global_regions_code_nonempty check (length(trim(region_code)) between 1 and 80),
  constraint global_regions_name_nonempty check (length(trim(region_name)) between 1 and 160),
  constraint global_regions_country_code_key unique(country_code, region_code)
);

insert into public.global_regions(country_code, region_code, region_name, source)
select distinct c.country_code,
  lower(trim(regexp_replace(c.admin_area, '[^a-zA-Z0-9]+', '-', 'g'))),
  trim(c.admin_area), 'derived-from-city-catalog'
from public.global_cities c
where nullif(trim(c.admin_area), '') is not null
on conflict (country_code, region_code) do update
set region_name = excluded.region_name, enabled = true;

alter table public.global_regions enable row level security;
drop policy if exists global_regions_public_read on public.global_regions;
create policy global_regions_public_read
  on public.global_regions for select to anon, authenticated
  using (enabled);

revoke all on public.global_regions from public, anon, authenticated;
grant select on public.global_regions to anon, authenticated;
