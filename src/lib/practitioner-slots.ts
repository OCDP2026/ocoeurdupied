import { practitioners, type PractitionerId } from './booking-rules';

export type PractitionerSlot = { start: number; practitioner: PractitionerId };

/** Preserve every eligible practitioner; rotate ties instead of favoring array order. */
export function practitionerSlots(date: string, groups: { practitioner: PractitionerId; slots: number[] }[]): PractitionerSlot[] {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const times = [...new Set(groups.flatMap(group => group.slots))].sort((a, b) => a - b);
  return times.flatMap((start, index) => {
    const eligible = practitioners.map(p => p.id).filter(id => groups.some(group => group.practitioner === id && group.slots.includes(start)));
    const offset = (day + index) % eligible.length;
    return [...eligible.slice(offset), ...eligible.slice(0, offset)].map(practitioner => ({ start, practitioner }));
  });
}