import { realBirthDate, samePatientIdentity } from './patient-identity';

export type CareOrigin = 'doctoranytime' | 'site' | 'internal' | 'timetree';
export type CareOriginLabel = 'D' | 'S' | 'I' | 'T';

export type MergeableBooking = {
  id: string;
  status: string;
  practitioner: string;
  starts_at: string;
  ends_at: string | null;
  first_name: string;
  last_name: string;
  birth_date?: string | null;
  address?: string | null;
  sector?: string | null;
  postal_code?: string | null;
  phone?: string | null;
  email?: string | null;
  referral?: string | null;
  origin?: CareOrigin | string | null;
  access_notes?: string | null;
  notes?: string | null;
};

export function careOrigin(booking: { origin?: string | null | undefined; referral?: string | null | undefined }): CareOrigin {
  const ref = booking.referral?.trim().toLowerCase() ?? '';
  if (booking.origin === 'doctoranytime' || ref === 'doctoranytime') return 'doctoranytime';
  if (booking.origin === 'site') return 'site';
  if (booking.origin === 'timetree' || ref === 'import timetree') return 'timetree';
  if (booking.origin === 'internal') return 'internal';
  return 'internal';
}

export function careOriginLabel(booking: { origin?: string | null | undefined; referral?: string | null | undefined }): CareOriginLabel {
  const origin = careOrigin(booking);
  return origin === 'doctoranytime' ? 'D' : origin === 'site' ? 'S' : origin === 'timetree' ? 'T' : 'I';
}

export function careOriginTitle(label: CareOriginLabel): string {
  return label === 'D' ? 'Doctoranytime' : label === 'S' ? 'Site' : label === 'T' ? 'TimeTree' : 'Import interne';
}

export function isRawDoctoranytimeText(value: string | null | undefined): boolean {
  return /\/\s*Phone\s*:/i.test(value ?? '') && /\/\s*Email\s*:/i.test(value ?? '');
}

function localDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

function quality(booking: MergeableBooking): number {
  return (realBirthDate(booking.birth_date) ? 4 : 0)
    + (booking.phone?.trim() ? 2 : 0)
    + (booking.email?.trim() ? 2 : 0)
    + (booking.address?.trim() ? 1 : 0)
    + (isRawDoctoranytimeText(booking.access_notes) ? -4 : 1)
    + (booking.status !== 'cancelled' ? 1 : 0);
}

function uniqueText(...values: Array<string | null | undefined>): string | null {
  const lines = values.flatMap(value => (value ?? '').split('\n')).map(line => line.trim()).filter(Boolean);
  return lines.length ? [...new Set(lines)].join('\n') : null;
}

function mergeInto<T extends MergeableBooking>(primary: T, duplicate: T): T & { merged_duplicates: number } {
  const preferred = quality(duplicate) > quality(primary) ? duplicate : primary;
  const secondary = preferred === primary ? duplicate : primary;
  return {
    ...primary,
    ...preferred,
    birth_date: realBirthDate(preferred.birth_date) || realBirthDate(secondary.birth_date) || preferred.birth_date,
    address: preferred.address?.trim() || secondary.address,
    sector: preferred.sector?.trim() || secondary.sector,
    postal_code: preferred.postal_code?.trim() || secondary.postal_code,
    phone: preferred.phone?.trim() || secondary.phone,
    email: preferred.email?.trim() || secondary.email,
    access_notes: uniqueText(preferred.access_notes, secondary.access_notes),
    notes: uniqueText(preferred.notes, secondary.notes),
    merged_duplicates: ((primary as T & { merged_duplicates?: number }).merged_duplicates ?? 0)
      + ((duplicate as T & { merged_duplicates?: number }).merged_duplicates ?? 0) + 1,
  };
}

export function sameBookedCare(a: MergeableBooking, b: MergeableBooking): boolean {
  if (!samePatientIdentity(a, b)) return false;
  const rawMatch = isRawDoctoranytimeText(a.access_notes) || isRawDoctoranytimeText(b.access_notes);
  const sameTime = Math.abs(Date.parse(a.starts_at) - Date.parse(b.starts_at)) < 60_000;
  const rawSameDay = rawMatch && localDay(a.starts_at) === localDay(b.starts_at);
  if (!sameTime && !rawSameDay) return false;
  return rawMatch || a.practitioner.toLowerCase() === b.practitioner.toLowerCase();
}

/** Display one clean entry while preserving every useful detail from duplicate imports. */
export function consolidateBookedCare<T extends MergeableBooking>(rows: T[]): Array<T & { merged_duplicates: number }> {
  const result: Array<T & { merged_duplicates: number }> = [];
  for (const row of rows) {
    const index = result.findIndex(other => sameBookedCare(row, other));
    if (index < 0) result.push({ ...row, merged_duplicates: 0 });
    else result[index] = mergeInto(result[index]!, row);
  }
  return result;
}

/** One patient result, keeping the latest appointment and all authorized practitioner links. */
export function consolidatePatientEntries<T extends MergeableBooking & { related_practitioners?: string[] }>(rows: T[]): Array<T & { merged_duplicates: number }> {
  const result: Array<T & { merged_duplicates: number }> = [];
  for (const row of rows) {
    const index = result.findIndex(other => samePatientIdentity(row, other));
    if (index < 0) {
      result.push({ ...row, merged_duplicates: 0 });
      continue;
    }
    const current = result[index]!;
    const merged = mergeInto(current, row);
    result[index] = {
      ...merged,
      id: current.id,
      starts_at: current.starts_at,
      ends_at: current.ends_at,
      practitioner: current.practitioner,
      status: current.status,
      origin: current.origin,
      referral: current.referral,
      related_practitioners: [...new Set([...(current.related_practitioners ?? []), ...(row.related_practitioners ?? [])])],
    };
  }
  return result;
}
