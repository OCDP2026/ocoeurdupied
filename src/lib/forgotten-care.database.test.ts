import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
const privilege = process.env['PGHOST'] ? spawnSync('psql', ['-X', '-At', '-c', "select has_function_privilege(current_user,'public.create_completed_care(text,text,timestamptz,timestamptz,text,text,date,text,text,text,text,integer,text)','EXECUTE')"], { encoding: 'utf8' }) : null;
const available = privilege?.status === 0 && privilege.stdout.trim() === 't';
function verify(start: string) {
 const sql = `BEGIN; DO $check$ DECLARE actor uuid; booking uuid; performed boolean; BEGIN
 SELECT user_id INTO actor FROM public.user_roles WHERE role::text='admin' LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 booking:=public.create_completed_care('Peggy','domicile','${start}', '${start}'::timestamptz+interval '75 minutes','Essai','TEST REGLES COMPTA','2000-01-01','Rue Essai 1, 6900 Marche-en-Famenne','','','',6000,'cash');
 SELECT a.performed INTO performed FROM public.booking_accounts a WHERE a.booking_id=booking;
 IF performed IS DISTINCT FROM ('${start}'::timestamptz<=now()) THEN RAISE EXCEPTION 'Wrong performed flag'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bookings WHERE id=booking AND status='confirmed' AND practitioner='Peggy') THEN RAISE EXCEPTION 'Missing agenda entry'; END IF;
 END $check$; ROLLBACK;`;
 const result=spawnSync('psql',['-X','-v','ON_ERROR_STOP=1','-q','-c',sql],{encoding:'utf8'});
 expect(result.status,result.stderr.replace(/DETAIL:[^\n]*/g,'DETAIL: [masqué]')).toBe(0);
}
describe.skipIf(!available)('RDV oublié sans conservation',()=>{
 it('autorise un dimanche passé avant 2025 hors zone',()=>verify('2024-12-29T02:00:00Z'));
 it('autorise un dimanche futur hors zone sans marquer le soin réalisé',()=>verify('2096-12-30T02:00:00Z'));
});
