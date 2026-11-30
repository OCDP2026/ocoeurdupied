import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { isoDateTimeInput } from './iso-datetime';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { appointmentDuration, brusselsToUtc, practitioners, timeToMinutes } from './booking-rules';
import { googleEventTitle } from './appointment-title';
import { hashToken } from './booking-management.functions';
import { sectorFromAddress } from './home-sectors';
import { buildCopyCalendarDots } from './appointment-share';
import { inBrusselsPeriod } from './team-period';

const commentSchema = z.object({
  bookingId: z.string().uuid(),
  comment: z.string().max(500),
});

/** Saves a simple free-text note on an authorized booking without moving or re-emailing it. */
export const saveTeamAppointmentComment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => commentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const allowed = await context.supabase.rpc('can_access_booking', { _booking_id: data.bookingId });
    if (allowed.error || !allowed.data) throw new Error('Modification refusée.');
    const clean = data.comment.trim() || null;
    const updated = await context.supabase
      .from('bookings')
      .update({ access_notes: clean })
      .eq('id', data.bookingId)
      .select('id,access_notes')
      .single();
    if (updated.error || !updated.data) throw new Error('Le commentaire n’a pas pu être enregistré.');
    return { ok: true, comment: updated.data.access_notes ?? '' };
  });

const externalCopySourceSchema = z.object({
  practitioner: z.enum(['Peggy', 'Lucie', 'Sophie']),
  startsAt: isoDateTimeInput,
  location: z.enum(['cabinet', 'domicile']),
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().max(200).optional(),
  address: z.string().max(400).optional(),
  accessNotes: z.string().max(500).optional(),
});

const copySchema = z.object({
  bookingId: z.string().uuid().optional(),
  externalSource: externalCopySourceSchema.optional(),
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(24),
  sendPatientEmail: z.boolean().default(false),
  force: z.boolean().optional(),
}).refine((d) => Boolean(d.bookingId || d.externalSource), 'Rendez-vous source requis.');

