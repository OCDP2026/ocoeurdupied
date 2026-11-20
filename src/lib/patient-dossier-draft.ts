import type { Patient, Visit } from './anamnesis/model';

export function mergePatientDraft(existing: Patient, draft: Patient, booking: { firstName: string; lastName: string; birthDate: string; phone: string; email: string; address: string; practitioner: 'Peggy' | 'Lucie' | 'Sophie'; location: 'cabinet' | 'domicile' }): Patient {
  const visits = draft.visits.map(v => ({ ...v, praticienne: booking.practitioner, lieu: booking.location === 'domicile' ? 'Domicile' as const : 'Cabinet' as const }));
  return { ...existing, ...draft, id: existing.id, createdAt: existing.createdAt, ...(existing.docs ? { docs: existing.docs } : {}), ...(existing.driveFileId ? { driveFileId: existing.driveFileId } : {}), nom: booking.lastName, prenom: booking.firstName, naissance: booking.birthDate, tel: booking.phone, email: booking.email, adresse: draft.adresse, visits: [...visits, ...existing.visits.filter(v => !visits.some(d => d.id === v.id) && hasBilan(v))] };
}

function hasBilan(v: Visit): boolean {
  return Boolean(v.motif || v.anamnese || v.notes || v.planSoin || v.actes?.length || v.motifs?.length || v.actesPieds?.gauche.length || v.actesPieds?.droit.length || v.photosAvant?.length || v.photosApres?.length || Object.values(v.pieds ?? {}).some(foot => foot.peau || foot.coloration || foot.forme || foot.empreinte || foot.appuis || Object.values(foot.constats ?? {}).some(f => f.items.length || f.details || f.photos.length)));
}

export function latestBilan(visits: Visit[], today: string): Visit | undefined {
  return visits.filter(v => v.date <= today && hasBilan(v)).sort((a, b) => b.date.localeCompare(a.date))[0];
}