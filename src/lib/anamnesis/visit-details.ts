export const VISIT_REASONS = ['Soin de pédicurie', 'Douleur', 'Ongle incarné', 'Cor / durillon', 'Mycose', 'Plaie / pansement', 'Suivi du pied diabétique', 'Bilan podologique', 'Autre'] as const;

export function patientAge(birthDate: string, date = new Date()): number | null {
  if (!birthDate || birthDate === '1900-01-01' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [year = 0, month = 0, day = 0] = birthDate.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day, 12));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  const current = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const [cy = 0, cm = 0, cd = 0] = current.split('-').map(Number);
  const age = cy - year - (cm < month || (cm === month && cd < day) ? 1 : 0);
  return age >= 0 && age <= 120 ? age : null;
}

export const visitToday = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());