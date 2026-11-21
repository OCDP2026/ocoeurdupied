import { describe, expect, it } from 'vitest';
import { birthDateCandidates, isBirthDateQuery, nameSearchText, patientMatchesSearch } from './appointment-search';

describe('birthDateCandidates', () => {
  it('accepte une date de naissance au format belge avec slash', () => {
    expect(birthDateCandidates('12/03/1965')).toEqual(['1965-03-12']);
  });
  it('accepte les séparateurs tiret et point', () => {
    expect(birthDateCandidates('1-3-1965')).toEqual(['1965-03-01']);
    expect(birthDateCandidates('05.11.1978')).toEqual(['1978-11-05']);
  });
  it('accepte le format ISO déjà normalisé', () => {
    expect(birthDateCandidates('1965-03-12')).toEqual(['1965-03-12']);
  });
  it('ignore un simple nom ou prénom', () => {
    expect(birthDateCandidates('Dupont')).toEqual([]);
    expect(birthDateCandidates('Marie')).toEqual([]);
  });
});

describe('nameSearchText', () => {
  it('neutralise les caractères spéciaux de filtre', () => {
    expect(nameSearchText('Du%pont_,(x)')).toBe('Du pont x');
  });
  it('conserve un nom ou prénom simple', () => {
    expect(nameSearchText('  Sophie  ')).toBe('Sophie');
  });
});

describe('isBirthDateQuery', () => {
  it('reconnaît une date de naissance', () => {
    expect(isBirthDateQuery('12/03/1965')).toBe(true);
  });
  it('rejette un nom', () => {
    expect(isBirthDateQuery('Lincz')).toBe(false);
  });
});

it('retrouve ANJOS Tiago avec nom et prénom dans les deux ordres', () => {
  expect(patientMatchesSearch('ANJOS', 'Tiago', '1992-03-27', 'ANJOS Tiago')).toBe(true);
  expect(patientMatchesSearch('ANJOS', 'Tiago', '1992-03-27', 'Tiago ANJOS')).toBe(true);
  expect(patientMatchesSearch('ANJOS', 'Tiago', '1992-03-27', 'ANJOS Jules')).toBe(false);
});
