import { describe, expect, it } from 'vitest';
import { privateClinicalFolder } from './clinical-drive-policy';
describe('Archives cliniques Drive', () => {
  it('refuse un dossier public', () => expect(privateClinicalFolder({permissions:[{type:'anyone',role:'writer'}]})).toBe(false));
  it('autorise le partage hérité uniquement lorsque son accès au contenu est désactivé', () => expect(privateClinicalFolder({inheritedPermissionsDisabled:true,permissions:[{type:'anyone',permissionDetails:[{inherited:true}]},{type:'user',role:'writer'}]})).toBe(true));
  it('refuse un partage public direct même dans un dossier limité', () => expect(privateClinicalFolder({inheritedPermissionsDisabled:true,permissions:[{type:'anyone',permissionDetails:[{inherited:false}]}]})).toBe(false));
  it('refuse les permissions inconnues', () => expect(privateClinicalFolder({})).toBe(false));
});