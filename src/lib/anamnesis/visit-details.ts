export const VISIT_REASONS = ['Soin de pédicurie', 'Douleur', 'Ongle incarné', 'Cor / durillon', 'Mycose', 'Plaie / pansement', 'Suivi du pied diabétique', 'Bilan podologique', 'Autre'] as const;

export function patientAge(birthDate: string, date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [year = 0, month = 0, day = 0] = birthDate.split('-').map(Number);
  const current = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const [cy = 0, cm = 0, cd = 0] = current.split('-').map(Number);
  const age = cy - year - (cm < month || (cm === month && cd < day) ? 1 : 0);
  return age >= 0 ? age : null;
}

export const visitToday = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());