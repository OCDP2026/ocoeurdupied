/** Codes postaux acceptés pour la réservation en ligne (validés par le cabinet). */
export const ONLINE_POSTAL_CODES = [
  // Bruxelles (sans 1000 ni 1210)
  "1020", "1030", "1040", "1050", "1060", "1070", "1080", "1081", "1082", "1083", "1090",
  "1120", "1130", "1140", "1150", "1160", "1170", "1180", "1190", "1200",
  // Brabant flamand autour de Bruxelles
  "1600", "1601", "1602", "1620", "1630", "1640", "1650", "1651", "1652", "1653", "1654",
  "1700", "1701", "1702", "1703", "1730", "1731", "1780", "1785",
  "1800", "1820", "1830", "1831", "1850", "1851", "1852", "1853", "1860", "1861",
  "1930", "1932", "1933", "1950", "1970", "3070", "3071", "3078", "3080", "3090", "1560",
  "1500", "1501", "1502",
] as const;

export function isOnlinePostalCode(code: string): boolean {
  return (ONLINE_POSTAL_CODES as readonly string[]).includes(code.trim());
}

/** Code complet (4 chiffres) en dehors de la liste : réservation par téléphone uniquement. */
export function isPhoneOnlyPostalCode(code: string): boolean {
  const c = code.trim();
  return /^\d{4}$/.test(c) && !isOnlinePostalCode(c);
}
