import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';
import type { Patient } from './anamnesis/model';
import { mergeBookingFields, mergeDossierFields } from './booking-merge';
import { samePatientIdentity } from './patient-identity';
import { isAccountingExcludedMarker } from './accounting-review';
import { brusselsDateKey, canMarkCarePerformed } from './accounting-dashboard';
import { defaultAccount } from './accounting';

export const findLinkableBookings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const allowed = await context.supabase.rpc('can_access_booking', { _booking_id: data.bookingId });
    if (allowed.error || !allowed.data) throw new Error('Accès au rendez-vous refusé.');
    const srcRes = await context.supabase
      .from('bookings')
      .select('id,starts_at,practitioner,location,first_name,last_name,birth_date,address,phone,email,status')
      .eq('id', data.bookingId)
      .single();
    if (srcRes.error || !srcRes.data) throw new Error('Rendez-vous introuvable.');
    const src = srcRes.data;
    const srcDay = brusselsDateKey(src.starts_at);
    const startMs = Date.parse(src.starts_at);
    const dayFrom = new Date(startMs - 36 * 3600000).toISOString();
    const dayUntil = new Date(startMs + 36 * 3600000).toISOString();
    const tokens = [src.last_name, src.first_name]
      .join(' ')
      .split(/[^a-zA-ZÀ-ÿ0-9]+/)
      .map(t => t.trim())
      .filter(t => t.length >= 3)
      .slice(0, 4);
    const nameFilter = tokens.flatMap(t => [`last_name.ilike.%${t}%`, `first_name.ilike.%${t}%`]).join(',');

    const [sameDayRes, byNameRes] = await Promise.all([
      context.supabase
        .from('bookings')
        .select('id,starts_at,practitioner,location,first_name,last_name,birth_date,address,phone,email,status,access_notes')
        .is('purged_at', null)
        .neq('id', data.bookingId)
        .gte('starts_at', dayFrom)
        .lte('starts_at', dayUntil)
        .limit(40),
      nameFilter
        ? context.supabase
          .from('bookings')
          .select('id,starts_at,practitioner,location,first_name,last_name,birth_date,address,phone,email,status,access_notes')
          .is('purged_at', null)
          .neq('id', data.bookingId)
          .or(nameFilter)
          .order('starts_at', { ascending: false })
          .limit(40)
        : Promise.resolve({ data: [] }),
    ]);

    const merged = new Map<string, {
      id: string; starts_at: string; practitioner: string; location: string;
      first_name: string; last_name: string; birth_date: string; address: string;
      phone: string; email: string | null; status: string; sameDay: boolean; samePatient: boolean;
    }>();
    for (const row of [...(sameDayRes.data ?? []), ...(byNameRes.data ?? [])]) {
      if (merged.has(row.id)) continue;
      if (isAccountingExcludedMarker(`${row.last_name} ${row.first_name}`, `${row.access_notes ?? ''}`)) continue;
      const samePatient = samePatientIdentity(src, row);
      const sameDay = brusselsDateKey(row.starts_at) === srcDay;
      if (!samePatient && !sameDay) continue;
      merged.set(row.id, {
        id: row.id,
        starts_at: row.starts_at,
        practitioner: row.practitioner,
        location: row.location,
        first_name: row.first_name,
        last_name: row.last_name,
        birth_date: row.birth_date,
        address: row.address,
        phone: row.phone,
        email: row.email,
        status: row.status,
        sameDay,
        samePatient,
      });
    }
    return [...merged.values()].sort((a, b) =>
      Number(b.sameDay && b.samePatient) - Number(a.sameDay && a.samePatient)
      || Number(b.samePatient) - Number(a.samePatient)
      || Number(a.status === 'cancelled') - Number(b.status === 'cancelled')
      || Math.abs(Date.parse(a.starts_at) - startMs) - Math.abs(Date.parse(b.starts_at) - startMs),
    ).slice(0, 15);
  });

