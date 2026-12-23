-- Harden SocialOS subscription billing lifecycle and checkout idempotency.
-- This migration does not enable live mode or create/charge any Stripe objects.

alter table public.billing_subscriptions
  drop constraint if exists billing_subscriptions_stripe_customer_id_key;

create index if not exists billing_subscriptions_customer_id_idx
  on public.billing_subscriptions (stripe_customer_id)
  where stripe_customer_id is not null;

create index if not exists billing_subscriptions_business_status_idx
  on public.billing_subscriptions (business_id, status);

alter table public.socialos_checkout_sessions
  add column if not exists idempotency_key text;

create unique index if not exists socialos_checkout_sessions_idempotency_key_uidx
  on public.socialos_checkout_sessions (idempotency_key)
  where idempotency_key is not null;

create index if not exists socialos_checkout_sessions_business_created_idx
  on public.socialos_checkout_sessions (business_id, created_at desc);

create index if not exists socialos_stripe_events_unprocessed_idx
  on public.socialos_stripe_events (created_at)
  where processed_at is null;

-- Atomically apply a subscription snapshot only when its Stripe event is not stale.
create or replace function public.apply_billing_subscription_event(
  p_owner_id uuid,
  p_business_id uuid,
  p_stripe_customer_id text,
  p_stripe_subscription_id text,
  p_stripe_price_id text,
  p_plan_key text,
  p_status text,
  p_current_period_start timestamptz,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_canceled_at timestamptz,
  p_trial_end timestamptz,
  p_event_created_at bigint
)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  if p_stripe_subscription_id is null or length(trim(p_stripe_subscription_id)) = 0 then
    raise exception 'Stripe subscription ID is required';
  end if;
  if p_plan_key not in ('starter','growth','pro') then
    raise exception 'Unsupported SocialOS plan';
  end if;

  insert into public.billing_subscriptions (
    owner_id, business_id, stripe_customer_id, stripe_subscription_id,
    stripe_price_id, plan_key, status, current_period_start, current_period_end,
    cancel_at_period_end, canceled_at, trial_end, last_event_created_at, updated_at
  ) values (
    p_owner_id, p_business_id, p_stripe_customer_id, p_stripe_subscription_id,
    p_stripe_price_id, p_plan_key, p_status, p_current_period_start, p_current_period_end,
    coalesce(p_cancel_at_period_end,false), p_canceled_at, p_trial_end, p_event_created_at, now()
  )
  on conflict (stripe_subscription_id) do update set
    owner_id = excluded.owner_id,
    business_id = excluded.business_id,
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_price_id = excluded.stripe_price_id,
    plan_key = excluded.plan_key,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at = excluded.canceled_at,
    trial_end = excluded.trial_end,
    last_event_created_at = excluded.last_event_created_at,
    updated_at = now()
  where public.billing_subscriptions.last_event_created_at is null
     or excluded.last_event_created_at >= public.billing_subscriptions.last_event_created_at;

  return found;
end;
$$;

-- Invoice events can change subscription state too; ignore stale deliveries atomically.
create or replace function public.apply_billing_subscription_status(
  p_stripe_subscription_id text,
  p_status text,
  p_event_created_at bigint
)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  update public.billing_subscriptions
     set status = p_status,
         last_event_created_at = p_event_created_at,
         updated_at = now()
   where stripe_subscription_id = p_stripe_subscription_id
     and (last_event_created_at is null or p_event_created_at >= last_event_created_at);
  return found;
end;
$$;

revoke all on function public.apply_billing_subscription_event(
  uuid,uuid,text,text,text,text,text,timestamptz,timestamptz,boolean,timestamptz,timestamptz,bigint
) from public, anon, authenticated;
revoke all on function public.apply_billing_subscription_status(text,text,bigint)
  from public, anon, authenticated;
grant execute on function public.apply_billing_subscription_event(
  uuid,uuid,text,text,text,text,text,timestamptz,timestamptz,boolean,timestamptz,timestamptz,bigint
) to service_role;
grant execute on function public.apply_billing_subscription_status(text,text,bigint)
  to service_role;
