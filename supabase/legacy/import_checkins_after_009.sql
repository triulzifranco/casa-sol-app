-- SOLO si se llegó a ejecutar alguna versión preliminar 006, 007 u 008.
-- Con 009 aplicada, detener las altas durante el traspaso y usar una sola vez.
begin;
lock table public.reservations, casa_sol.checkins in access exclusive mode;
alter table casa_sol.checkins add column if not exists completed_by text;
update public.reservations as r
set checkin_digest=c.digest, checkin_expires_at=c.expires_at,
    checkin_submitted_at=c.submitted_at, checkin_completed_by=c.completed_by,
    checkin_count=jsonb_array_length(c.occupants), checkin_occupants=c.occupants
from casa_sol.checkins as c
where r.id=c.reservation_id and r.checkin_submitted_at is null
  and r.checkin_digest is null and r.checkin_occupants is null;
drop trigger if exists invalidate_checkin on public.reservations;
drop function if exists casa_sol.invalidate_checkin();
drop function if exists public.manage_checkin(uuid,text,text);
drop function if exists public.guest_checkin(text,jsonb);
drop function if exists public.save_admin_checkin(uuid,timestamptz,jsonb);
drop function if exists public.checkin_summary();
-- Se conserva la tabla privada original como respaldo.
commit;
