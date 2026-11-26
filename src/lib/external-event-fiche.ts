/** Browser-safe matching between a read-only agenda event and a saved patient fiche. */
export type SavedFicheRef = { id: string; last_name: string; first_name: string; practitioner: string | null; rdv?: string | null };

export function brusselsLocalMinute(iso: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  return `${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}`;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Prefer the fiche created from the same Doctoranytime appointment, then a fiche whose full name appears in the event title. */
export function savedFicheForEvent(event: { start: string; title: string; practitioner: string | null }, fiches: SavedFicheRef[], allowReassigned = false) {
  const samePractitioner = (f: SavedFicheRef) => !event.practitioner || !f.practitioner || f.practitioner.toLowerCase() === event.practitioner.toLowerCase();
  const local = brusselsLocalMinute(event.start);
  const byRdv = fiches.find(f => f.rdv === local && samePractitioner(f));
  if (byRdv) return byRdv;
  const title = norm(event.title);
  const matching = fiches.filter(f => f.last_name.trim() && f.first_name.trim() && title.includes(norm(f.last_name.trim())) && title.includes(norm(f.first_name.trim())));
  const ownMatch = matching.find(samePractitioner);
  if (ownMatch) return ownMatch;
  // Only callers holding authorized fiche rows may opt into a unique reassigned identity.
  return allowReassigned && matching.length === 1 ? matching[0] ?? null : null;
}
