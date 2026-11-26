export function assertPractitionerChange(isAdmin: boolean, previous: string | null | undefined, next: string) {
  if (previous !== next && !isAdmin) throw new Error('Le changement de praticienne est réservé à Admin.');
}

export function assertVisitPractitionerChanges(isAdmin: boolean, previous: { id: string; praticienne?: unknown }[], next: { id: string; praticienne?: unknown }[]) {
  for (const visit of next) {
    const old = previous.find(v => v.id === visit.id);
    if (old) assertPractitionerChange(isAdmin, typeof old.praticienne === 'string' ? old.praticienne : '', typeof visit.praticienne === 'string' ? visit.praticienne : '');
  }
}