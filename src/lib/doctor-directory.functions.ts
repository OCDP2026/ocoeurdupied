import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { doctorSuggestions, type DirectoryDoctor } from './doctor-directory';

export const searchDoctors = createServerFn({method:'GET'}).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({name:z.string().trim().min(2).max(100)}).parse(d))
  .handler(async ({data,context}) => {
    const {data:allowed,error} = await context.supabase.rpc('is_team_member',{_user_id:context.userId});
    if(error || !allowed) throw new Error('Accès équipe requis.');
    const url = new URL('https://apps.health.belgium.be/healthpro-search-engine/api/professional');
    url.search = new URLSearchParams({name:data.name,professionType:'PHYSICIAN',from:'0',size:'8'}).toString();
    try {
      const response = await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
      if(!response.ok) { console.error('Health PRO indisponible',response.status); return {doctors:[],error:'L’annuaire est momentanément indisponible. Vous pouvez saisir les coordonnées ou ouvrir Health PRO.'}; }
      const result = await response.json() as {data?:DirectoryDoctor[]};
      return {doctors:doctorSuggestions(result.data ?? []),error:''};
    } catch { return {doctors:[],error:'L’annuaire ne répond pas. Réessayez ou ouvrez Health PRO.'}; }
  });