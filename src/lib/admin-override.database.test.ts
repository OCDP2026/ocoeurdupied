import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Real reservation guards, isolated by transaction rollback; no calendar/email calls.
const databaseAvailable = Boolean(process.env['PGHOST']);
function checkReservation(force: boolean, start: string, location: string, expected: boolean, practitioner = 'Lucie', baselineLocation = 'domicile', asAdmin = true) {
  const sql = `BEGIN;
DO $test$ DECLARE actor uuid; member uuid; sample public.bookings; first_booking public.bookings; next_booking public.bookings; accepted boolean:=false;
BEGIN
 SELECT user_id INTO actor FROM public.user_roles WHERE role::text='admin' LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Admin fixture missing'; END IF;
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 SELECT id INTO member FROM public.team_members WHERE active AND display_name='Lucie' LIMIT 1;
 INSERT INTO public.availability_windows(member_id,exception_date,starts,ends,kind) VALUES(member,'2096-11-19','08:00','18:00','flexible');
 SELECT * INTO sample FROM public.bookings WHERE practitioner='Lucie' LIMIT 1;
 IF sample.id IS NULL THEN RAISE EXCEPTION 'Booking fixture missing'; END IF;
 sample.management_token_hash:=NULL;
 first_booking:=jsonb_populate_record(sample,jsonb_build_object('id',gen_random_uuid(),'practitioner','Lucie','location','${baselineLocation}','starts_at','2096-11-19T09:00:00Z','ends_at','2096-11-19T10:00:00Z','status','confirmed','admin_override',${baselineLocation === 'cabinet'},'sector',null,'operation_id',null,'calendar_event_id',null,'purged_at',null));
 INSERT INTO public.bookings SELECT (first_booking).*;
 ${asAdmin ? '' : "PERFORM set_config('request.jwt.claim.sub','',true);"}
 next_booking:=jsonb_populate_record(sample,jsonb_build_object('id',gen_random_uuid(),'practitioner','${practitioner}','location','${location}','starts_at','2096-11-19T${start}:00Z','ends_at',('2096-11-19T${start}:00Z'::timestamptz+interval '60 minutes'),'status','confirmed','admin_override',${force},'operation_id',null,'calendar_event_id',null,'purged_at',null));
 BEGIN INSERT INTO public.bookings SELECT (next_booking).*; accepted:=true;
 EXCEPTION WHEN raise_exception OR exclusion_violation THEN accepted:=false; END;
 IF accepted<>${expected} THEN RAISE EXCEPTION 'Unexpected reservation result: %',accepted; END IF;
END $test$;
ROLLBACK;`;
  const result = spawnSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-q', '-c', sql], { encoding: 'utf8' });
  expect(result.status, result.stderr.replace(/DETAIL:[^\n]*/g, 'DETAIL: [redacted]')).toBe(0);
}

describe.skipIf(!databaseAvailable)('Forçage admin — vrais contrôles, sans conservation', () => {
  it('accepte un domicile 30 minutes après la fin du précédent malgré ses marges', () => checkReservation(true, '10:30', 'domicile', true));
  it('accepte deux soins consécutifs sans marge en forçage', () => checkReservation(true, '10:00', 'domicile', true));
  it('accepte temporairement un chevauchement en forçage admin', () => checkReservation(true, '09:30', 'domicile', true));
  it('refuse un chevauchement sans forçage', () => checkReservation(false, '09:30', 'domicile', false));
  it('refuse un chevauchement forcé sans compte admin', () => checkReservation(true, '09:30', 'domicile', false, 'Lucie', 'domicile', false));
  it('conserve les marges sans forçage', () => checkReservation(false, '10:30', 'domicile', false));
  it('conserve le fauteuil unique même forcé', () => checkReservation(true, '09:30', 'cabinet', false, 'Peggy', 'cabinet'));
  it('refuse le contournement des marges sans compte admin', () => checkReservation(true, '10:30', 'domicile', false, 'Lucie', 'domicile', false));
});