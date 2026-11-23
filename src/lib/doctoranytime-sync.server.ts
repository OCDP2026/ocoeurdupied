import { newPatient } from '@/lib/anamnesis/model';
import { parseDoctoranytimeEmail } from '@/lib/doctoranytime-email';

const GATEWAY = 'https://connector-gateway.lovable.dev/google_mail/gmail/v1';

function headers() {
  const lov = process.env['LOVABLE_API_KEY'];
  const key = process.env['GOOGLE_MAIL_API_KEY'];
  if (!lov || !key) throw new Error('Connexion Gmail indisponible');
  return { Authorization: `Bearer ${lov}`, 'X-Connection-Api-Key': key };
}
async function gmail(path: string) {
  const r = await fetch(`${GATEWAY}${path}`, { headers: headers() });
  if (!r.ok) throw new Error(`Gmail [${r.status}]: ${await r.text()}`);
  return r.json() as Promise<any>;
}
const decode = (d: string) => new TextDecoder().decode(Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
function htmlOf(p: any): string {
  if (p?.body?.data && /html/.test(p.mimeType)) return decode(p.body.data);
  for (const q of p?.parts ?? []) { const h = htmlOf(q); if (h) return h; }
  return '';
}

/** Creates a « Fiche à compléter » for each new Doctoranytime confirmation e-mail. Idempotent per e-mail. */
export async function syncDoctoranytimeEmails(days = 45) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: owner } = await supabaseAdmin.from('team_members').select('user_id').eq('email', 'admin.ocdp@gmail.com').maybeSingle();
  const createdBy = owner?.user_id;
  if (!createdBy) throw new Error('Compte Admin introuvable');
  const list = await gmail(`/users/me/messages?maxResults=100&q=${encodeURIComponent(`from:doctoranytime.be "Données patient" newer_than:${days}d`)}`);
  const result = { checked: 0, created: 0, existing: 0, skipped: 0 };
  for (const { id } of list.messages ?? []) {
    result.checked++;
    const { data: seen } = await supabaseAdmin.from('team_patients').select('id').eq('record->source->>messageId', id).limit(1);
    if (seen?.length) { result.existing++; continue; }
    const b = parseDoctoranytimeEmail(htmlOf((await gmail(`/users/me/messages/${id}?format=full`)).payload));
    if (!b) { result.skipped++; continue; }
    const { data: match } = await supabaseAdmin.rpc('find_existing_patient', { _last: b.lastName, _first: b.firstName, _birth: b.birthDate });
    if (Array.isArray(match) && match.length) { result.existing++; continue; }
    const p = { ...newPatient(), nom: b.lastName, prenom: b.firstName, naissance: b.birthDate, tel: b.phone, email: b.email,
      adresse: b.address?.street ?? '', cp: b.address?.cp ?? '', commune: b.address?.commune ?? '',
      adresseInfo: b.message ? `Message Doctoranytime : ${b.message}` : '', referral: 'Doctoranytime',
      ficheACompleter: true, source: { kind: 'doctoranytime', messageId: id, rdv: b.startsLocal, motif: b.motif } };
    const { error } = await supabaseAdmin.from('team_patients').insert({ record: JSON.parse(JSON.stringify(p)), last_name: b.lastName, first_name: b.firstName, practitioner: b.practitioner, created_by: createdBy });
    if (error) { console.error('Doctoranytime fiche', id, error.message); result.skipped++; } else result.created++;
  }
  return result;
}
