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
export const calendarAssignmentEntrySchema=z.object({eventId:z.string(),source:z.string(),target:z.string(),start:z.string(),end:z.string(),title:z.string(),reason:z.string(),state:z.enum(['requested','completed','failed'])});
export type CalendarAssignmentEntry=z.infer<typeof calendarAssignmentEntrySchema>;
export function readCalendarAssignment(action:string):CalendarAssignmentEntry|null {
  if(!action.startsWith(CALENDAR_ASSIGNMENT_AUDIT))return null;
  try {const r=calendarAssignmentEntrySchema.safeParse(JSON.parse(action.slice(CALENDAR_ASSIGNMENT_AUDIT.length)));return r.success?r.data:null;}catch{return null;}
}