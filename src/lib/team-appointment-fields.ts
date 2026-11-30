import { referralChoice } from './booking-rules';
import { sectorFromAddress } from './home-sectors';

// Only columns explicitly granted for team logistics; clinical notes stay private.
export const appointmentFields = 'id,practitioner,location,starts_at,ends_at,first_name,last_name,birth_date,phone,email,address,status,access_notes,extra_emails,referral,referral_other' as const;
export const appointmentMutationFields = `${appointmentFields},calendar_event_id,operation_id,reschedule_count` as const;
export function appointmentDraft(row: { practitioner: string; location: string; starts_at: string; first_name: string; last_name: string; birth_date: string; phone: string; email: string | null; address: string; access_notes?: string | null; extra_emails?: string[] | null; referral?: string | null; referral_other?: string | null }) {
  return {
    practitioner: row.practitioner.trim().toLowerCase() === 'lucie' ? 'Lucie' as const : row.practitioner.trim().toLowerCase() === 'sophie' ? 'Sophie' as const : 'Peggy' as const,
    location: row.location === 'domicile' ? 'domicile' as const : 'cabinet' as const,
    starts: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(row.starts_at)).replace(' ', 'T'),
    firstName: row.first_name, lastName: row.last_name, birthDate: row.birth_date,
    phone: row.phone, email: row.email ?? '', address: row.address,
    sector: sectorFromAddress(row.address)?.slug ?? '',
    accessNotes: row.access_notes ?? '',
    extraEmails: (row.extra_emails ?? []).join(', '),
    referral: referralChoice(row.referral),
    referralOther: row.referral_other ?? '',
  };
}