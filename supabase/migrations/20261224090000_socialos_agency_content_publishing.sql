-- Additive SocialOS Agency Content & Publishing MVP.
-- Ownership is enforced across every parent/child relationship, not merely
-- through independent owner_id RLS predicates. Approval and enqueue operations
-- are server-side RPCs; clients cannot directly mark posts approved or write jobs.
create extension if not exists pgcrypto;

create table if not exists public.socialos_brand_profiles (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 client_name text not null,
 industry text,
 brand_voice text not null default '',
 audience text not null default '',
 products_services text not null default '',
 language text not null default 'English',
 guidelines jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint socialos_brand_profiles_id_owner_key unique(id, owner_id)
);

create table if not exists public.socialos_social_accounts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 brand_id uuid not null,
 platform text not null check(platform in ('facebook','instagram','linkedin','youtube','tiktok')),
 platform_account_id text not null,
 account_name text not null,
 token_secret_name text,
 scopes text[] not null default '{}',
 status text not null default 'disconnected' check(status in ('connected','expired','revoked','disconnected','needs_review')),
 token_expires_at timestamptz,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(owner_id,platform,platform_account_id),
 constraint socialos_social_accounts_id_owner_key unique(id, owner_id),
 constraint socialos_social_accounts_brand_owner_fk
  foreign key(brand_id,owner_id) references public.socialos_brand_profiles(id,owner_id) on delete cascade
);

create table if not exists public.socialos_content_posts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 brand_id uuid not null,
 title text not null,
 objective text not null default 'engagement',
 brief text not null default '',
 status text not null default 'draft' check(status in ('draft','awaiting_approval','approved','scheduled','publishing','published','failed','cancelled')),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 approved_by uuid references auth.users(id) on delete set null,
 approved_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint socialos_content_posts_id_owner_key unique(id, owner_id),
 constraint socialos_content_posts_brand_owner_fk
  foreign key(brand_id,owner_id) references public.socialos_brand_profiles(id,owner_id) on delete cascade
);

create table if not exists public.socialos_content_variants (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 post_id uuid not null,
 platform text not null check(platform in ('facebook','instagram','linkedin','youtube','tiktok')),
 format text not null default 'feed_post',
 body text not null,
 hashtags text[] not null default '{}',
 media_paths text[] not null default '{}',
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(post_id,platform),
 constraint socialos_content_variants_id_owner_key unique(id, owner_id),
 constraint socialos_content_variants_post_owner_fk
  foreign key(post_id,owner_id) references public.socialos_content_posts(id,owner_id) on delete cascade
);

create table if not exists public.socialos_publishing_jobs (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 post_id uuid not null,
 variant_id uuid not null,
 social_account_id uuid not null,
 scheduled_at timestamptz not null,
 status text not null default 'queued' check(status in ('queued','processing','published','retry','failed','cancelled')),
 idempotency_key text not null,
 attempts integer not null default 0 check(attempts >= 0),
 max_attempts integer not null default 5 check(max_attempts between 1 and 20),
 next_attempt_at timestamptz not null default now(),
 locked_at timestamptz,
 lock_token uuid,
 last_error text,
 provider_post_id text,
 provider_post_url text,
 published_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(owner_id,idempotency_key),
 constraint socialos_publishing_jobs_id_owner_key unique(id, owner_id),
 constraint socialos_publishing_jobs_post_owner_fk
  foreign key(post_id,owner_id) references public.socialos_content_posts(id,owner_id) on delete cascade,
 constraint socialos_publishing_jobs_variant_owner_fk
  foreign key(variant_id,owner_id) references public.socialos_content_variants(id,owner_id) on delete cascade,
 constraint socialos_publishing_jobs_account_owner_fk
  foreign key(social_account_id,owner_id) references public.socialos_social_accounts(id,owner_id) on delete restrict
);

create table if not exists public.socialos_publishing_attempts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null,
 job_id uuid not null,
 attempt_number integer not null,
 outcome text not null check(outcome in ('success','retry','failure')),
 provider_status integer,
 error_code text,
 error_message text,
 response_metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(job_id,attempt_number),
 constraint socialos_publishing_attempts_job_owner_fk
  foreign key(job_id,owner_id) references public.socialos_publishing_jobs(id,owner_id) on delete cascade
);