/** Copies an existing booking or Google Agenda appointment to one or more selected dates at the same Brussels local time. */
export const copyTeamAppointmentToDates = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => copySchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ data: team, error: teamError }, { data: admin }, { data: me }] = await Promise.all([
      context.supabase.rpc('is_team_member', { _user_id: context.userId }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('display_name').eq('user_id', context.userId).eq('active', true).maybeSingle(),
    ]);
    if (teamError || !team) throw new Error('Accès équipe refusé.');
    if (data.force && !admin) throw new Error('Le forçage est réservé à l’administration.');

    let src: {
      practitioner: string;
      location: string;
      starts_at: string;
      first_name: string;
      last_name: string;
      birth_date: string;
      phone: string;
      email: string | null;
      extra_emails: string[] | null;
      address: string;
      sector: string | null;
      access_notes: string | null;
      care: string | null;
      referral: string | null;
      referral_other: string | null;
    };

    if (data.bookingId) {
      const access = await context.supabase.rpc('can_access_booking', { _booking_id: data.bookingId });
      if (access.error || !access.data) throw new Error('Accès au rendez-vous refusé.');
      const sourceRes = await context.supabase
        .from('bookings')
        .select('id,practitioner,location,starts_at,ends_at,first_name,last_name,birth_date,phone,email,extra_emails,address,sector,access_notes,care,referral,referral_other')
        .eq('id', data.bookingId)
        .single();
      if (sourceRes.error || !sourceRes.data) throw new Error('Rendez-vous source introuvable.');
      src = sourceRes.data;
    } else if (data.externalSource) {
      const ext = data.externalSource;
      if (!admin && me?.display_name?.toLowerCase() !== ext.practitioner.toLowerCase()) {
        throw new Error('Accès au rendez-vous refusé.');
      }
      const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
      src = {
        practitioner: ext.practitioner,
        location: ext.location,
        starts_at: ext.startsAt,
        first_name: ext.firstName,
        last_name: ext.lastName,
        birth_date: ext.birthDate ?? todayIso,
        phone: ext.phone?.trim() ?? '',
        email: ext.email?.trim() || 'agenda.ocdp@gmail.com',
        extra_emails: [],
        address: ext.location === 'domicile' ? (ext.address?.trim() || '') : 'Cabinet, Eeuwfeestlaan 6, 1860 Meise',
        sector: null,
        access_notes: ext.accessNotes?.trim() || null,
        care: 'Soin de pédicure médicale',
        referral: 'Doctoranytime',
        referral_other: null,
      };
    } else {
      throw new Error('Rendez-vous source introuvable.');
    }
    const practitioner = src.practitioner === 'Lucie' ? 'Lucie' : src.practitioner === 'Sophie' ? 'Sophie' : 'Peggy';
    const key = practitioner.toLowerCase() as 'peggy' | 'lucie' | 'sophie';
    const location = src.location === 'domicile' ? 'domicile' : 'cabinet';
    const duration = appointmentDuration(location);
    const sector = location === 'domicile' ? (src.sector || sectorFromAddress(src.address)?.slug || null) : null;

    const { hasBookingCalendar, insertEvent } = await import('./google-calendar.server');
    if (!hasBookingCalendar(key)) throw new Error('L’agenda Google de cette praticienne doit être connecté avant de copier ses rendez-vous.');
    const { freeSlots } = await import('./booking-availability.server');
    const { calendarDossierFields } = await import('./calendar-dossier.server');
    const { notifyAgendaChange } = await import('./agenda-notification.server');
    const { patientDriveFolderUrl } = await import('./clinical-drive.server');
    const { sendTemplateEmail } = await import('./email-templates/send-email');

    const timeStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Brussels',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(src.starts_at));
    const forced = Boolean(data.force && admin);
    const uniqueDates = [...new Set(data.dates)].sort();
    const created: { date: string; bookingId: string }[] = [];
    const failed: { date: string; reason: string }[] = [];
    const driveFolderUrl = await patientDriveFolderUrl({ nom: src.last_name, prenom: src.first_name, naissance: src.birth_date });

    for (const day of uniqueDates) {
      const startMs = brusselsToUtc(day, timeToMinutes(timeStr));
      const startIso = new Date(startMs).toISOString();
      const endIso = new Date(startMs + duration * 60000).toISOString();

      if (!forced) {
        const available = await freeSlots(day, key, duration, location, { ...(sector ? { sector } : {}) });
        if (!available.includes(startMs)) {
          failed.push({ date: day, reason: 'Créneau indisponible (horaire, secteur ou autre rendez-vous).' });
          continue;
        }
      }

      const operation = crypto.randomUUID();
      const managementToken = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((v) => v.toString(16).padStart(2, '0')).join('');
      const managementHash = await hashToken(managementToken);
      const inserted = await context.supabase
        .from('bookings')
        .insert({
          practitioner,
          location,
          starts_at: startIso,
          ends_at: endIso,
          first_name: src.first_name,
          last_name: src.last_name,
          birth_date: src.birth_date,
          phone: src.phone,
          email: src.email,
          extra_emails: src.extra_emails ?? [],
          address: src.address,
          sector,
          access_notes: src.access_notes,
          care: src.care || 'Soin de pédicure médicale',
          referral: src.referral || 'Doctoranytime',
          referral_other: src.referral_other,
          admin_override: forced,
          status: 'changing',
          operation_id: operation,
          management_token_hash: managementHash,
          change_reason: 'Copie du rendez-vous sur plusieurs dates',
        })
        .select('id')
        .single();
      if (inserted.error || !inserted.data) {
        failed.push({ date: day, reason: 'Créneau occupé ou refusé par les règles du cabinet.' });
        continue;
      }

      const newId = inserted.data.id;
      try {
        const body = {
          id: newId.replaceAll('-', ''),
          colorId: practitioners.find((p) => p.name === practitioner)?.bookingColorId,
          ...(await calendarDossierFields(newId, {
            firstName: src.first_name,
            lastName: src.last_name,
            birthDate: src.birth_date,
            phone: src.phone,
            email: src.email ?? '',
            address: src.address,
            sector: sector ?? '',
          })),
          summary: googleEventTitle({
            firstName: src.first_name,
            lastName: src.last_name,
            birthDate: src.birth_date,
            address: src.address,
            sector: sector ?? '',
            location,
          }),
          start: { dateTime: startIso, timeZone: 'Europe/Brussels' },
          end: { dateTime: endIso, timeZone: 'Europe/Brussels' },
        };
        const event = await insertEvent(key, body);
        const finalized = await context.supabase
          .from('bookings')
          .update({ status: 'confirmed', operation_id: null, calendar_event_id: event.id })
          .eq('id', newId)
          .eq('operation_id', operation);
        if (finalized.error) throw new Error('Confirmation finale interrompue.');

        if (data.sendPatientEmail && src.email) {
          try {
            const summary = `${new Date(startIso).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' })} avec ${practitioner}`;
            const recipients = [src.email, ...(src.extra_emails ?? []).filter((e) => e !== src.email?.toLowerCase())];
            for (const [idx, recipient] of recipients.entries()) {
              await sendTemplateEmail('booking-confirmation', recipient, {
                templateData: {
                  firstName: src.first_name,
                  summary,
                  location: location === 'cabinet' ? 'Cabinet, Eeuwfeestlaan 6, 1860 Meise' : src.address,
                  manageUrl: `https://ocoeurdupied.be/gerer-rendez-vous#cle=${managementToken}`,
                },
                idempotencyKey: `booking-copy-${newId}-${operation}${idx ? `-${idx}` : ''}`,
              });
            }
          } catch {
            // Email failure does not cancel an already created appointment.
          }
        }

        void notifyAgendaChange('création', operation, practitioner, startIso, {
          patient: { lastName: src.last_name, firstName: src.first_name, birthDate: src.birth_date },
          details: 'Motif : Copie du rendez-vous sur plusieurs dates',
          driveFolderUrl,
        }).catch(() => {});

        created.push({ date: day, bookingId: newId });
      } catch {
        failed.push({ date: day, reason: 'Synchronisation Google à vérifier sur cette date.' });
      }
    }

    return { created, failed };
  });

