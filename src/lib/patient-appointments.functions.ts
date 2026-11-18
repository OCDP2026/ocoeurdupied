import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
// Public: never returns data to the browser; the list only goes to the address itself.
export const requestMyAppointments = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { data: rows } = await supabaseAdmin.from('bookings').select('starts_at,practitioner,location,address,email,extra_emails')
        .eq('status', 'confirmed').gt('starts_at', new Date().toISOString()).order('starts_at').limit(200)
        .or(`email.ilike.${data.email},extra_emails.cs.{${data.email}}`);
      const items = (rows ?? []).filter(r => (r.email ?? '').toLowerCase() === data.email || (r.extra_emails ?? []).map((e: string) => e.toLowerCase()).includes(data.email)).slice(0, 20).map(r => ({
        when: new Date(r.starts_at).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        practitioner: r.practitioner,
        address: r.location === 'cabinet' ? 'Cabinet, Eeuwfeestlaan 6, 1860 Meise' : `À domicile, ${r.address ?? ''}`,
      }));
      if (items.length) {
        const { sendTemplateEmail } = await import('./email-templates/send-email');
        // One email per address per hour at most.
        await sendTemplateEmail('patient-appointments', data.email, { templateData: { items }, idempotencyKey: `my-appointments-${data.email}-${Math.floor(Date.now() / 3600000)}` });
      }
    } catch (e) { console.error('My appointments request failed', e instanceof Error ? e.name : 'error'); }
    return { ok: true as const };
  });
