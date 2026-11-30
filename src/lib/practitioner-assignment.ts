const VALID_PRACTITIONERS = new Set(['peggy', 'lucie', 'sophie']);

export function canReassignPractitioner(
  isAdmin: boolean,
  actorName: string | null | undefined,
  currentPractitioner: string | null | undefined,
) {
  if (isAdmin) return true;
  const actor = actorName?.trim().toLowerCase() ?? '';
  const current = currentPractitioner?.trim().toLowerCase() ?? '';
  return Boolean(actor && current && actor === current);
}

export function assertPractitionerChange(canChange: boolean, previous: string | null | undefined, next: string) {
  if (previous === next) return;
  if (!canChange) throw new Error('Vous pouvez modifier uniquement la praticienne de vos propres rendez-vous et fiches.');
  if (!VALID_PRACTITIONERS.has(next.trim().toLowerCase())) throw new Error('Praticienne destinataire invalide.');
}

export function assertVisitPractitionerChanges(canChange: boolean, previous: { id: string; praticienne?: unknown }[], next: { id: string; praticienne?: unknown }[]) {
  for (const visit of next) {
    const old = previous.find(v => v.id === visit.id);
    if (old) assertPractitionerChange(canChange, typeof old.praticienne === 'string' ? old.praticienne : '', typeof visit.praticienne === 'string' ? visit.praticienne : '');
  }
}