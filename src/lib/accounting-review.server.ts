import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { classifyAccountingRows, type ReviewAppointment } from "./accounting-review";
export async function readAccountingRows(client: SupabaseClient<Database>, from: string, until: string) {
  const page = (offset: number) => client.from("bookings")
    .select("id,starts_at,ends_at,practitioner,location,first_name,last_name,birth_date,address,status,phone,email,access_notes,calendar_event_id")
    .is("purged_at", null).gte("starts_at", from).lt("starts_at", until)
    .order("starts_at", { ascending: true }).order("id", { ascending: true }).range(offset, offset + 499);
  let result = await page(0);
  if (result.error) throw new Error("Les rendez-vous de Ma compta n’ont pas pu être chargés.");
  const rows = [...(result.data ?? [])];
  for (let offset = 500; result.data?.length === 500; offset += 500) {
    result = await page(offset);
    if (result.error) throw new Error("Lecture des rendez-vous interrompue. Réessayez avant de valider les comptes.");
    rows.push(...(result.data ?? []));
  }
  return rows;
}
export async function reviewCandidate(client: SupabaseClient<Database>, candidate: ReviewAppointment) {
  const start = Date.parse(candidate.starts_at);
  const rows = await readAccountingRows(client, new Date(start - 86400000).toISOString(), new Date(start + 86400000).toISOString());
  return classifyAccountingRows([...rows.filter(r => r.id !== candidate.id).map(r => ({ ...r, comments: `${r.access_notes ?? ""}` })), candidate])[candidate.id];
}
export async function requireBillableBooking(client: SupabaseClient<Database>, bookingId: string) {
  const [booking, account] = await Promise.all([
    client.from("bookings").select("id,starts_at,practitioner,status,last_name,first_name,birth_date,address,phone,access_notes").eq("id", bookingId).single(),
    client.from("booking_accounts").select("validation_status").eq("booking_id", bookingId).maybeSingle(),
  ]);
  if (booking.error || !booking.data || account.error) throw new Error("Rendez-vous inaccessible.");
  const review = await reviewCandidate(client, { ...booking.data, comments: `${booking.data.access_notes ?? ""}` });
  if (booking.data.status === "cancelled" || (account.data?.validation_status ?? review?.validation) !== "OK") throw new Error("Ce soin est hors facturation. Vérifiez sa validation dans Ma compta avant de créer un document.");
}