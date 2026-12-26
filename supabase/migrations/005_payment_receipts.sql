-- amount sigue expresado en la moneda pactada. Los pagos históricos
-- sin desglose se interpretan en la moneda de su reserva.
begin;
alter table public.expenses
  add column cash_account text check(cash_account='Efectivo' or (cash_account='Mercado Pago' and currency='ARS')),
  add column notes text not null default '';

alter table public.payments
  add column received_amount numeric(14,2),
  add column received_currency text,
  add constraint payment_receipt_valid check (
    (received_amount is null and received_currency is null) or
    (received_amount is not null and received_amount > 0 and
     received_currency is not null and received_currency in ('ARS','USD'))
  );

-- Un único movimiento, opcionalmente con alta de reserva y huésped.
create function public.record_payment(p_admin uuid, p_payment jsonb, p_booking jsonb)
returns public.payments language plpgsql security invoker set search_path='' as $$
declare
  rid uuid := (p_payment->>'reservation_id')::uuid;
  gid uuid;
  agreed text;
  receipt public.payments;
begin
  if p_booking is not null then
    gid := nullif(p_booking->>'guest_id','')::uuid;
    if gid is null then
      insert into public.guests(owner_id,name,phone)
      values(p_admin,trim(p_booking->>'guest_name'),coalesce(p_booking->>'guest_phone',''))
      returning id into gid;
    end if;
    insert into public.reservations(id,owner_id,property_id,guest_id,check_in,check_out,
      type,status,people,total,currency,notes)
    values(rid,p_admin,(p_booking->>'property_id')::uuid,gid,(p_booking->>'check_in')::date,
      (p_booking->>'check_out')::date,'BOOKING',p_booking->>'status',(p_booking->>'people')::integer,
      (p_booking->>'total')::numeric,p_booking->>'currency',coalesce(p_booking->>'notes',''));
  end if;
  select currency into agreed from public.reservations where id=rid for update;
  if agreed is distinct from (p_payment->>'agreed_currency') or
     (agreed = p_payment->>'received_currency' and
      (p_payment->>'amount')::numeric <> (p_payment->>'received_amount')::numeric) then
    raise exception 'Revisar moneda e importe' using errcode='22023';
  end if;
  -- validate_payment también controla reservas canceladas y exceso sobre el saldo.
  insert into public.payments(id,owner_id,reservation_id,amount,date,method,notes,received_amount,received_currency)
  values((p_payment->>'id')::uuid,p_admin,rid,(p_payment->>'amount')::numeric,
    (p_payment->>'date')::date,p_payment->>'method',coalesce(p_payment->>'notes',''),
    (p_payment->>'received_amount')::numeric,p_payment->>'received_currency')
  returning * into receipt;
  return receipt;
end $$;
revoke all on function public.record_payment(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.record_payment(uuid,jsonb,jsonb) to service_role;
commit;
