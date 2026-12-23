-- Secure server-only OAuth state and provider token references. Raw tokens live in Supabase Vault.
alter table public.integration_connections
  drop constraint if exists integration_connections_provider_check;
alter table public.integration_connections
  add constraint integration_connections_provider_check
  check (provider = any (array[
    'openai','meta','whatsapp','google_ads','google_business','youtube',
    'email','sms','razorpay','stripe','shopify','woocommerce','linkedin','tiktok'
  ]::text[]));

create table if not exists private.socialos_oauth_states (
  state_hash text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  provider text not null,
  redirect_uri text not null,
  code_verifier text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists socialos_oauth_states_expiry_idx
  on private.socialos_oauth_states(expires_at);

create table if not exists private.socialos_oauth_credentials (
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  provider text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  vault_secret_id uuid not null,
  scopes text[] not null default '{}',
  external_account_id text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, provider)
);

alter table private.socialos_oauth_states enable row level security;
alter table private.socialos_oauth_credentials enable row level security;
revoke all on private.socialos_oauth_states, private.socialos_oauth_credentials from public, anon, authenticated;

create or replace function public.socialos_oauth_state_create(
  p_state_hash text, p_owner_id uuid, p_business_id uuid, p_provider text,
  p_redirect_uri text, p_code_verifier text default null
) returns void
language plpgsql security definer
set search_path = pg_catalog, public, private
as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'service role required'; end if;
  if p_provider not in ('meta','google_ads','google_business','youtube','linkedin','tiktok') then raise exception 'unsupported provider'; end if;
  insert into private.socialos_oauth_states(state_hash,owner_id,business_id,provider,redirect_uri,code_verifier,expires_at)
  values(p_state_hash,p_owner_id,p_business_id,p_provider,p_redirect_uri,p_code_verifier,now()+interval '10 minutes');
end $$;

create or replace function public.socialos_oauth_state_consume(p_state_hash text)
returns table(owner_id uuid,business_id uuid,provider text,redirect_uri text,code_verifier text)
language plpgsql security definer
set search_path = pg_catalog, public, private
as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'service role required'; end if;
  return query
    delete from private.socialos_oauth_states s
    where s.state_hash=p_state_hash and s.expires_at>now()
    returning s.owner_id,s.business_id,s.provider,s.redirect_uri,s.code_verifier;
  delete from private.socialos_oauth_states where expires_at<=now();
end $$;

create or replace function public.socialos_oauth_tokens_save(
  p_owner_id uuid,p_business_id uuid,p_provider text,p_token_payload jsonb,
  p_scopes text[] default '{}',p_external_account_id text default null,p_expires_at timestamptz default null
) returns void
language plpgsql security definer
set search_path = pg_catalog, public, private, vault
as $$
declare v_secret_id uuid; v_secret_name text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'service role required'; end if;
  if p_provider not in ('meta','google_ads','google_business','youtube','linkedin','tiktok') then raise exception 'unsupported provider'; end if;
  v_secret_name := 'socialos:'||p_business_id::text||':'||p_provider;
  select vault_secret_id into v_secret_id from private.socialos_oauth_credentials
    where business_id=p_business_id and provider=p_provider for update;
  if v_secret_id is null then
    v_secret_id := vault.create_secret(p_token_payload::text,v_secret_name,'SocialOS OAuth credentials; do not expose to clients',null);
    insert into private.socialos_oauth_credentials(owner_id,business_id,provider,vault_secret_id,scopes,external_account_id,expires_at)
    values(p_owner_id,p_business_id,p_provider,v_secret_id,coalesce(p_scopes,'{}'),p_external_account_id,p_expires_at);
  else
    perform vault.update_secret(v_secret_id,p_token_payload::text,v_secret_name,'SocialOS OAuth credentials; do not expose to clients',null);
    update private.socialos_oauth_credentials set owner_id=p_owner_id,scopes=coalesce(p_scopes,'{}'),
      external_account_id=p_external_account_id,expires_at=p_expires_at,updated_at=now()
      where business_id=p_business_id and provider=p_provider;
  end if;
  insert into public.integration_connections(owner_id,business_id,provider,connection_status,external_account_id,scopes,last_verified_at,last_error_code,updated_at)
  values(p_owner_id,p_business_id,p_provider,'connected',p_external_account_id,coalesce(p_scopes,'{}'),now(),null,now())
  on conflict (business_id,provider) do update set owner_id=excluded.owner_id,connection_status='connected',
    external_account_id=excluded.external_account_id,scopes=excluded.scopes,last_verified_at=now(),
    last_error_code=null,updated_at=now();
end $$;

revoke all on function public.socialos_oauth_state_create(text,uuid,uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.socialos_oauth_state_consume(text) from public, anon, authenticated;
revoke all on function public.socialos_oauth_tokens_save(uuid,uuid,text,jsonb,text[],text,timestamptz) from public, anon, authenticated;
grant execute on function public.socialos_oauth_state_create(text,uuid,uuid,text,text,text) to service_role;
grant execute on function public.socialos_oauth_state_consume(text) to service_role;
grant execute on function public.socialos_oauth_tokens_save(uuid,uuid,text,jsonb,text[],text,timestamptz) to service_role;
