import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// The managed SQL connection may be read-only for auth schemas and cannot impersonate app roles.
const capability = process.env['PGHOST'] ? spawnSync('psql', ['-X', '-At', '-c', "select has_schema_privilege(current_user,'auth','USAGE') and pg_has_role(current_user,'authenticated','MEMBER')"], { encoding: 'utf8' }) : null;
const canRun = capability?.status === 0 && capability.stdout.trim() === 't';

function checkAssignment(actorMode: 'admin' | 'owner' | 'other', changeVisit: boolean, expectedAccepted: boolean) {
  const result = spawnSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', `BEGIN;
DO $test$ DECLARE actor uuid; lucie_actor uuid; peggy_actor uuid; fixture uuid; accepted boolean := false; updated_rows integer := 0; kept text;
BEGIN
 SELECT r.user_id INTO actor FROM public.user_roles r JOIN public.team_members m ON m.user_id=r.user_id WHERE r.role::text='admin' AND m.active LIMIT 1;
 SELECT m.user_id INTO lucie_actor FROM public.team_members m WHERE m.active AND m.display_name='Lucie' AND NOT public.has_role(m.user_id,'admin') LIMIT 1;
 SELECT m.user_id INTO peggy_actor FROM public.team_members m WHERE m.active AND m.display_name='Peggy' AND NOT public.has_role(m.user_id,'admin') LIMIT 1;
 IF actor IS NULL OR lucie_actor IS NULL OR peggy_actor IS NULL THEN RAISE EXCEPTION 'Missing test identity'; END IF;
 PERFORM set_config('request.jwt.claim.sub', actor::text, true);
 SET LOCAL ROLE authenticated;
 INSERT INTO public.team_patients(practitioner,last_name,first_name,record)
 VALUES('Lucie','TEST-ASSIGNMENT-'||gen_random_uuid()::text,'Fictif',jsonb_build_object('nom','TEST-ASSIGNMENT','prenom','Fictif','naissance','1980-01-01','adresse','Nieuwelaan 21','cp','1853','commune','Strombeek-Bever','visits',jsonb_build_array(jsonb_build_object('id','25-11','date','2026-11-25','praticienne','Lucie'),jsonb_build_object('id','26-11','date','2026-11-26','praticienne','Lucie')))) RETURNING id INTO fixture;
 ${actorMode === 'owner' ? "PERFORM set_config('request.jwt.claim.sub', lucie_actor::text, true);" : actorMode === 'other' ? "PERFORM set_config('request.jwt.claim.sub', peggy_actor::text, true);" : ''}
 BEGIN
 ${changeVisit ? "UPDATE public.team_patients SET record=jsonb_set(record,'{visits,1,praticienne}','\"Sophie\"'::jsonb) WHERE id=fixture;" : "UPDATE public.team_patients SET practitioner='Sophie' WHERE id=fixture;"}
 GET DIAGNOSTICS updated_rows = ROW_COUNT;
 accepted := updated_rows = 1;
 EXCEPTION WHEN insufficient_privilege THEN accepted := false; END;
 IF accepted IS DISTINCT FROM ${expectedAccepted} THEN RAISE EXCEPTION 'Unexpected assignment permission'; END IF;
 PERFORM set_config('request.jwt.claim.sub', actor::text, true);
 SELECT record->'visits'->0->>'praticienne' INTO kept FROM public.team_patients WHERE id=fixture;
 IF kept IS DISTINCT FROM 'Lucie' THEN RAISE EXCEPTION 'Another date was modified'; END IF;
END $test$;
ROLLBACK;`], { encoding: 'utf8' });
  expect(result.status, result.stderr.replace(/DETAIL:[^\n]*/g, 'DETAIL: [masqué]')).toBe(0);
}

describe.skipIf(!canRun)('Droits réels — essais annulés sans données conservées', () => {
  it('Admin change la fiche Lucie vers Sophie', () => checkAssignment('admin', false, true));
  it('Lucie peut changer la praticienne de sa propre fiche vers Sophie', () => checkAssignment('owner', false, true));
  it('Peggy ne peut pas changer la fiche de Lucie', () => checkAssignment('other', false, false));
  it('Admin corrige le 26 novembre sans changer le 25 novembre', () => checkAssignment('admin', true, true));
  it('Lucie peut changer sa prise en charge datée du 26 novembre sans changer le 25 novembre', () => checkAssignment('owner', true, true));
  it('Peggy ne peut pas changer la prise en charge datée de Lucie', () => checkAssignment('other', true, false));
});