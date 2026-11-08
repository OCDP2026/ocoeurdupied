export type AdminFilter = "all" | "paid" | "cancelled" | "modified";

type BookingLike = {
  status: string;
  deposit_paid_cents: number | null;
  reschedule_count?: number | null;
};

export function adminCategories(b: BookingLike): Exclude<AdminFilter, "all">[] {
  const out: Exclude<AdminFilter, "all">[] = [];
  if ((b.deposit_paid_cents ?? 0) > 0) out.push("paid");
  if (b.status === "cancelled") out.push("cancelled");
  if ((b.reschedule_count ?? 0) > 0) out.push("modified");
  return out;
}

export function postalCodeOf(address: string | null): string | null {
  return address?.match(/\b(\d{4})\b/)?.[1] ?? null;
}
