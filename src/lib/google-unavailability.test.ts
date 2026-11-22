import { afterEach, expect, it, vi } from 'vitest';
import { searchCalendarEvents, updateCalendarUnavailability } from './google-calendar.server';
const event={id:'one',summary:'Indisponibilité',etag:'etag1',description:'Notes à conserver',start:{dateTime:'2026-11-16T12:30:00+01:00'},end:{dateTime:'2026-11-16T19:01:00+01:00'}};
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
function mock() {
  vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');
  const fetcher=vi.fn(async(url:string,init?:RequestInit)=>new Response(JSON.stringify(init?.method==='PATCH'?event:url.includes('?')?{items:[event,{...event,id:'two',etag:'etag2'}]}:event),{status:200}));
  vi.stubGlobal('fetch',fetcher);return fetcher;
}
it('modifie ensemble les deux copies de l’indisponibilité sans écraser les notes',async()=>{
  const fetcher=mock();
  expect(await updateCalendarUnavailability('peggy','one','2026-11-16T12:00:00Z','2026-11-16T19:00:00Z',event.start.dateTime,event.end.dateTime)).toEqual({updated:2});
  const writes=fetcher.mock.calls.filter(([,init])=>init?.method==='PATCH');
  expect(writes).toHaveLength(2);
  for(const [,init] of writes)expect(JSON.parse(String(init?.body))).toEqual({start:{dateTime:'2026-11-16T12:00:00Z',timeZone:'Europe/Brussels'},end:{dateTime:'2026-11-16T19:00:00Z',timeZone:'Europe/Brussels'}});
});
it('refuse une indisponibilité qui a changé depuis l’ouverture sans effectuer d’écriture',async()=>{
  const fetcher=mock();
  await expect(updateCalendarUnavailability('peggy','one','2026-11-16T12:00:00Z','2026-11-16T19:00:00Z','2026-11-16T10:00:00Z',event.end.dateTime)).rejects.toThrow('Cette plage a changé');
  expect(fetcher.mock.calls.some(([,init])=>init?.method==='PATCH')).toBe(false);
});
it('recherche aussi les réservations annulées uniquement dans l’agenda de la praticienne',async()=>{
  const fetcher=mock();await searchCalendarEvents('Trilili','peggy');
  expect(fetcher).toHaveBeenCalledTimes(1);
  const url=fetcher.mock.calls[0]?.[0]??'';
  expect(url).toContain('e0fb21e5619f');expect(url).toContain('q=Trilili');expect(url).toContain('showDeleted=true');
});