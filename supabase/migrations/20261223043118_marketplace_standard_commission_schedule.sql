-- Central, auditable marketplace commission schedule.
-- Rates are configuration/quote data only; no payment is charged by this migration.
create table if not exists public.marketplace_commission_rates (
  id uuid primary key default gen_random_uuid(),
  category_slug text not null unique check (category_slug ~ '^[a-z0-9_]{2,64}$'),
  category_label text not null,
  commission_percent numeric(5,2) not null check (commission_percent >= 0 and commission_percent <= 100),
  payer text not null default 'provider' check (payer in ('provider','seller','buyer','contractual')),
  basis text not null default 'completed_transaction' check (basis in ('completed_transaction','qualified_referral','gross_merchandise_value')),
  jurisdiction_rule text not null default 'global_subject_to_local_law',
  is_enabled boolean not null default false,
  requires_local_legal_review boolean not null default false,
  display_note text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.marketplace_commission_rates enable row level security;
drop policy if exists marketplace_commission_rates_read on public.marketplace_commission_rates;
create policy marketplace_commission_rates_read on public.marketplace_commission_rates
for select to authenticated using (true);
revoke all on public.marketplace_commission_rates from anon, public;
grant select on public.marketplace_commission_rates to authenticated;
revoke insert, update, delete on public.marketplace_commission_rates from authenticated;
grant all on public.marketplace_commission_rates to service_role;

insert into public.marketplace_commission_rates
(category_slug,category_label,commission_percent,payer,basis,jurisdiction_rule,is_enabled,requires_local_legal_review,display_note)
values
('professional_services','General professional services',12,'provider','completed_transaction','global_subject_to_local_law',true,false,'Platform fee on completed, paid service orders only.'),
('freelancers_consultants','Freelancers and consultants',12,'provider','completed_transaction','global_subject_to_local_law',true,false,'Platform fee on completed, paid service orders only.'),
('home_services','Home services and repairs',12,'provider','completed_transaction','global_subject_to_local_law',true,false,'Platform fee on completed, paid service orders only.'),
('business_services','Business services',10,'provider','completed_transaction','global_subject_to_local_law',true,false,'Platform fee on completed, paid service orders only.'),
('product_sales','Product sales',10,'seller','gross_merchandise_value','global_subject_to_local_law',true,false,'Platform fee on completed, paid orders; excludes separately stated taxes and shipping where applicable.'),
('food_delivery','Food and delivery',18,'provider','completed_transaction','global_subject_to_local_law',true,false,'Illustrative platform fee; delivery partner and payment costs must be disclosed separately.'),
('travel_tours','Travel and tours',20,'provider','completed_transaction','global_subject_to_local_law',true,false,'Platform fee on completed bookings; refunds and cancellations governed by booking terms.'),
('property_management','Property management services',10,'provider','completed_transaction','global_subject_to_local_law',true,false,'Applies to property-management service fees, not property value or rent unless separately lawful and agreed.'),
('real_estate_referrals','Real-estate referrals',1,'contractual','qualified_referral','country_state_and_activity_specific',false,true,'Disabled by default. Enable only after local counsel confirms referral-fee legality, licensing and written agreements.'),
('b2b_wholesale','B2B and wholesale',3,'seller','gross_merchandise_value','global_subject_to_local_law',true,false,'Platform fee on completed, paid orders under a signed seller agreement.')
on conflict(category_slug) do update set
category_label=excluded.category_label,
commission_percent=excluded.commission_percent,
payer=excluded.payer,
basis=excluded.basis,
jurisdiction_rule=excluded.jurisdiction_rule,
is_enabled=excluded.is_enabled,
requires_local_legal_review=excluded.requires_local_legal_review,
display_note=excluded.display_note,
updated_at=now();

create or replace function public.calculate_marketplace_commission(p_category_slug text,p_transaction_amount numeric)
returns table(category_slug text,commission_percent numeric,commission_amount numeric,provider_net_amount numeric,payer text,basis text,is_enabled boolean,requires_local_legal_review boolean)
language sql stable security invoker set search_path=public
as $$
 select r.category_slug,r.commission_percent,
        round(greatest(p_transaction_amount,0)*r.commission_percent/100,2),
        round(greatest(p_transaction_amount,0)*(100-r.commission_percent)/100,2),
        r.payer,r.basis,r.is_enabled,r.requires_local_legal_review
 from public.marketplace_commission_rates r
 where r.category_slug=p_category_slug and p_transaction_amount>=0
$$;
revoke all on function public.calculate_marketplace_commission(text,numeric) from public,anon;
grant execute on function public.calculate_marketplace_commission(text,numeric) to authenticated;
