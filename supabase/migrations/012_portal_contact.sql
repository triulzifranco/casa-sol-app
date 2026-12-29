begin;
create table public.portal_contact (
  id integer primary key,
  whatsapp text
);
alter table public.portal_contact enable row level security;
revoke all on public.portal_contact from public, anon, authenticated;
grant select, update on public.portal_contact to service_role;
insert into public.portal_contact(id) values (1);
commit;