/** Loads colored calendar dots for any month in the multi-date copy picker. */
export const getCopyMonthDots = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), practitioner: z.string().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: team, error } = await context.supabase.rpc('is_team_member', { _user_id: context.userId });
    if (error || !team) throw new Error('Accès équipe refusé.');
    const [{ data: admin }, { data: members }] = await Promise.all([
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.from('team_members').select('user_id,display_name').eq('active', true),
    ]);
    const visible = admin ? members ?? [] : (members ?? []).filter((m) => m.user_id === context.userId);
    const allowedNames = visible.map((m) => m.display_name.toLowerCase());
    const filterName = data.practitioner?.trim().toLowerCase();
    const selected = filterName && allowedNames.includes(filterName) ? [filterName] : allowedNames;

    const from = `${data.month}-01`;
    const [y, m] = data.month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y ?? 2026, m ?? 1, 0)).getUTCDate();
    const until = `${data.month}-${String(lastDay).padStart(2, '0')}`;

    const [bookingsRes, historyRes] = await Promise.all([
      context.supabase
        .from('bookings')
        .select('id,starts_at,ends_at,practitioner,location,first_name,last_name,status')
        .is('purged_at', null)
        .gte('starts_at', new Date(Date.parse(from) - 7200000).toISOString())
        .lt('starts_at', new Date(Date.parse(until) + 86400000).toISOString()),
      context.supabase
        .from('booking_history')
        .select('id,booking_id,old_start,new_start')
        .is('purged_at', null)
        .in('action', ['déplacement', 'modification'])
        .gte('old_start', new Date(Date.parse(from) - 7200000).toISOString())
        .lt('old_start', new Date(Date.parse(until) + 86400000).toISOString()),
    ]);

    const bookings = (bookingsRes.data ?? []).filter(
      (b) => selected.includes(b.practitioner.toLowerCase()) && inBrusselsPeriod(b.starts_at, from, until),
    );
    const history = (historyRes.data ?? [])
      .filter((h) => h.old_start && h.old_start !== h.new_start && inBrusselsPeriod(h.old_start, from, until))
      .map((h) => ({ id: h.id, booking_id: h.booking_id, old_start: h.old_start, first_name: '', last_name: '', practitioner: '' }));

    return { dots: buildCopyCalendarDots(bookings, history, []) };
  });