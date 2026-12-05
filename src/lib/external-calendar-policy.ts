export type CalendarOccurrence = {
  id: string; iCalUID?: string; summary?: string; description?: string; location?: string;
  practitioner?: string; calendarId?: string;
  start: { date?: string; dateTime?: string }; end: { date?: string; dateTime?: string };
};
const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
export function isCalendarUnavailability(summary: string) {
  return /^(indisponibilite|indisponible|jour off|off)(?:\s|$|[·:—-])/.test(normalize(summary));
}
const stamp = (d: { date?: string; dateTime?: string }) => d.dateTime ? String(Date.parse(d.dateTime)) : d.date ?? '';
export function sameCalendarOccurrence(a: CalendarOccurrence, b: CalendarOccurrence) {
  if (a.practitioner && b.practitioner && a.practitioner !== b.practitioner) return false;
  if (stamp(a.start) !== stamp(b.start) || stamp(a.end) !== stamp(b.end)) return false;
  if (a.iCalUID && a.iCalUID === b.iCalUID) return true;
  if (normalize(a.summary ?? '') !== normalize(b.summary ?? '')) return false;
  if (isCalendarUnavailability(a.summary ?? '')) return true;
  return normalize(a.description ?? '') === normalize(b.description ?? '') && normalize(a.location ?? '') === normalize(b.location ?? '');
}
export function deduplicateCalendarOccurrences<T extends CalendarOccurrence>(events: T[]) {
  const result: T[] = [];
  // Prefer the attributed live calendar over its central or iCal copy.
  for (const e of [...events].sort((a,b) => Number(Boolean(b.practitioner)) - Number(Boolean(a.practitioner)) || Number(Boolean(b.calendarId)) - Number(Boolean(a.calendarId)))) {
    if (!result.some(candidate => sameCalendarOccurrence(candidate, e))) result.push(e);
  }
  return result;
}
export function canEditCalendarUnavailability(admin: boolean, own: string | undefined, target: string | undefined) {
  return admin || Boolean(own && target && own.toLowerCase() === target.toLowerCase());
}
export function canReadTeamCalendarOccurrence(admin: boolean, own: string | undefined, target: string | undefined, off: boolean, availabilityOnly: boolean) {
  if (availabilityOnly) return off;
  return admin || Boolean(own && target?.toLowerCase() === own.toLowerCase());
}