/** Transfers missing booking + clinical information from one booking to another, optionally cancelling the source as a duplicate. */
export const transferBookingInfo = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({
    sourceBookingId: z.string().uuid(),
    targetBookingId: z.string().uuid(),
    cancelSourceAsDuplicate: z.boolean().optional(),
    markTargetOk: z.boolean().optional(),
  }).refine(v => v.sourceBookingId !== v.targetBookingId, 'Choisissez une autre fiche que celle en cours.').parse(d))
  .handler(async ({ data, context }) => {
    const [srcAccess, dstAccess] = await Promise.all([
      context.supabase.rpc('can_access_booking', { _booking_id: data.sourceBookingId }),
      context.supabase.rpc('can_access_booking', { _booking_id: data.targetBookingId }),
    ]);
    if (srcAccess.error || !srcAccess.data || dstAccess.error || !dstAccess.data) {
      throw new Error('Vous n’avez pas accès aux deux fiches à relier.');
    }
    const [srcRes, dstRes] = await Promise.all([
      context.supabase.from('bookings').select('id,phone,email,extra_emails,address,sector,birth_date,referral,referral_other,access_notes,notes,calendar_event_id,location,starts_at,status').eq('id', data.sourceBookingId).single(),
      context.supabase.from('bookings').select('id,phone,email,extra_emails,address,sector,birth_date,referral,referral_other,access_notes,notes,calendar_event_id,location,starts_at,status').eq('id', data.targetBookingId).single(),
    ]);
    if (srcRes.error || !srcRes.data || dstRes.error || !dstRes.data) {
      throw new Error('L’une des fiches est introuvable.');
    }
    const { patch, transferredFields } = mergeBookingFields(dstRes.data, srcRes.data);
    if (Object.keys(patch).length) {
      const upd = await context.supabase.from('bookings').update(patch).eq('id', data.targetBookingId);
      if (upd.error) throw new Error('Les informations n’ont pas pu être transférées vers l’autre fiche.');
    }

    const [srcClin, dstClin] = await Promise.all([
      context.supabase.rpc('can_access_clinical', { _booking_id: data.sourceBookingId }),
      context.supabase.rpc('can_access_clinical', { _booking_id: data.targetBookingId }),
    ]);
    if (srcClin.data && dstClin.data) {
      const [srcDocRes, dstDocRes] = await Promise.all([
        context.supabase.rpc('read_clinical_dossier', { _booking_id: data.sourceBookingId }),
        context.supabase.rpc('read_clinical_dossier', { _booking_id: data.targetBookingId }),
      ]);
      const srcRec = (srcDocRes.data as unknown as { record?: { dossier: Patient; version: number } | null } | null)?.record;
      const dstRec = (dstDocRes.data as unknown as { record?: { dossier: Patient; version: number } | null } | null)?.record;
      if (srcRec?.dossier && dstRec?.dossier) {
        const mergedDoc = mergeDossierFields(dstRec.dossier, srcRec.dossier);
        if (mergedDoc.changed) {
          const savedDoc = await context.supabase.rpc('write_clinical_dossier', {
            _booking_id: data.targetBookingId,
            _version: dstRec.version,
            _dossier: JSON.parse(JSON.stringify(mergedDoc.dossier)) as Json,
          });
          if (!savedDoc.error && savedDoc.data && !transferredFields.includes('dossier clinique')) {
            transferredFields.push('dossier clinique');
          }
        }
      }
    }

    if (data.markTargetOk) {
      const dstAcc = await context.supabase.from('booking_accounts').select('booking_id,amount_cents,charge_mode,commission_percent,rent_cents,performed,validation_status,care_location,collected_by_sophie').eq('booking_id', data.targetBookingId).maybeSingle();
      const base = dstAcc.data ?? { ...defaultAccount(dstRes.data.location, dstRes.data.starts_at), booking_id: data.targetBookingId, care_location: dstRes.data.location === 'domicile' ? 'domicile' : 'cabinet' };
      await context.supabase.from('booking_accounts').upsert({
        booking_id: data.targetBookingId,
        amount_cents: base.amount_cents,
        charge_mode: base.charge_mode,
        commission_percent: base.commission_percent,
        rent_cents: base.rent_cents,
        performed: base.performed,
        collected_by_sophie: Boolean(base.collected_by_sophie),
        care_location: base.care_location,
        validation_status: 'OK',
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      });
    }

    let cancelledSource = false;
    if (data.cancelSourceAsDuplicate) {
      const cancelUpd = await context.supabase
        .from('bookings')
        .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), change_reason: 'Doublon' })
        .eq('id', data.sourceBookingId);
      if (cancelUpd.error) throw new Error('Infos transférées, mais le doublon n’a pas pu être annulé.');
      const srcAcc = await context.supabase.from('booking_accounts').select('booking_id,amount_cents,charge_mode,commission_percent,rent_cents,care_location').eq('booking_id', data.sourceBookingId).maybeSingle();
      const baseSrc = srcAcc.data ?? { ...defaultAccount(srcRes.data.location, srcRes.data.starts_at), care_location: srcRes.data.location === 'domicile' ? 'domicile' : 'cabinet' };
      await context.supabase.from('booking_accounts').upsert({
        booking_id: data.sourceBookingId,
        amount_cents: baseSrc.amount_cents,
        charge_mode: baseSrc.charge_mode,
        commission_percent: baseSrc.commission_percent,
        rent_cents: baseSrc.rent_cents,
        performed: false,
        validation_status: 'Doublon',
        care_location: baseSrc.care_location,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      });
      cancelledSource = true;
    }

    return { ok: true, transferredFields, cancelledSource };
  });

