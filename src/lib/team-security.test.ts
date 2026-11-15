import { describe,expect,it } from 'vitest';
import { clinicalAllowed,shareIsActive,PHOTO_LINK_SECONDS } from './team-security';
describe('Règles de confidentialité',()=>{
  it('un admin seul ne lit aucun dossier clinique même partagé',()=>expect(clinicalAllowed(['admin'],true,true)).toBe(false));
  it('la responsable dispose de l’accès clinique total',()=>expect(clinicalAllowed(['admin','responsable'],false,false)).toBe(true));
  it('le compte administratif cumulant les rôles de Sophie conserve tous les accès cliniques',()=>{const sophieRoles=['admin','responsable'];const administrativeRoles=[...sophieRoles];expect(clinicalAllowed(administrativeRoles,false,false)).toBe(true);expect(clinicalAllowed(administrativeRoles,false,false)).toBe(clinicalAllowed(sophieRoles,false,false));});
  it('une praticienne non affectée et sans partage est refusée',()=>{expect(clinicalAllowed(['praticienne'],false,false)).toBe(false);expect(clinicalAllowed(['praticienne'],true,false)).toBe(true);expect(clinicalAllowed(['renfort'],false,true)).toBe(true);});
  it('un partage exige l’accord et expire précisément à sa fin',()=>{expect(shareIsActive(100,200,false,true,199)).toBe(true);expect(shareIsActive(100,200,false,true,200)).toBe(false);expect(shareIsActive(100,null,false,false,199)).toBe(false);expect(shareIsActive(100,null,true,true,199)).toBe(false);});
  it('les liens photos expirent après cinq minutes',()=>expect(PHOTO_LINK_SECONDS).toBe(300));
});