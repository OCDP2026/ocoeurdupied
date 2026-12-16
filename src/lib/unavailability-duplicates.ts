/**
 * Doublons d'absences (« OFF ») : comme pour les rendez-vous des patients, l'application n'affiche
 * qu'une seule absence quand plusieurs se superposent pour la même praticienne (import TimeTree,
 * planning automatique, saisie manuelle). Une absence entièrement couverte par une autre est masquée.
 * Demande de Sophie, 17/12/2026.
 */
type Entry = { start: string; end: string; practitioner: string | null; unavailability?: boolean; cancelled?: boolean; localWindowId?: string; allDay?: boolean };

const ms = (value: string) => Date.parse(value.length === 10 ? `${value}T00:00:00` : value);

export function dropCoveredUnavailabilities<T extends Entry>(rows: T[]): T[] {
  const offs = rows.filter((r) => r.unavailability && !r.cancelled && r.practitioner);
  const hidden = new Set<T>();
  offs.forEach((row, index) => {
    const s = ms(row.start), e = ms(row.end);
    if (!Number.isFinite(s) || !Number.isFinite(e)) return;
    const cover = offs.some((other, j) => other !== row && !hidden.has(other) && other.practitioner === row.practitioner
      && ms(other.start) <= s && ms(other.end) >= e
      // Strictly larger absence, or exact duplicate listed earlier: keep the first, hide the others.
      && (ms(other.start) < s || ms(other.end) > e || j < index));
    if (cover) hidden.add(row);
  });
  return rows.filter((r) => !hidden.has(r));
}
