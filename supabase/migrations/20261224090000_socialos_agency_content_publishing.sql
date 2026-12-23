-- Additive SocialOS Agency Content & Publishing MVP.
-- Initial RLS is owner-scoped. Integrate owner_id with the existing tenant membership
-- model before granting access to additional agency users or client contacts.
create extension if not exists pgcrypto;
create table if not exists public.socialos_brand_profiles (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
 client_name text not null, industry text, brand_voice text not null default '',
 audience text not null default '', products_services text not null default '',
 language text not null default 'English', guidelines jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.socialos_social_accounts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
 brand_id uuid not null references public.socialos_brand_profiles(id) on delete cascade,
 platform text not null check(platform in ('facebook','instagram','linkedin','youtube','tiktok')),
 platform_account_id text not null, account_name text not null, token_secret_name text,
 scopes text[] not null default '{}',
 status text not null default 'disconnected' check(status in ('connected','expired','revoked','disconnected','needs_review')),
 token_expires_at timestamptz, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_id,platform,platform_account_id)
);
create table if not exists public.socialos_content_posts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
 brand_id uuid not null references public.socialos_brand_profiles(id) on delete cascade,
 title text not null, objective text not null default 'engagement', brief text not null default '',
 status text not null default 'draft' check(status in ('draft','awaiting_approval','approved','scheduled','publishing','published','failed','cancelled')),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 approved_by uuid references auth.users(id) on delete set null, approved_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.socialos_content_variants (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
 post_id uuid not null references public.socialos_content_posts(id) on delete cascade,
 platform text not null check(platform in ('facebook','instagram','linkedin','youtube','tiktok')),
 format text not null default 'feed_post', body text not null,
 hashtags text[] not null default '{}', media_paths text[] not null default '{}',
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), unique(post_id,platform)
);
create table if not exists public.socialos_publishing_jobs (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
 post_id uuid not null references public.socialos_content_posts(id) on delete cascade,
 variant_id uuid not null references public.socialos_content_variants(id) on delete cascade,
 social_account_id uuid not null references public.socialos_social_accounts(id) on delete restrict,
 scheduled_at timestamptz not null,
 status text not null default 'queued' check(status in ('queued','processing','published','retry','failed','cancelled')),
 idempotency_key text not null unique, attempts integer not null default 0,
 max_attempts integer not null default 5, next_attempt_at timestamptz not null default now(),
 locked_at timestamptz, lock_token uuid, last_error text, provider_post_id text,
 provider_post_url text, published_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.socialos_publishing_attempts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 job_id uuid not null references public.socialos_publishing_jobs(id) on delete cascade,
 attempt_number integer not null, outcome text not null check(outcome in ('success','retry','failure')),
 provider_status integer, error_code text, error_message text,
 response_metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(),
 unique(job_id,attempt_number)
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
create policy "owner manages brand profiles" on public.socialos_brand_profiles for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages social accounts" on public.socialos_social_accounts for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages content posts" on public.socialos_content_posts for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages content variants" on public.socialos_content_variants for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner reads publishing jobs" on public.socialos_publishing_jobs for select to authenticated using(owner_id=auth.uid());
create policy "owner reads publishing attempts" on public.socialos_publishing_attempts for select to authenticated using(owner_id=auth.uid());
create or replace function public.socialos_claim_publishing_jobs(p_limit integer default 10)
returns setof public.socialos_publishing_jobs language plpgsql security definer set search_path=public as $$
begin
 return query with due as (
  select id from public.socialos_publishing_jobs
  where status in ('queued','retry') and scheduled_at<=now() and next_attempt_at<=now() and attempts<max_attempts
  order by scheduled_at for update skip locked limit greatest(1,least(p_limit,50))
 ) update public.socialos_publishing_jobs j
 set status='processing',attempts=j.attempts+1,locked_at=now(),lock_token=gen_random_uuid(),updated_at=now()
 from due where j.id=due.id returning j.*;
end; $$;
revoke all on function public.socialos_claim_publishing_jobs(integer) from public,anon,authenticated;
grant execute on function public.socialos_claim_publishing_jobs(integer) to service_role;
create or replace function public.socialos_enqueue_approved_post(
 p_post_id uuid,p_variant_id uuid,p_social_account_id uuid,p_scheduled_at timestamptz,p_idempotency_key text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare v_job_id uuid;
begin
 if not exists(select 1 from public.socialos_content_posts p
  join public.socialos_content_variants v on v.post_id=p.id and v.id=p_variant_id and v.owner_id=p.owner_id
  join public.socialos_social_accounts a on a.id=p_social_account_id and a.owner_id=p.owner_id and a.status='connected'
  where p.id=p_post_id and p.owner_id=auth.uid() and p.status='approved' and p.approved_by is not null and p.approved_at is not null)
 then raise exception 'Post must be approved and target account connected'; end if;
 insert into public.socialos_publishing_jobs(owner_id,post_id,variant_id,social_account_id,scheduled_at,idempotency_key)
 values(auth.uid(),p_post_id,p_variant_id,p_social_account_id,p_scheduled_at,p_idempotency_key) returning id into v_job_id;
 update public.socialos_content_posts set status='scheduled',updated_at=now() where id=p_post_id and owner_id=auth.uid();
 return v_job_id;
end; $$;
