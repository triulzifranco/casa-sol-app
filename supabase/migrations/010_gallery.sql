begin;
create table public.portal_gallery (
  id integer primary key,
  revision uuid not null default gen_random_uuid(),
  photos uuid[] not null default '{}'
);
alter table public.portal_gallery enable row level security;
revoke all on public.portal_gallery from public, anon, authenticated;
grant select, update on public.portal_gallery to service_role;
insert into public.portal_gallery(id) values (1);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portal-gallery','portal-gallery',false,4194304,array['image/jpeg']);
commit;
