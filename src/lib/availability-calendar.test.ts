import { expect, it, vi, afterEach } from 'vitest';
import { availabilityCalendarPeriod, availabilityEventId } from './availability-calendar';
import { syncAvailabilityWindow } from './google-calendar.server';
const w={id:'ec388e17-bca4-4062-90dc-6d7fe3d2df2d',exception_date:'2026-11-26',starts:'00:00:00',ends:'23:59:00',kind:'indisponible',active:true,sectors:[]};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it('la journée entière Peggy du 26 novembre couvre le 26 uniquement',()=>{
  expect(availabilityCalendarPeriod(w)).toEqual({start:{date:'2026-11-26'},end:{date:'2026-11-27'}});
});
it('conserve les heures belges exactes des indisponibilités partielles',()=>{
  expect(availabilityCalendarPeriod({...w,starts:'09:00',ends:'13:00'})).toEqual({start:{dateTime:'2026-11-26T08:00:00.000Z',timeZone:'Europe/Brussels'},end:{dateTime:'2026-11-26T12:00:00.000Z',timeZone:'Europe/Brussels'}});
});
it('renvoyer la même plage ne crée pas un deuxième événement Google',async()=>{
  vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');
  let exists=false;
  const fetcher=vi.fn(async(_url:string,init?:RequestInit)=>{
    if(init?.method==='POST'){exists=true;return new Response('{}');}
    if(init?.method==='PATCH')return new Response('{}');
    return new Response('{}',{status:exists?200:404});
  });vi.stubGlobal('fetch',fetcher);
  await syncAvailabilityWindow('peggy',w);await syncAvailabilityWindow('peggy',w);
  expect(fetcher.mock.calls.filter(([,init])=>init?.method==='POST')).toHaveLength(1);
  expect(fetcher.mock.calls.filter(([,init])=>init?.method==='PATCH')).toHaveLength(1);
  const post=fetcher.mock.calls.find(([,init])=>init?.method==='POST');
  expect(JSON.parse(String(post?.[1]?.body)).id).toBe(availabilityEventId(w.id));
});
it('une indisponibilité limitée à des secteurs ne bloque pas tous les lieux dans Google',async()=>{
  vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');
  const fetcher=vi.fn(async()=>new Response('{}',{status:404}));vi.stubGlobal('fetch',fetcher);
  expect(await syncAvailabilityWindow('peggy',{...w,sectors:['z2']})).toEqual({synced:false});
  expect(fetcher).toHaveBeenCalledTimes(1);
});