/** Links an unimported Google Agenda duplicate directly into an existing booking without creating a second care row. */
export const linkGoogleDuplicateToBooking = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({
    targetBookingId: z.string().uuid(),
    calendarEventId: z.string().trim().min(1).max(1024),
    title: z.string().max(400).optional(),
    comments: z.string().max(4000).optional(),
    address: z.string().max(400).optional(),
    phone: z.string().max(50).optional(),
    email: z.string().max(160).optional(),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    careLocation: z.enum(['cabinet', 'domicile']),
    amountCents: z.number().int().min(0).max(10000000),
    markPerformed: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const allowed = await context.supabase.rpc('can_access_booking', { _booking_id: data.targetBookingId });
    if (allowed.error || !allowed.data) throw new Error('Accès au rendez-vous refusé.');
    const dstRes = await context.supabase
      .from('bookings')
      .select('id,phone,email,extra_emails,address,sector,birth_date,referral,referral_other,access_notes,notes,calendar_event_id,location,starts_at,status')
      .eq('id', data.targetBookingId)
      .single();
    if (dstRes.error || !dstRes.data) throw new Error('Rendez-vous cible introuvable.');
    if (dstRes.data.status === 'cancelled') throw new Error('Ce rendez-vous est annulé et ne peut pas être retenu.');

    const { patch, transferredFields } = mergeBookingFields(dstRes.data, {
      phone: data.phone,
      email: data.email,
      address: data.careLocation === 'domicile' ? data.address : undefined,
      birth_date: data.birthDate,
      access_notes: data.comments?.trim() || data.title?.trim() || undefined,
      notes: data.comments?.trim() || undefined,
      calendar_event_id: data.calendarEventId,
    });
    const upd = await context.supabase.from('bookings').update(patch).eq('id', data.targetBookingId);
    if (upd.error) throw new Error('Impossible de relier le rendez-vous Google Agenda à cette fiche.');

    const existingAcc = await context.supabase
      .from('booking_accounts')
      .select('charge_mode,commission_percent,rent_cents,performed,collected_by_sophie,payment_method')
      .eq('booking_id', data.targetBookingId)
      .maybeSingle();
    const fallback = defaultAccount(data.careLocation, dstRes.data.starts_at);
    const canPerform = canMarkCarePerformed(dstRes.data.starts_at, Date.now());
    const performed = data.markPerformed !== undefined
      ? (data.markPerformed && canPerform)
      : Boolean(existingAcc.data?.performed && canPerform);

    const accUpd = await context.supabase.from('booking_accounts').upsert({
      booking_id: data.targetBookingId,
      amount_cents: data.amountCents,
      charge_mode: existingAcc.data?.charge_mode ?? fallback.charge_mode,
      commission_percent: existingAcc.data?.commission_percent ?? fallback.commission_percent,
      rent_cents: existingAcc.data?.rent_cents ?? fallback.rent_cents,
      performed,
      collected_by_sophie: Boolean(existingAcc.data?.collected_by_sophie),
      care_location: data.careLocation,
      validation_status: 'OK',
      ...(existingAcc.data?.payment_method ? { payment_method: existingAcc.data.payment_method } : {}),
      updated_by: context.userId,
      updated_at: new Date().toISOString(),
    });
    if (accUpd.error) throw new Error('Le doublon a été relié, mais le montant n’a pas pu être enregistré.');

    return { ok: true, bookingId: data.targetBookingId, transferredFields, performed };
  });