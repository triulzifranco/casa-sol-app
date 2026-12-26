-- Ejecutar solo después de validar el nuevo despliegue.
begin;
do $$
declare t text;
begin
  if not exists(select from casa_sol.sessions where expires_at>now()) then
    raise exception 'Primero iniciar sesión desde Nitro';
  end if;
  foreach t in array array['properties','guests','reservations','reservation_guests','payments','expenses','documents'] loop
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('drop policy shared_access on public.%I',t);
    execute format('alter table public.%I alter column owner_id drop default',t);
    execute format('alter table public.%I add foreign key(owner_id) references casa_sol.admins(id)',t);
  end loop;
end $$;
drop policy owner_storage_insert on storage.objects;
drop policy owner_storage_read on storage.objects;
drop policy owner_storage_delete on storage.objects;
drop function public.casa_sol_access();
commit;
