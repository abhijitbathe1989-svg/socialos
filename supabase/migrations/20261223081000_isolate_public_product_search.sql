-- Keep the public RPC SECURITY INVOKER; isolate the narrowly filtered bypass in private schema.
create or replace function private.search_published_products(
  p_query text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  description text,
  price numeric,
  currency char(3),
  stock_quantity integer,
  image_url text,
  availability_status text,
  availability_updated_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select nullif(left(trim(coalesce(p_query, '')), 120), '') as term
  )
  select
    p.id,
    p.name,
    p.description,
    p.price,
    p.currency,
    p.stock_quantity,
    p.image_url,
    case
      when p.stock_quantity is null then 'check_availability'
      when p.availability_updated_at is null
        or p.availability_updated_at < now() - interval '24 hours'
        then 'check_availability'
      when p.stock_quantity <= 0 then 'unavailable'
      else 'available'
    end as availability_status,
    p.availability_updated_at,
    p.updated_at
  from public.products p
  cross join q
  where p.catalogue_type = 'product'
    and p.is_published = true
    and p.is_active = true
    and (
      q.term is null
      or p.name ilike '%' || q.term || '%'
      or coalesce(p.description, '') ilike '%' || q.term || '%'
    )
  order by p.updated_at desc, p.name
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset least(greatest(coalesce(p_offset, 0), 0), 10000);
$$;

revoke all on function private.search_published_products(text, integer, integer) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.search_published_products(text, integer, integer) to anon, authenticated;

create or replace function public.search_published_products(
  p_query text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  description text,
  price numeric,
  currency char(3),
  stock_quantity integer,
  image_url text,
  availability_status text,
  availability_updated_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select *
  from private.search_published_products(p_query, p_limit, p_offset);
$$;

revoke all on function public.search_published_products(text, integer, integer) from public;
grant execute on function public.search_published_products(text, integer, integer) to anon, authenticated;

drop policy if exists products_public_catalog_read on public.products;
create policy products_public_catalog_read
on public.products
for select
to anon
using (is_published = true and is_active = true);
