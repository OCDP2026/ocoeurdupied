export type AccountValues = {
  amount_cents: number;
  charge_mode: "percentage" | "fixed";
  commission_percent: number;
  rent_cents: number;
  performed: boolean;
  collected_by_sophie?: boolean | null;
  validation_status?: "OK" | "À vérifier" | "Doublon" | "Exclu" | null;
  care_location?: "cabinet" | "domicile" | null;
};
const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" });
export function defaultAccount(location: string, startsAt?: string): AccountValues {
  const day = startsAt && Number.isFinite(Date.parse(startsAt)) ? dayFormatter.format(new Date(startsAt)) : "2026-11-01";
  const oldRate = day <= "2026-10-31";
  return { amount_cents: location === "domicile" ? (oldRate ? 5000 : 6000) : (oldRate ? 4000 : 5000), charge_mode: "percentage", commission_percent: 20, rent_cents: 0, performed: false, collected_by_sophie: false };
}
export function cabinetShareCents(value: AccountValues) {
  return value.charge_mode === "fixed" ? value.rent_cents : Math.round(value.amount_cents * value.commission_percent / 100);
}
/** Signed Part ÔCDP: +20% (or fixed rent) when collected by practitioner, -80% (cabinet share minus amount) when collected by Sophie. */
export function chargeCents(value: AccountValues) {
  const cabinet = cabinetShareCents(value);
  return value.collected_by_sophie ? cabinet - value.amount_cents : cabinet;
}
/** Practitioner net earnings for the care: always amount minus cabinet share, regardless of who collected payment. */
export function netPractitionerCents(value: AccountValues) {
  return value.amount_cents - cabinetShareCents(value);
}
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${(/^[=+@\-\t\r]/.test(text) ? "'" : "") + text.replaceAll('"', '""')}"`;
}