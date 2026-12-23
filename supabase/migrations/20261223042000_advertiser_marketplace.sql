-- SocialOS advertiser marketplace: transparent paid placement inventory and bids.
create table if not exists public.ad_inventory_slots (
  id uuid primary key default gen_random_uuid(),
  slot_key text not null unique,
  title text not null,
  surface text not null,
  placement_type text not null default 'sponsored_listing',
  country_code text not null default 'GLOBAL',
  currency char(3) not null default 'USD',
  floor_cpm numeric(12,2) not null default 0 check (floor_cpm >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.advertiser_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  headline text not null check (length(trim(headline)) between 3 and 120),
  body text not null check (length(trim(body)) between 10 and 1000),
  destination_url text not null,
  country_code text not null default 'GLOBAL',
  currency char(3) not null default 'USD',
  daily_budget numeric(12,2) not null default 0 check (daily_budget >= 0),
  total_budget numeric(12,2) not null default 0 check (total_budget >= 0),
  status text not null default 'draft' check (status in ('draft','submitted','approved','paused','rejected','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.advertiser_bids (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.advertiser_campaigns(id) on delete cascade,
  slot_id uuid not null references public.ad_inventory_slots(id),
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  bid_cpm numeric(12,2) not null check (bid_cpm > 0),
  status text not null default 'pending' check (status in ('pending','accepted','rejected','withdrawn')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique(campaign_id,slot_id)
);
alter table public.ad_inventory_slots enable row level security;
alter table public.advertiser_campaigns enable row level security;
alter table public.advertiser_bids enable row level security;
drop policy if exists ad_inventory_slots_read_authenticated on public.ad_inventory_slots;
create policy ad_inventory_slots_read_authenticated on public.ad_inventory_slots for select to authenticated using (active);
drop policy if exists advertiser_campaigns_select_own on public.advertiser_campaigns;
create policy advertiser_campaigns_select_own on public.advertiser_campaigns for select to authenticated using (owner_id=auth.uid() and private.owns_business(business_id));
drop policy if exists advertiser_campaigns_insert_own on public.advertiser_campaigns;
create policy advertiser_campaigns_insert_own on public.advertiser_campaigns for insert to authenticated with check (owner_id=auth.uid() and private.owns_business(business_id));
drop policy if exists advertiser_campaigns_update_own on public.advertiser_campaigns;
create policy advertiser_campaigns_update_own on public.advertiser_campaigns for update to authenticated using (owner_id=auth.uid() and private.owns_business(business_id) and status in ('draft','rejected','paused')) with check (owner_id=auth.uid() and private.owns_business(business_id));
drop policy if exists advertiser_campaigns_delete_own on public.advertiser_campaigns;
create policy advertiser_campaigns_delete_own on public.advertiser_campaigns for delete to authenticated using (owner_id=auth.uid() and private.owns_business(business_id) and status='draft');
drop policy if exists advertiser_bids_select_own on public.advertiser_bids;
create policy advertiser_bids_select_own on public.advertiser_bids for select to authenticated using (owner_id=auth.uid() and private.owns_business(business_id));
drop policy if exists advertiser_bids_insert_own on public.advertiser_bids;
create policy advertiser_bids_insert_own on public.advertiser_bids for insert to authenticated with check (owner_id=auth.uid() and private.owns_business(business_id) and status='pending' and exists (select 1 from public.advertiser_campaigns c where c.id=campaign_id and c.owner_id=auth.uid() and c.business_id=advertiser_bids.business_id and c.status in ('draft','submitted')));
grant select on public.ad_inventory_slots to authenticated;
grant select,insert,update,delete on public.advertiser_campaigns to authenticated;
grant select,insert on public.advertiser_bids to authenticated;
insert into public.ad_inventory_slots(slot_key,title,surface,placement_type,country_code,currency,floor_cpm) values
('marketplace_featured_global','Featured service marketplace placement','SocialOS marketplace','sponsored_listing','GLOBAL','USD',1.00),
('marketplace_featured_in','Featured marketplace placement — India','SocialOS marketplace','sponsored_listing','IN','INR',40.00),
('marketplace_featured_uk','Featured marketplace placement — United Kingdom','SocialOS marketplace','sponsored_listing','GB','GBP',1.00),
('marketplace_featured_us','Featured marketplace placement — United States','SocialOS marketplace','sponsored_listing','US','USD',1.00),
('marketplace_featured_ae','Featured marketplace placement — United Arab Emirates','SocialOS marketplace','sponsored_listing','AE','AED',4.00)
on conflict(slot_key) do update set title=excluded.title,surface=excluded.surface,placement_type=excluded.placement_type,country_code=excluded.country_code,currency=excluded.currency,floor_cpm=excluded.floor_cpm,active=true;
