import { z } from 'zod';

export const CALENDAR_ASSIGNMENT_AUDIT = 'réattribution agenda externe · ';
export const CALENDAR_REASSIGNED_MARKER = '[Réattribution ÔCDP]';
type CalendarCopy={iCalUID?:string;practitioner?:string;description?:string;start:{date?:string;dateTime?:string};end:{date?:string;dateTime?:string}};
export function supersededCalendarCopy(copy:CalendarCopy,live:CalendarCopy[]) {
  return live.some(e=>e.description?.includes(CALENDAR_REASSIGNED_MARKER)&&e.practitioner&&e.practitioner!==copy.practitioner&&e.iCalUID&&e.iCalUID===copy.iCalUID&&Date.parse(e.start.dateTime??e.start.date??'')===Date.parse(copy.start.dateTime??copy.start.date??'')&&Date.parse(e.end.dateTime??e.end.date??'')===Date.parse(copy.end.dateTime??copy.end.date??''));
}
export const calendarAssignmentSchema = z.object({
  eventId:z.string().min(1).max(1024), source:z.enum(['peggy','lucie','sophie']),
  target:z.enum(['peggy','lucie','sophie']), expectedStart:z.string().datetime({offset:true}),
  expectedEnd:z.string().datetime({offset:true}), reason:z.string().trim().min(1).max(500),
}).refine(d=>d.source!==d.target,'Choisissez une autre praticienne.');
export const externalAppointmentEditSchema = z.object({
  eventId: z.string().min(1).max(1024),
  source: z.enum(['peggy', 'lucie', 'sophie']),
  target: z.enum(['peggy', 'lucie', 'sophie']),
  expectedStart: z.string().datetime({ offset: true }),
  expectedEnd: z.string().datetime({ offset: true }),
  start: z.string().datetime({ offset: true }),
  end: z.string().datetime({ offset: true }),
  locationMode: z.enum(['cabinet', 'domicile']),
  address: z.string().trim().max(400),
  locationChanged: z.boolean(),
  reason: z.string().trim().min(1).max(500),
}).superRefine((d, ctx) => {
  const startMs = Date.parse(d.start);
  const endMs = Date.parse(d.end);
  if (endMs <= startMs) {
    ctx.addIssue({ code: 'custom', path: ['end'], message: 'L’heure de fin doit suivre l’heure de début.' });
  } else if (endMs - startMs < 15 * 60000 || endMs - startMs > 8 * 3600000) {
    ctx.addIssue({ code: 'custom', path: ['end'], message: 'La durée du rendez-vous doit être comprise entre 15 minutes et 8 heures.' });
  }
  if (d.locationChanged && d.locationMode === 'domicile' && d.address.trim().length < 5) {
    ctx.addIssue({ code: 'custom', path: ['address'], message: 'Indiquez l’adresse complète du soin à domicile.' });
  }
  const changedPractitioner = d.source !== d.target;
  const changedTime = startMs !== Date.parse(d.expectedStart) || endMs !== Date.parse(d.expectedEnd);
  if (!changedPractitioner && !changedTime && !d.locationChanged) {
    ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Modifiez au moins une information du rendez-vous.' });
  }
});
export type ExternalAppointmentEditInput = z.infer<typeof externalAppointmentEditSchema>;

const pracLabel = (p: string) => p.toLowerCase() === 'lucie' ? 'Lucie' : p.toLowerCase() === 'sophie' ? 'Sophie' : 'Peggy';
const fmtBrussels = (iso: string) => new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const fmtBrusselsTime = (iso: string) => new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

export function externalAppointmentChangeSummary(input: {
  source: string;
  target: string;
  expectedStart: string;
  expectedEnd: string;
  start: string;
  end: string;
  previousPlace: string;
  nextPlace: string;
  locationChanged: boolean;
}): string {
  const lines: string[] = [];
  if (input.source.toLowerCase() !== input.target.toLowerCase()) {
    lines.push(`Praticienne : ${pracLabel(input.source)} → ${pracLabel(input.target)}`);
  }
  if (Date.parse(input.start) !== Date.parse(input.expectedStart) || Date.parse(input.end) !== Date.parse(input.expectedEnd)) {
    lines.push(`Date et heure : ${fmtBrussels(input.expectedStart)}–${fmtBrusselsTime(input.expectedEnd)} → ${fmtBrussels(input.start)}–${fmtBrusselsTime(input.end)}`);
  }
  if (input.locationChanged) {
    lines.push(`Lieu / adresse : ${input.previousPlace} → ${input.nextPlace}`);
  }
  return lines.length ? `Modifications enregistrées :\n• ${lines.join('\n• ')}` : 'Rendez-vous enregistré.';
}
export const calendarAssignmentEntrySchema=z.object({eventId:z.string(),source:z.string(),target:z.string(),start:z.string(),end:z.string(),title:z.string(),reason:z.string(),state:z.enum(['requested','completed','failed'])});
export type CalendarAssignmentEntry=z.infer<typeof calendarAssignmentEntrySchema>;
export function readCalendarAssignment(action:string):CalendarAssignmentEntry|null {
  if(!action.startsWith(CALENDAR_ASSIGNMENT_AUDIT))return null;
  try {const r=calendarAssignmentEntrySchema.safeParse(JSON.parse(action.slice(CALENDAR_ASSIGNMENT_AUDIT.length)));return r.success?r.data:null;}catch{return null;}
}