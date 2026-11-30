type Details = { starts: string; practitioner: string; location: string; address: string; phone: string; birthDate: string; firstName: string; lastName: string; email: string; accessNotes: string; extraEmails?: string; referral?: string; referralOther?: string };
export function appointmentChangeSummary(previous: Details | null, next: Details): string {
  if (!previous) return 'Rendez-vous enregistré.';
  const changes: string[] = [];
  const when = new Date(next.starts).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' });
  if (previous.starts !== next.starts) changes.push(`Date et heure modifiées : ${when}.`);
  if (previous.location !== next.location || previous.address !== next.address) changes.push(`Changement de lieu bien enregistré, le RDV est prévu le ${when} à ${next.location === 'cabinet' ? 'Meise, au cabinet' : next.address}.`);
  if (previous.phone !== next.phone) changes.push(`Nouveau numéro de téléphone enregistré : ${next.phone}.`);
  if (previous.birthDate !== next.birthDate) changes.push(`Date de naissance corrigée : ${next.birthDate.split('-').reverse().join('/')}.`);
  if (previous.practitioner !== next.practitioner) changes.push(`Praticienne modifiée : rendez-vous attribué à ${next.practitioner}.`);
  if (previous.firstName !== next.firstName || previous.lastName !== next.lastName) changes.push(`Identité corrigée : ${next.lastName} ${next.firstName}.`);
  if (previous.email !== next.email) changes.push(`Adresse e-mail enregistrée : ${next.email || 'non renseignée'}.`);
  if (previous.accessNotes !== next.accessNotes) changes.push(`Notes du rendez-vous enregistrées : ${next.accessNotes || 'non renseignées'}.`);
  if (previous.extraEmails !== next.extraEmails) changes.push(`Autres adresses e-mail : ${next.extraEmails || 'non renseignées'}.`);
  if (previous.referral !== next.referral || previous.referralOther !== next.referralOther) changes.push(`Référence : ${next.referral || 'non précisée'}${next.referralOther ? ` — ${next.referralOther}` : ''}.`);
  return changes.join('\n') || 'Modification enregistrée.';
}