import type { Patient, Visit } from './anamnesis/model';
import { realBirthDate } from './patient-identity';
import { isCabinetAddress } from './appointment-title';

export type MergeableBookingRecord = {
  phone?: string | null | undefined;
  email?: string | null | undefined;
  extra_emails?: string[] | null | undefined;
  address?: string | null | undefined;
  sector?: string | null | undefined;
  birth_date?: string | null | undefined;
  referral?: string | null | undefined;
  referral_other?: string | null | undefined;
  access_notes?: string | null | undefined;
  notes?: string | null | undefined;
  calendar_event_id?: string | null | undefined;
};

export type BookingMergePatch = {
  phone?: string;
  email?: string | null;
  extra_emails?: string[];
  address?: string;
  sector?: string | null;
  birth_date?: string;
  referral?: string;
  referral_other?: string | null;
  access_notes?: string | null;
  notes?: string | null;
  calendar_event_id?: string | null;
};

function combineUniqueLines(...values: Array<string | null | undefined>): string | null {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const val of values) {
    for (const raw of (val ?? '').split('\n')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(trimmed);
    }
  }
  return lines.length ? lines.join('\n') : null;
}

/** Copies missing contact/address/notes/calendar fields from source into target without overwriting target values. */
export function mergeBookingFields(
  target: MergeableBookingRecord,
  source: MergeableBookingRecord,
): { patch: BookingMergePatch; transferredFields: string[] } {
  const patch: BookingMergePatch = {};
  const transferredFields: string[] = [];

  if (!target.phone?.trim() && source.phone?.trim()) {
    patch.phone = source.phone.trim();
    transferredFields.push('téléphone');
  }
  if (!target.email?.trim() && source.email?.trim()) {
    patch.email = source.email.trim();
    transferredFields.push('e-mail');
  }
  const mergedExtra = [...new Set([...(target.extra_emails ?? []), ...(source.extra_emails ?? [])].map(e => e.trim().toLowerCase()).filter(Boolean))];
  if (mergedExtra.length > (target.extra_emails ?? []).length) {
    patch.extra_emails = mergedExtra;
    transferredFields.push('autres e-mails');
  }
  const targetHasAddr = Boolean(target.address?.trim()) && !isCabinetAddress(target.address);
  const sourceHasAddr = Boolean(source.address?.trim()) && !isCabinetAddress(source.address);
  if (!targetHasAddr && sourceHasAddr) {
    patch.address = source.address!.trim();
    transferredFields.push('adresse');
  } else if (!target.address?.trim() && source.address?.trim()) {
    patch.address = source.address.trim();
    transferredFields.push('adresse');
  }
  if (!target.sector?.trim() && source.sector?.trim()) {
    patch.sector = source.sector.trim();
  }
  const targetBirth = realBirthDate(target.birth_date);
  const sourceBirth = realBirthDate(source.birth_date);
  if (!targetBirth && sourceBirth) {
    patch.birth_date = sourceBirth;
    transferredFields.push('date de naissance');
  }
  if (!target.referral?.trim() && source.referral?.trim()) {
    patch.referral = source.referral.trim();
    if (!target.referral_other?.trim() && source.referral_other?.trim()) patch.referral_other = source.referral_other.trim();
    transferredFields.push('référence');
  }
  const combinedAccess = combineUniqueLines(target.access_notes, source.access_notes);
  if (combinedAccess && combinedAccess !== (target.access_notes?.trim() || null)) {
    patch.access_notes = combinedAccess.slice(0, 2000);
    transferredFields.push('commentaires');
  }
  const combinedNotes = combineUniqueLines(target.notes, source.notes);
  if (combinedNotes && combinedNotes !== (target.notes?.trim() || null)) {
    patch.notes = combinedNotes.slice(0, 4000);
    if (!transferredFields.includes('commentaires')) transferredFields.push('notes');
  }
  if (!target.calendar_event_id?.trim() && source.calendar_event_id?.trim()) {
    patch.calendar_event_id = source.calendar_event_id.trim();
    transferredFields.push('lien Google Agenda');
  }
  return { patch, transferredFields };
}

function visitHasContent(v: Visit): boolean {
  return Boolean(
    v.motif?.trim() || v.anamnese?.trim() || v.notes?.trim() || v.suivi?.trim() || v.compteRendu?.trim()
    || v.photosAvant?.length || v.photosApres?.length || v.photosPansement?.length || v.externalPhotoLinks?.length,
  );
}

/** Copies missing identity, medical history and visits from source dossier into target dossier without losing target data. */
export function mergeDossierFields(target: Patient, source: Patient): { dossier: Patient; changed: boolean } {
  let changed = false;
  const next: Patient = { ...target };

  const fillText = (key: 'tel' | 'email' | 'adresse' | 'cp' | 'commune' | 'adresseInfo' | 'mutuelle' | 'medecin' | 'allergieDetail' | 'pathologies' | 'chirurgie' | 'referral' | 'referralOther') => {
    if (!next[key]?.trim() && source[key]?.trim()) {
      (next as Record<string, unknown>)[key] = source[key].trim();
      changed = true;
    }
  };
  for (const key of ['tel', 'email', 'adresse', 'cp', 'commune', 'adresseInfo', 'mutuelle', 'medecin', 'allergieDetail', 'pathologies', 'chirurgie', 'referral', 'referralOther'] as const) {
    fillText(key);
  }
  const targetBirth = realBirthDate(next.naissance);
  const sourceBirth = realBirthDate(source.naissance);
  if (!targetBirth && sourceBirth) { next.naissance = sourceBirth; changed = true; }
  if (next.allergie == null && source.allergie != null) { next.allergie = source.allergie; changed = true; }

  const existingPathos = new Set((next.pathologiesList ?? []).map(p => `${p.label}|${p.periode}`.toLowerCase()));
  const extraPathos = (source.pathologiesList ?? []).filter(p => p.label.trim() && !existingPathos.has(`${p.label}|${p.periode}`.toLowerCase()));
  if (extraPathos.length) { next.pathologiesList = [...(next.pathologiesList ?? []), ...extraPathos]; changed = true; }

  const existingMeds = new Set((next.medications ?? []).map(m => m.name.trim().toLowerCase()));
  const extraMeds = (source.medications ?? []).filter(m => m.name.trim() && !existingMeds.has(m.name.trim().toLowerCase()));
  if (extraMeds.length) { next.medications = [...(next.medications ?? []), ...extraMeds]; changed = true; }

  const existingSurg = new Set((next.chirurgies ?? []).map(c => `${c.label}|${c.annee}`.toLowerCase()));
  const extraSurg = (source.chirurgies ?? []).filter(c => c.label.trim() && !existingSurg.has(`${c.label}|${c.annee}`.toLowerCase()));
  if (extraSurg.length) { next.chirurgies = [...(next.chirurgies ?? []), ...extraSurg]; changed = true; }

  if (!next.responsable?.nom?.trim() && source.responsable?.nom?.trim()) {
    next.responsable = { ...source.responsable };
    changed = true;
  }

  const existingVisitIds = new Set(next.visits.map(v => v.id));
  const extraVisits = (source.visits ?? []).filter(v => !existingVisitIds.has(v.id) && visitHasContent(v));
  if (extraVisits.length) {
    next.visits = [...next.visits, ...extraVisits];
    changed = true;
  }

  if (changed) next.updatedAt = new Date().toISOString();
  return { dossier: next, changed };
}