/** Codes postaux pour lesquels la réservation en ligne est refusée (appel au 0476 79 43 09). */
export const PHONE_ONLY_POSTAL_CODES = ["1000", "1210"] as const;

export function isPhoneOnlyPostalCode(code: string): boolean {
  return (PHONE_ONLY_POSTAL_CODES as readonly string[]).includes(code.trim());
}
