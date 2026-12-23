-- Persist campaign market targeting for multi-country planning.
alter table public.campaigns
  add column if not exists country_code text not null default 'GLOBAL';
do $$
begin
  if not exists (select 1 from pg_constraint where conname='campaigns_country_code_allowed') then
    alter table public.campaigns add constraint campaigns_country_code_allowed
      check (country_code in ('US','IN','GB','AE','CA','AU','GLOBAL'));
  end if;
end $$;
