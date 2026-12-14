import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { FOOT_VIEW_TITLES, photoAcceptanceError } from './anamnesis/photo-policy';

const PHOTO_AI_CHECK_ENABLED = false;

export const validatePodologyPhoto = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({image:z.string().max(2500000),title:z.enum(FOOT_VIEW_TITLES)}).parse(d))
  .handler(async ({data,context}) => {
    const member=await context.supabase.rpc('is_team_member',{_user_id:context.userId});
    const roles=await context.supabase.from('user_roles').select('role').eq('user_id',context.userId);
    if(member.error||!member.data||roles.error||!roles.data?.some(r=>['admin','praticienne','renfort'].includes(r.role)))throw new Error('Contrôle réservé aux praticiennes actives.');
    // Contrôle IA des photos suspendu à la demande de Sophie (14/12/2026) : toute photo est acceptée.
    // L'analyse des photos pour compléter l'anamnèse (analyzePodologyPhotos) reste active.
    if (!PHOTO_AI_CHECK_ENABLED) return {accepted:true,message:null};
    const { validatePhoto } = await import('./podology-photo.server');
    const result = await validatePhoto(data.image,data.title,getRequest().signal);
    return {accepted:photoAcceptanceError(result)===null,message:photoAcceptanceError(result)};
  });

export const analyzePodologyPhotos = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId:z.string().uuid().optional(), before:z.array(z.string().max(2500000)).min(1).max(12), after:z.array(z.string().max(2500000)).max(12), beforeViews:z.array(z.string().max(120)).max(12).optional(), afterViews:z.array(z.string().max(120)).max(12).optional() }).parse(d))
  .handler(async ({data,context}) => {
    if (data.bookingId) {
      const r = await context.supabase.rpc('read_clinical_dossier',{_booking_id:data.bookingId});
      if (r.error || !r.data) throw new Error('Accès clinique refusé.');
    } else {
      const r = await context.supabase.rpc('is_team_member',{_user_id:context.userId});
      if (r.error || !r.data) throw new Error('Accès réservé à une praticienne active.');
      const roles=await context.supabase.from('user_roles').select('role').eq('user_id',context.userId);
      if(roles.error||!roles.data?.some(r=>['admin','praticienne','renfort'].includes(r.role)))throw new Error('Analyse réservée aux praticiennes autorisées.');
    }
    const { analyzePhotos } = await import('./podology-photo.server');
    return analyzePhotos(data.before,data.after,getRequest().signal,data.beforeViews,data.afterViews);
  });