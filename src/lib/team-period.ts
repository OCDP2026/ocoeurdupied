import { z } from 'zod';
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v);
export const periodSchema = z.object({ from: day, until: day, practitioners: z.array(z.string().trim().min(1).max(80)).max(50).default([]) }).refine(v => v.until >= v.from, 'La date de fin doit suivre la date de début.');
export function inBrusselsPeriod(iso: string, from: string, until: string) {
  const local = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date(iso));
  return local >= from && local <= until;
}