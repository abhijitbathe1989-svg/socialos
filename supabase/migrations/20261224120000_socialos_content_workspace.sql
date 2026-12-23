-- SocialOS tenant-scoped social content workspace.
create table if not exists public.social_content_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  platform text not null check (platform in ('instagram','facebook','linkedin','youtube','tiktok')),
  format text not null default 'feed_post' check (format in ('feed_post','carousel','story','short_video','video','text_post')),
  brief text not null default '' check (char_length(brief) <= 4000),
  body text not null default '' check (char_length(body) <= 10000),
  hashtags text[] not null default '{}',
  call_to_action text not null default '' check (char_length(call_to_action) <= 500),
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','scheduled','published','failed','cancelled')),
  scheduled_at timestamptz,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  published_at timestamptz,
  provider_post_id text,
  provider_post_url text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_content_posts_schedule_check check (status <> 'scheduled' or scheduled_at is not null),
  constraint social_content_posts_approval_check check (status not in ('approved','scheduled','published') or (approved_by is not null and approved_at is not null))
);
create index if not exists social_content_posts_business_schedule_idx
  on public.social_content_posts (business_id, scheduled_at) where status in ('approved','scheduled');
create index if not exists social_content_posts_business_created_idx
  on public.social_content_posts (business_id, created_at desc);
alter table public.social_content_posts enable row level security;
drop policy if exists social_content_posts_select_access on public.social_content_posts;
create policy social_content_posts_select_access on public.social_content_posts
for select to authenticated
using (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
drop policy if exists social_content_posts_insert_access on public.social_content_posts;
create policy social_content_posts_insert_access on public.social_content_posts
for insert to authenticated
with check (created_by = (select auth.uid()) and status in ('draft','pending_approval')
  and private.has_business_permission(business_id,'campaigns')
  and private.business_row_owned_by_business(business_id,owner_id));
drop policy if exists social_content_posts_update_drafts on public.social_content_posts;
create policy social_content_posts_update_drafts on public.social_content_posts
for update to authenticated
using (status in ('draft','pending_approval') and private.has_business_permission(business_id,'campaigns')
  and private.business_row_owned_by_business(business_id,owner_id))
with check (status in ('draft','pending_approval') and private.has_business_permission(business_id,'campaigns')
  and private.business_row_owned_by_business(business_id,owner_id));
drop policy if exists social_content_posts_delete_drafts on public.social_content_posts;
create policy social_content_posts_delete_drafts on public.social_content_posts
for delete to authenticated
using (status in ('draft','pending_approval') and private.has_business_permission(business_id,'campaigns')
  and private.business_row_owned_by_business(business_id,owner_id));

create or replace function public.socialos_approve_content_post(p_post_id uuid)
returns public.social_content_posts
language plpgsql security definer set search_path=public,private,pg_temp as $$
declare v_post public.social_content_posts; v_access record;
begin
  select * into v_post from public.social_content_posts where id=p_post_id for update;
  if not found then raise exception 'Content post not found'; end if;
  select * into v_access from public.get_business_access(v_post.business_id);
  if not found or v_access.owner_id is null or v_access.role not in ('owner','admin','manager') then
    raise exception 'Only business owners, admins or managers may approve content';
  end if;
  if v_post.status <> 'pending_approval' then raise exception 'Only pending content can be approved'; end if;
  update public.social_content_posts set status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now()
   where id=p_post_id returning * into v_post;
  return v_post;
end; $$;
revoke all on function public.socialos_approve_content_post(uuid) from public,anon;
grant execute on function public.socialos_approve_content_post(uuid) to authenticated;

create or replace function public.socialos_schedule_content_post(p_post_id uuid,p_scheduled_at timestamptz)
returns public.social_content_posts
language plpgsql security definer set search_path=public,private,pg_temp as $$
declare v_post public.social_content_posts; v_access record;
begin
  if p_scheduled_at is null or p_scheduled_at < now() + interval '1 minute' then
    raise exception 'Choose a future schedule time at least one minute from now';
  end if;
  select * into v_post from public.social_content_posts where id=p_post_id for update;
  if not found then raise exception 'Content post not found'; end if;
  select * into v_access from public.get_business_access(v_post.business_id);
  if not found or v_access.owner_id is null or v_access.role not in ('owner','admin','manager') then
    raise exception 'Only business owners, admins or managers may schedule content';
  end if;
  if v_post.status <> 'approved' then raise exception 'Content must be approved before scheduling'; end if;
  update public.social_content_posts set status='scheduled',scheduled_at=p_scheduled_at,updated_at=now()
   where id=p_post_id returning * into v_post;
  return v_post;
end; $$;
revoke all on function public.socialos_schedule_content_post(uuid,timestamptz) from public,anon;
grant execute on function public.socialos_schedule_content_post(uuid,timestamptz) to authenticated;
