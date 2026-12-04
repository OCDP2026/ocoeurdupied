import { expect, it } from 'vitest';
import { patientIdentityKey, samePatientIdentity } from './patient-identity';
it('rapproche nom prénom et naissance malgré casse et espaces', () => {
  expect(patientIdentityKey(' VAN  GEEL ', ' Marie ', '1970-04-12')).toBe(patientIdentityKey('van geel', 'marie', '1970-04-12'));
});
it('ne fusionne pas les homonymes de naissances différentes', () => {
  expect(patientIdentityKey('Dupont', 'Marie', '1970-04-12')).not.toBe(patientIdentityKey('Dupont', 'Marie', '1970-04-13'));
});
it('ne fusionne pas les prénoms différents', () => {
  expect(patientIdentityKey('Dupont', 'Marie', '1970-04-12')).not.toBe(patientIdentityKey('Dupont', 'Lucie', '1970-04-12'));
});
it('reconnaît les inversions et ignore 01/01/1900 quand une vraie naissance existe', () => {
  expect(samePatientIdentity(
    { last_name: 'VAN AUDENAERDE', first_name: 'Katlijn', birth_date: '1900-01-01' },
    { last_name: 'Katlijn', first_name: 'Van Audenaerde', birth_date: '1978-05-12' },
  )).toBe(true);
});
it('refuse deux vraies naissances différentes', () => {
  expect(samePatientIdentity(
    { last_name: 'Bakalli', first_name: 'Meryem', birth_date: '1978-05-12' },
    { last_name: 'Meryem', first_name: 'Bakalli', birth_date: '1979-05-12' },
  )).toBe(false);
});