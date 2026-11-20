import { expect, it } from 'vitest';
import { patientIdentityKey } from './patient-identity';
it('rapproche nom prénom et naissance malgré casse et espaces', () => {
  expect(patientIdentityKey(' VAN  GEEL ', ' Marie ', '1970-04-12')).toBe(patientIdentityKey('van geel', 'marie', '1970-04-12'));
});
it('ne fusionne pas les homonymes de naissances différentes', () => {
  expect(patientIdentityKey('Dupont', 'Marie', '1970-04-12')).not.toBe(patientIdentityKey('Dupont', 'Marie', '1970-04-13'));
});
it('ne fusionne pas les prénoms différents', () => {
  expect(patientIdentityKey('Dupont', 'Marie', '1970-04-12')).not.toBe(patientIdentityKey('Dupont', 'Lucie', '1970-04-12'));
});