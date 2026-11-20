import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
// Public first step sends only a verification proof, never reads bookings.
export const requestMyAppointments = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { newPrivateProof, privateProofHash } = await import('./private-capabilities.server');
      const token = newPrivateProof();
      const saved = await supabaseAdmin.from('patient_email_verifications').insert({ token_hash: await privateProofHash(token), email: data.email, expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
      if (saved.error) throw new Error('Verification unavailable');
      const { sendTemplateEmail } = await import('./email-templates/send-email');
      await sendTemplateEmail('patient-appointments-verification', data.email, { templateData: { token }, idempotencyKey: `verify-appointments-${data.email}-${Math.floor(Date.now() / 900000)}` });
    } catch (e) { console.error('Appointment verification failed', e instanceof Error ? e.name : 'error'); }
    return { ok: true as const };
  });

export const confirmMyAppointments = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { privateProofHash } = await import('./private-capabilities.server');
    // Atomic consumption authenticates mailbox ownership before any private lookup.
    const proof = await supabaseAdmin.from('patient_email_verifications')
      .update({ consumed_at: new Date().toISOString() })
      .eq('token_hash', await privateProofHash(data.token)).is('consumed_at', null)
      .gt('expires_at', new Date().toISOString()).select('email').maybeSingle();
    if (proof.error || !proof.data) throw new Error('Code invalide, expiré ou déjà utilisé. Demandez un nouveau code.');
    const email = proof.data.email;
    try {
      const { data: rows } = await supabaseAdmin.from('bookings').select('starts_at,practitioner,location,address,email,extra_emails')
        .eq('status', 'confirmed').gt('starts_at', new Date().toISOString()).order('starts_at').limit(200)
        .or(`email.eq.${JSON.stringify(email)},extra_emails.cs.{${JSON.stringify(email)}}`);
      const items = (rows ?? []).filter(r => (r.email ?? '').toLowerCase() === email || (r.extra_emails ?? []).map((e: string) => e.toLowerCase()).includes(email)).slice(0, 20).map(r => ({
        when: new Date(r.starts_at).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        practitioner: r.practitioner,
        address: r.location === 'cabinet' ? 'Cabinet, Eeuwfeestlaan 6, 1860 Meise' : `À domicile, ${r.address ?? ''}`,
      }));
      if (items.length) {
        const { sendTemplateEmail } = await import('./email-templates/send-email');
        // One email per address per hour at most.
        await sendTemplateEmail('patient-appointments', email, { templateData: { items }, idempotencyKey: `my-appointments-${email}-${Math.floor(Date.now() / 3600000)}` });
      }
    } catch (e) { console.error('My appointments request failed', e instanceof Error ? e.name : 'error'); }
    return { ok: true as const };
  });
