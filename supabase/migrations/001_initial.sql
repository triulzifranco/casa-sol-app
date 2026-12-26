-- Run once in a new Supabase project. Every private entity is scoped to its owner.
create extension if not exists btree_gist;
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name))>0), location text not null default '',
  unique(owner_id,id)
);
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name))>0), phone text not null default '', email text not null default '', notes text not null default '',
  unique(owner_id,id)
);
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_id uuid not null, guest_id uuid,
  check_in date not null, check_out date not null check(check_out>check_in),
  type text not null check(type in ('BOOKING','OWNER_USE','MAINTENANCE','BLOCKED')),
  status text not null check(status in ('PENDING','CONFIRMED','CHECKED_IN','CHECKED_OUT','CANCELLED')),
  people integer not null default 0 check(people>=0),
  total numeric(14,2) not null default 0 check(total>=0),
  currency text not null default 'ARS' check(currency in ('ARS','USD')),
  notes text not null default '',
  unique(owner_id,id),
  foreign key(owner_id,property_id) references public.properties(owner_id,id),
  foreign key(owner_id,guest_id) references public.guests(owner_id,id),
  check((type='BOOKING' and guest_id is not null and people>0) or (type<>'BOOKING' and guest_id is null and total=0 and people=0 and status in ('CONFIRMED','CANCELLED'))),
  exclude using gist(property_id with =, daterange(check_in,check_out,'[)') with &&) where(status <> 'CANCELLED')
);
create table public.reservation_guests(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reservation_id uuid not null, guest_id uuid not null,
  foreign key(owner_id,reservation_id) references public.reservations(owner_id,id) on delete cascade,
  foreign key(owner_id,guest_id) references public.guests(owner_id,id),
  unique(reservation_id,guest_id)
);
create table public.payments(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 reservation_id uuid not null,
 amount numeric(14,2) not null check(amount>0), date date not null,
 method text not null, notes text not null default '',
 foreign key(owner_id,reservation_id) references public.reservations(owner_id,id)
);
create table public.expenses(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 property_id uuid not null,
 date date not null, description text not null check(length(trim(description))>0),
 amount numeric(14,2) not null check(amount>0), currency text not null check(currency in ('ARS','USD')),
 category text not null,
 foreign key(owner_id,property_id) references public.properties(owner_id,id)
);
create table public.documents(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 guest_id uuid not null, path text unique not null, name text not null,
 created_at timestamptz not null default now(),
 foreign key(owner_id,guest_id) references public.guests(owner_id,id),
 check(path=owner_id::text||'/'||guest_id::text||'/'||id::text)
);
do $$
declare t text;
begin
foreach t in array array['properties','guests','reservations','reservation_guests','payments','expenses','documents'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon',t);
 execute format('grant select, insert, update, delete on public.%I to authenticated',t);
 execute format('create policy owner_only on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))',t);
end loop;
end $$;
-- Serialize payments for each reservation; prevent payments over the contracted total.
create or replace function public.guard_payment() returns trigger language plpgsql set search_path=public as $$
declare r public.reservations%rowtype; already numeric;
begin
 select * into r from public.reservations where id=new.reservation_id and owner_id=new.owner_id for update;
 if not found or r.type<>'BOOKING' or r.status='CANCELLED' then raise exception 'Reserva no disponible para pagos'; end if;
 select coalesce(sum(amount),0) into already from public.payments where reservation_id=new.reservation_id and id<>new.id;
 if already+new.amount>r.total then raise exception 'El pago supera el saldo pendiente'; end if;
 return new;
end $$;
create trigger validate_payment before insert or update on public.payments for each row execute function public.guard_payment();
create or replace function public.guard_reservation_change() returns trigger language plpgsql set search_path=public as $$
declare collected numeric;
begin
 select coalesce(sum(amount),0) into collected from public.payments where reservation_id=old.id;
 if collected>0 and (new.total<collected or new.currency<>old.currency or new.type<>'BOOKING') then
 raise exception 'La reserva tiene pagos registrados';
 end if;
 return new;
end $$;
create trigger validate_reservation_change before update on public.reservations for each row execute function public.guard_reservation_change();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('guest-documents','guest-documents',false,8388608,array['image/jpeg','image/png','image/webp','application/pdf']);
-- Storage paths are owner UUID / guest UUID / document UUID. No public read/write.
create policy owner_storage_insert on storage.objects for insert to authenticated
with check(bucket_id='guest-documents' and (storage.foldername(name))[1]=(select auth.uid())::text
and exists(select 1 from public.guests g where g.id::text=(storage.foldername(name))[2] and g.owner_id=(select auth.uid())));
create policy owner_storage_read on storage.objects for select to authenticated
using(bucket_id='guest-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy owner_storage_delete on storage.objects for delete to authenticated
using(bucket_id='guest-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
