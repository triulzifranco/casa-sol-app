-- Alta en paralelo. No modificar ni eliminar cuentas de Auth.
begin;
create schema casa_sol;
revoke all on schema casa_sol from public, anon, authenticated;
create table casa_sol.admins (
  id uuid primary key,
  email text unique not null,
  password_hash text not null,
  active boolean not null default true,
  failures integer not null default 0,
  window_start timestamptz not null default now()
);
insert into casa_sol.admins(id,email,password_hash)
select id,lower(email),encrypted_password from auth.users
where id in ('47098e35-b3b5-4b40-9ddc-bf96838e78f4','145fe92c-0b99-451b-9a29-c2862782e5c7')
  and email_confirmed_at is not null and encrypted_password like '$2a$%'
  and deleted_at is null and (banned_until is null or banned_until < now());
do $$
begin
  if (select count(*) from casa_sol.admins) <> 2 then
    raise exception 'Se requieren las dos cuentas activas de Casa Sol';
  end if;
end $$;

create table casa_sol.sessions (
  digest text primary key check(length(digest)=64),
  admin_id uuid not null references casa_sol.admins(id) on delete cascade,
  expires_at timestamptz not null
);

alter table casa_sol.admins enable row level security;
alter table casa_sol.sessions enable row level security;

-- Solo Nitro puede invocar estas funciones. La cookie nunca se guarda en claro.
create function public.admin_login(p_email text, p_password text, p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a casa_sol.admins%rowtype;
begin
  select * into a from casa_sol.admins where email=lower(trim(p_email)) and active for update;
  if not found then return null; end if;
  if a.window_start <= now()-interval '15 minutes' then
    a.failures := 0;
    a.window_start := now();
  end if;
  if a.failures >= 8 then return null; end if;
  if p_password is null or octet_length(p_password) not between 1 and 72
     or extensions.crypt(p_password,a.password_hash) is distinct from a.password_hash then
    update casa_sol.admins set failures=a.failures+1,window_start=a.window_start where id=a.id;
    return null;
  end if;
  update casa_sol.admins set failures=0,window_start=now() where id=a.id;
  delete from casa_sol.sessions where expires_at <= now();
  insert into casa_sol.sessions values(p_digest,a.id,now()+interval '7 days');
  return jsonb_build_object('id',a.id,'email',a.email);
end $$;

create function public.admin_session(p_digest text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'email',a.email)
  from casa_sol.sessions s join casa_sol.admins a on a.id=s.admin_id
  where s.digest=p_digest and s.expires_at>now() and a.active
$$;
create function public.admin_logout(p_digest text)
returns void language sql security definer set search_path='' as $$
  delete from casa_sol.sessions where digest=p_digest
$$;
revoke all on function public.admin_login(text,text,text), public.admin_session(text), public.admin_logout(text)
  from public, anon, authenticated;
grant execute on function public.admin_login(text,text,text), public.admin_session(text), public.admin_logout(text)
  to service_role;
grant select,insert,update,delete on public.properties,public.guests,public.reservations,
 public.reservation_guests,public.payments,public.expenses,public.documents to service_role;
commit;
