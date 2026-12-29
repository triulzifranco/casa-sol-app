begin;
create table public.portal_rates (
  period_start date primary key,
  usd_cents bigint
);
alter table public.portal_rates enable row level security;
revoke all on public.portal_rates from public, anon, authenticated;
grant select, insert, update on public.portal_rates to service_role;
commit;