create index if not exists socialos_posts_owner_status_idx on public.socialos_content_posts(owner_id,status,created_at desc);
create index if not exists socialos_jobs_due_idx on public.socialos_publishing_jobs(status,next_attempt_at,scheduled_at);
create index if not exists socialos_variants_post_idx on public.socialos_content_variants(post_id);

alter table public.socialos_brand_profiles enable row level security;
alter table public.socialos_social_accounts enable row level security;
alter table public.socialos_content_posts enable row level security;
alter table public.socialos_content_variants enable row level security;
alter table public.socialos_publishing_jobs enable row level security;
alter table public.socialos_publishing_attempts enable row level security;

create policy "owner manages brand profiles" on public.socialos_brand_profiles
 for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());

-- Browser clients may create disconnected account placeholders only. OAuth
-- callbacks/service-side code must set connection state and secret references.
create policy "owner reads social accounts" on public.socialos_social_accounts
 for select to authenticated using(owner_id=auth.uid());
create policy "owner creates disconnected social accounts" on public.socialos_social_accounts
 for insert to authenticated with check(
  owner_id=auth.uid() and status='disconnected' and token_secret_name is null and cardinality(scopes)=0
 );
create policy "owner deletes disconnected social accounts" on public.socialos_social_accounts
 for delete to authenticated using(owner_id=auth.uid() and status='disconnected' and token_secret_name is null);

create policy "owner reads content posts" on public.socialos_content_posts
 for select to authenticated using(owner_id=auth.uid());
create policy "owner creates unapproved content posts" on public.socialos_content_posts
 for insert to authenticated with check(
  owner_id=auth.uid() and status in ('draft','awaiting_approval') and approved_by is null and approved_at is null
 );
create policy "owner edits unapproved content posts" on public.socialos_content_posts
 for update to authenticated
 using(owner_id=auth.uid() and status in ('draft','awaiting_approval') and approved_by is null and approved_at is null)
 with check(owner_id=auth.uid() and status in ('draft','awaiting_approval') and approved_by is null and approved_at is null);
create policy "owner deletes unapproved content posts" on public.socialos_content_posts
 for delete to authenticated using(owner_id=auth.uid() and status in ('draft','awaiting_approval') and approved_by is null and approved_at is null);

create policy "owner reads content variants" on public.socialos_content_variants
 for select to authenticated using(owner_id=auth.uid());
create policy "owner creates variants for unapproved posts" on public.socialos_content_variants
 for insert to authenticated with check(
  owner_id=auth.uid() and exists(
   select 1 from public.socialos_content_posts p
   where p.id=post_id and p.owner_id=auth.uid() and p.status in ('draft','awaiting_approval')
  )
 );
create policy "owner edits variants for unapproved posts" on public.socialos_content_variants
 for update to authenticated
 using(owner_id=auth.uid() and exists(
  select 1 from public.socialos_content_posts p
  where p.id=post_id and p.owner_id=auth.uid() and p.status in ('draft','awaiting_approval')
 ))
 with check(owner_id=auth.uid() and exists(
  select 1 from public.socialos_content_posts p
  where p.id=post_id and p.owner_id=auth.uid() and p.status in ('draft','awaiting_approval')
 ));
create policy "owner deletes variants for unapproved posts" on public.socialos_content_variants
 for delete to authenticated using(owner_id=auth.uid() and exists(
  select 1 from public.socialos_content_posts p
  where p.id=post_id and p.owner_id=auth.uid() and p.status in ('draft','awaiting_approval')
 ));

create policy "owner reads publishing jobs" on public.socialos_publishing_jobs
 for select to authenticated using(owner_id=auth.uid());
create policy "owner reads publishing attempts" on public.socialos_publishing_attempts
 for select to authenticated using(owner_id=auth.uid());

-- A user can approve only their own post that was explicitly submitted for review.
-- Clients cannot set approved status or approval metadata through table updates.
create or replace function public.socialos_approve_content_post(p_post_id uuid)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
 v_user_id uuid := auth.uid();
 v_approved_id uuid;
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 update public.socialos_content_posts p
 set status='approved', approved_by=v_user_id, approved_at=pg_catalog.now(), updated_at=pg_catalog.now()
 where p.id=p_post_id and p.owner_id=v_user_id
   and p.status='awaiting_approval' and p.approved_by is null and p.approved_at is null
 returning p.id into v_approved_id;
 if v_approved_id is null then raise exception 'Post not found or not awaiting approval'; end if;
 return v_approved_id;
