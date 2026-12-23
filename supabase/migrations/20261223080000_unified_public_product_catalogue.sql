-- Public product catalogue with explicit owner publishing and conservative stock freshness.
alter table public.products
  add column if not exists currency char(3) not null default 'INR',
  add column if not exists catalogue_type text not null default 'service',
  add column if not exists is_published boolean not null default false,
  add column if not exists availability_updated_at timestamptz;

alter table public.products
  add constraint products_catalogue_type_check check (catalogue_type in ('product','service')) not valid;
alter table public.products validate constraint products_catalogue_type_check;

alter table public.products
  add constraint products_currency_iso3_check
  check (currency ~ '^[A-Z]{3}$')
  not valid;
alter table public.products validate constraint products_currency_iso3_check;

create or replace function public.set_product_availability_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.stock_quantity is not null and new.availability_updated_at is null then
      new.availability_updated_at := now();
    end if;
  elsif new.stock_quantity is distinct from old.stock_quantity then
    new.availability_updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists products_availability_timestamp on public.products;
create trigger products_availability_timestamp
before insert or update of stock_quantity on public.products
for each row execute function public.set_product_availability_updated_at();

drop policy if exists products_public_catalog_read on public.products;
create policy products_public_catalog_read
on public.products
for select
to anon, authenticated
using (is_published = true and is_active = true);

-- Only the public-safe columns are selectable by anonymous users.
grant select (id, name, description, price, currency, stock_quantity, image_url,
              availability_updated_at, updated_at, is_published, is_active)
on public.products to anon, authenticated;

create or replace view public.published_products
with (security_invoker = true)
as
select
  id,
  name,
  description,
  price,
  currency,
  stock_quantity,
  image_url,
  case
    when stock_quantity is null then 'check_availability'
    when availability_updated_at is null
      or availability_updated_at < now() - interval '24 hours'
      then 'check_availability'
    when stock_quantity <= 0 then 'unavailable'
    else 'available'
  end as availability_status,
  availability_updated_at,
  updated_at
from public.products
where catalogue_type = 'product' and is_published = true and is_active = true;

grant select on public.published_products to anon, authenticated;

create or replace function public.search_published_products(
  p_query text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns setof public.published_products
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select nullif(left(trim(coalesce(p_query, '')), 120), '') as term
  )
  select p.*
  from public.published_products p
  cross join q
  where q.term is null
     or p.name ilike '%' || q.term || '%'
     or coalesce(p.description, '') ilike '%' || q.term || '%'
  order by p.updated_at desc, p.name
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset least(greatest(coalesce(p_offset, 0), 0), 10000);
$$;

revoke all on function public.search_published_products(text, integer, integer) from public;
grant execute on function public.search_published_products(text, integer, integer) to anon, authenticated;
