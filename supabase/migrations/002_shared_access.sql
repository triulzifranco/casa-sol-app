-- Casa Sol: una sola agenda. Los UUID corresponden a las dos cuentas de Auth.
begin;

do $$
declare accounts uuid[] := array[
    '47098e35-b3b5-4b40-9ddc-bf96838e78f4'::uuid,
    '145fe92c-0b99-451b-9a29-c2862782e5c7'::uuid
];
begin
  if (select count(*) from auth.users where id = any(accounts)) <> 2 then
    raise exception 'Verificar los dos UUID de Casa Sol en Authentication > Users';
  end if;
  execute format($fn$
    create function public.casa_sol_access() returns boolean
    language sql stable security invoker set search_path = ''
    as $body$ select auth.uid() = any(%L::uuid[]) $body$
  $fn$, accounts);
end $$;

-- Los vínculos se validan por ID, independientemente de quién creó cada fila.
alter table public.reservations
  drop constraint reservations_owner_id_property_id_fkey,
  drop constraint reservations_owner_id_guest_id_fkey,
  add foreign key (property_id) references public.properties(id),
  add foreign key (guest_id) references public.guests(id);
alter table public.reservation_guests
  drop constraint reservation_guests_owner_id_reservation_id_fkey,
  drop constraint reservation_guests_owner_id_guest_id_fkey,
  add foreign key (reservation_id) references public.reservations(id) on delete cascade,
  add foreign key (guest_id) references public.guests(id);
alter table public.payments
  drop constraint payments_owner_id_reservation_id_fkey,
  add foreign key (reservation_id) references public.reservations(id);
alter table public.expenses
  drop constraint expenses_owner_id_property_id_fkey,
  add foreign key (property_id) references public.properties(id);
alter table public.documents
  drop constraint documents_owner_id_guest_id_fkey,
  add foreign key (guest_id) references public.guests(id);

do $$
declare t text;
begin
  foreach t in array array['properties','guests','reservations','reservation_guests','payments','expenses','documents'] loop
    -- Conservar los UUID históricos y las rutas al eliminar una cuenta de Auth.
    execute format('alter table public.%I drop constraint %I', t, t || '_owner_id_fkey');
    execute format('drop policy owner_only on public.%I', t);
    execute format('create policy shared_access on public.%I for all to authenticated
      using ((select public.casa_sol_access())) with check ((select public.casa_sol_access()))', t);
  end loop;
end $$;

create or replace function public.guard_payment() returns trigger language plpgsql set search_path=public as $$
declare r public.reservations%rowtype; already numeric;
begin
 select * into r from public.reservations where id=new.reservation_id for update;
 if not found or r.type<>'BOOKING' or r.status='CANCELLED' then raise exception 'Reserva no disponible para pagos'; end if;
 select coalesce(sum(amount),0) into already from public.payments where reservation_id=new.reservation_id and id<>new.id;
 if already+new.amount>r.total then raise exception 'El pago supera el saldo pendiente'; end if;
 return new;
end $$;

-- Mantener el formato de ruta existente para no mover archivos.
alter policy owner_storage_insert on storage.objects with check (
  bucket_id='guest-documents' and (select public.casa_sol_access())
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists (select 1 from public.guests g where g.id::text=(storage.foldername(name))[2])
);
alter policy owner_storage_read on storage.objects
  using (bucket_id='guest-documents' and (select public.casa_sol_access()));
alter policy owner_storage_delete on storage.objects
  using (bucket_id='guest-documents' and (select public.casa_sol_access()));

commit;