end;
$$;
revoke all on function public.socialos_approve_content_post(uuid) from public,anon;
grant execute on function public.socialos_approve_content_post(uuid) to authenticated;

-- Claiming is restricted to service_role and uses a short, empty search_path.
create or replace function public.socialos_claim_publishing_jobs(p_limit integer default 10)
returns setof public.socialos_publishing_jobs
language plpgsql
security definer
set search_path=''
as $$
begin
 return query
 with due as (
  select j.id from public.socialos_publishing_jobs j
  where j.status in ('queued','retry') and j.scheduled_at<=pg_catalog.now()
    and j.next_attempt_at<=pg_catalog.now() and j.attempts<j.max_attempts
  order by j.scheduled_at
  for update skip locked
  limit case when p_limit is null then 10 when p_limit < 1 then 1 when p_limit > 50 then 50 else p_limit end
 )
 update public.socialos_publishing_jobs j
 set status='processing',attempts=j.attempts+1,locked_at=pg_catalog.now(),
     lock_token=pg_catalog.gen_random_uuid(),updated_at=pg_catalog.now()
 from due where j.id=due.id returning j.*;
end;
$$;
revoke all on function public.socialos_claim_publishing_jobs(integer) from public,anon,authenticated;
grant execute on function public.socialos_claim_publishing_jobs(integer) to service_role;

-- Scheduling is a server-side transaction: the target account must belong to
-- the same owner and brand as the approved post; retries are idempotent.
create or replace function public.socialos_enqueue_approved_post(
 p_post_id uuid,p_variant_id uuid,p_social_account_id uuid,p_scheduled_at timestamptz,p_idempotency_key text
) returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
 v_user_id uuid := auth.uid();
 v_job_id uuid;
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 if p_scheduled_at is null or p_scheduled_at < pg_catalog.now() - interval '1 minute'
 then raise exception 'Scheduled time must not be in the past'; end if;
 if p_idempotency_key is null or pg_catalog.length(pg_catalog.btrim(p_idempotency_key)) not between 16 and 200
 then raise exception 'Idempotency key must contain 16 to 200 characters'; end if;

 if not exists(
  select 1
  from public.socialos_content_posts p
  join public.socialos_content_variants v
    on v.post_id=p.id and v.owner_id=p.owner_id and v.id=p_variant_id
  join public.socialos_social_accounts a
    on a.id=p_social_account_id and a.owner_id=p.owner_id
   and a.brand_id=p.brand_id and a.status='connected'
  where p.id=p_post_id and p.owner_id=v_user_id and p.status='approved'
    and p.approved_by=v_user_id and p.approved_at is not null
 ) then raise exception 'Post must be approved and target account connected to the same brand'; end if;

 insert into public.socialos_publishing_jobs(owner_id,post_id,variant_id,social_account_id,scheduled_at,idempotency_key)
 values(v_user_id,p_post_id,p_variant_id,p_social_account_id,p_scheduled_at,pg_catalog.btrim(p_idempotency_key))
 on conflict(owner_id,idempotency_key) do nothing
 returning id into v_job_id;

 if v_job_id is null then
  select j.id into v_job_id
  from public.socialos_publishing_jobs j
  where j.owner_id=v_user_id and j.idempotency_key=pg_catalog.btrim(p_idempotency_key)
    and j.post_id=p_post_id and j.variant_id=p_variant_id
    and j.social_account_id=p_social_account_id and j.scheduled_at=p_scheduled_at;
  if v_job_id is null then raise exception 'Idempotency key already used for a different publishing request'; end if;
 end if;

 update public.socialos_content_posts p
 set status='scheduled',updated_at=pg_catalog.now()
 where p.id=p_post_id and p.owner_id=v_user_id and p.status='approved';
 return v_job_id;
end;
$$;
revoke all on function public.socialos_enqueue_approved_post(uuid,uuid,uuid,timestamptz,text) from public,anon;
grant execute on function public.socialos_enqueue_approved_post(uuid,uuid,uuid,timestamptz,text) to authenticated;
