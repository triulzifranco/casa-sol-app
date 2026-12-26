-- Ejecutar después de 005 en el editor SQL. Ningún movimiento de prueba persiste.
begin;
do $$
declare
  admin_id uuid := (select id from casa_sol.admins where active limit 1);
  prop uuid;
  rid uuid := gen_random_uuid();
  booking jsonb;
  payment jsonb;
  receipt public.payments;
  rejected boolean := false;
begin
  insert into public.properties(owner_id,name) values(admin_id,'Prueba temporal') returning id into prop;
  booking := jsonb_build_object('guest_name','Prueba temporal','property_id',prop,
    'check_in','2030-01-01','check_out','2030-01-03','people',2,
    'status','CONFIRMED','total',500,'currency','USD');
  payment := jsonb_build_object('id',gen_random_uuid(),'reservation_id',rid,'amount',100,
    'received_amount',140000,'received_currency','ARS','agreed_currency','USD',
    'date','2029-12-01','method','Transferencia a Mercado Pago');
  begin
    perform public.record_payment(admin_id,payment||'{"amount":501}'::jsonb,booking);
  exception when raise_exception then
    if sqlerrm <> 'El pago supera el saldo pendiente' then raise; end if;
    rejected := true;
  end;
  if not rejected or exists(select from public.reservations where id=rid) then
    raise exception 'Falló la reversión del cobro';
  end if;
  receipt := public.record_payment(admin_id,payment,booking);
  if receipt.amount<>100 or receipt.received_amount<>140000 or receipt.received_currency<>'ARS' then
    raise exception 'Falló el cobro en pesos';
  end if;
  perform public.record_payment(admin_id,payment||jsonb_build_object('id',gen_random_uuid(),
    'amount',400,'received_amount',400,'received_currency','USD','method','Efectivo'),null);
  if (select sum(amount) from public.payments where reservation_id=rid)<>500 then
    raise exception 'Saldo incorrecto';
  end if;
  insert into public.expenses(owner_id,property_id,amount,currency,date,description,category,cash_account,notes)
    values(admin_id,prop,30000,'ARS','2029-12-02','Limpieza','Limpieza','Mercado Pago','Prueba');
end $$;
rollback;
