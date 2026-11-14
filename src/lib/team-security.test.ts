import { describe,expect,it } from 'vitest';
import { clinicalAllowed,requiresMfa,shareIsActive,TEAM_IDLE_MS,PHOTO_LINK_SECONDS,teamSessionExpired } from './team-security';
describe('Règles de confidentialité',()=>{
  it('exige la double vérification pour admin et responsable',()=>{expect(requiresMfa(['admin'])).toBe(true);expect(requiresMfa(['responsable'])).toBe(true);expect(requiresMfa(['praticienne'])).toBe(false);});
  it('un admin seul ne lit aucun dossier clinique même partagé',()=>expect(clinicalAllowed(['admin'],true,true)).toBe(false));
  it('la responsable dispose de l’accès clinique total',()=>expect(clinicalAllowed(['admin','responsable'],false,false)).toBe(true));
  it('une praticienne non affectée et sans partage est refusée',()=>{expect(clinicalAllowed(['praticienne'],false,false)).toBe(false);expect(clinicalAllowed(['praticienne'],true,false)).toBe(true);expect(clinicalAllowed(['renfort'],false,true)).toBe(true);});
  it('un partage exige l’accord et expire précisément à sa fin',()=>{expect(shareIsActive(100,200,false,true,199)).toBe(true);expect(shareIsActive(100,200,false,true,200)).toBe(false);expect(shareIsActive(100,null,false,false,199)).toBe(false);expect(shareIsActive(100,null,true,true,199)).toBe(false);});
  it('expire après exactement deux heures même si la praticienne travaille',()=>{expect(TEAM_IDLE_MS).toBe(7200000);expect(teamSessionExpired(1000,7200999)).toBe(false);expect(teamSessionExpired(1000,7201000)).toBe(true);});
  it('les liens photos expirent après cinq minutes',()=>expect(PHOTO_LINK_SECONDS).toBe(300));
});