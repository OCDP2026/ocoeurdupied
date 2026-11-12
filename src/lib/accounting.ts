export type AccountValues = { amount_cents: number; charge_mode: "percentage" | "fixed"; commission_percent: number; rent_cents: number; performed: boolean };
export function defaultAccount(location: string): AccountValues {
  return { amount_cents: location === "domicile" ? 6000 : 5000, charge_mode: "percentage", commission_percent: 20, rent_cents: 0, performed: false };
}
export function chargeCents(value: AccountValues) {
  return value.charge_mode === "fixed" ? value.rent_cents : Math.round(value.amount_cents * value.commission_percent / 100);
}
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${(/^[=+@\-\t\r]/.test(text) ? "'" : "") + text.replaceAll('"', '""')}"`;
}