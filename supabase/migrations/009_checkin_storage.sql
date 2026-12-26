-- Sustituye las versiones preliminares 006 a 008. Requiere 001 a 005.
-- La aplicación administra el registro directamente en la fila de la reserva.
begin;
alter table public.reservations
  add column checkin_digest text unique,
  add column checkin_expires_at timestamptz,
  add column checkin_submitted_at timestamptz,
  add column checkin_completed_by text,
  add column checkin_count integer,
  add column checkin_occupants jsonb;
commit;
