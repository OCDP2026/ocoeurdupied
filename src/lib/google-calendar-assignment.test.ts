import {afterEach,describe,expect,it,vi} from 'vitest';
import {reassignCalendarEvent,repairReassignedCalendarEvent,calendarMirrorId,updateCalendarAppointment} from './google-calendar.server';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('Transfert Google sans réécriture du rendez-vous',()=>{
  const original={id:'event',etag:'original-etag',summary:'Moulaert Benoit',description:'Notes originales',status:'confirmed',attachments:[{fileId:'photo'}],start:{dateTime:'2026-11-26T11:00:00Z'},end:{dateTime:'2026-11-26T11:45:00Z'}};
  it('déplace Lucie vers Sophie sans changer les heures ni les pièces jointes et applique le bleu',async()=>{
    vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');
    const fetcher=vi.fn().mockResolvedValueOnce(Response.json(original)).mockResolvedValueOnce(Response.json({...original,etag:'moved-etag'})).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({...original,colorId:'7'})).mockResolvedValueOnce(Response.json({}));vi.stubGlobal('fetch',fetcher);
    const result=await reassignCalendarEvent('lucie','sophie','event',original.start.dateTime,original.end.dateTime,'7');
    expect(result).toMatchObject({id:'event',colorUpdated:true});
    const move=fetcher.mock.calls[1];if(!move)throw Error('Missing move');expect(String(move[0])).toContain('/move?destination=sophielincz.ocdp%40gmail.com&sendUpdates=none');expect(move[1]).toMatchObject({method:'POST',headers:{'If-Match':'original-etag'}});
    const patch=fetcher.mock.calls[2];if(!patch)throw Error('Missing patch');const body=JSON.parse(patch[1].body);expect(body.colorId).toBe('7');expect(body.description).toContain('Notes originales');expect(body).not.toHaveProperty('start');expect(body).not.toHaveProperty('end');expect(body).not.toHaveProperty('attachments');
  });
  it('refuse un rendez-vous dont l’heure a changé avant toute écriture',async()=>{
    vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');const fetcher=vi.fn().mockResolvedValue(Response.json(original));vi.stubGlobal('fetch',fetcher);
    await expect(reassignCalendarEvent('lucie','sophie','event','2026-11-26T12:00:00Z',original.end.dateTime,'7')).rejects.toThrow('a changé');expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('réessaie uniquement la couleur après un transfert, sans déplacer une deuxième fois',async()=>{
    vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');const fetcher=vi.fn().mockResolvedValueOnce(Response.json(original)).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({...original,colorId:'7'})).mockResolvedValueOnce(Response.json({}));vi.stubGlobal('fetch',fetcher);
    expect(await repairReassignedCalendarEvent('sophie','event','7',original.start.dateTime,original.end.dateTime)).toMatchObject({colorUpdated:true});
    expect(fetcher.mock.calls.some(c=>String(c[0]).includes('/move?'))).toBe(false);
  });
  it('les rendez-vous importés ont une copie Google valide et stable, sans changer les anciennes copies',async()=>{
    const id=await calendarMirrorId('_imported-event');expect(id).toMatch(/^[0-9a-v]{5,1024}$/);expect(await calendarMirrorId('_imported-event')).toBe(id);expect(await calendarMirrorId('event')).toBe('eventocdp');
  });
  it('modifie la date, l’heure et l’adresse d’un rendez-vous Google sans perdre les notes ni les pièces jointes',async()=>{
    vi.stubEnv('LOVABLE_API_KEY','test');vi.stubEnv('GOOGLE_CALENDAR_API_KEY','test');
    const fetcher=vi.fn().mockResolvedValueOnce(Response.json(original)).mockResolvedValueOnce(Response.json({}));
    vi.stubGlobal('fetch',fetcher);
    const res=await updateCalendarAppointment('lucie','lucie','event',{expectedStart:original.start.dateTime,expectedEnd:original.end.dateTime,start:'2026-11-27T10:00:00Z',end:'2026-11-27T11:00:00Z',location:'Rue Exemple 5, 1070 Anderlecht',colorId:'3'});
    expect(res).toMatchObject({id:'event',colorUpdated:true});
    expect(fetcher.mock.calls.some(c=>String(c[0]).includes('/move?'))).toBe(false);
    const patch=fetcher.mock.calls[1];if(!patch)throw Error('Missing patch');
    const body=JSON.parse(patch[1].body);
    expect(body.start).toEqual({dateTime:'2026-11-27T10:00:00Z',timeZone:'Europe/Brussels'});
    expect(body.end).toEqual({dateTime:'2026-11-27T11:00:00Z',timeZone:'Europe/Brussels'});
    expect(body.location).toBe('Rue Exemple 5, 1070 Anderlecht');
    expect(body).not.toHaveProperty('attachments');
    expect(body).not.toHaveProperty('summary');
  });
});