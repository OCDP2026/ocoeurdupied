import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { practitionerOptions } from '@/lib/practitioner-options';
import { Label } from '@/components/ui/label';
export function ClinicalSharing({ bookingId }: { bookingId: string }) {
  const [members, setMembers] = useState<{user_id: string | null; display_name: string}[]>([]);
  const [shares, setShares] = useState<{id: string; recipient_id: string; starts_at: string; ends_at: string | null; revoked_at: string | null}[]>([]);
  const [recipient, setRecipient] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentDate, setConsentDate] = useState('');
  const [method, setMethod] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [message, setMessage] = useState('');
  const [allowed, setAllowed] = useState(false);
  const refresh = async () => { const { data } = await supabase.from('clinical_shares').select('id,recipient_id,starts_at,ends_at,revoked_at').eq('booking_id', bookingId); setShares(data ?? []); };
  useEffect(() => { void (async () => {
    const { data: canShare } = await supabase.rpc('can_manage_clinical_share', { _booking_id: bookingId }); setAllowed(!!canShare);
    const { data } = await supabase.from('team_members').select('user_id,display_name').eq('active', true).not('user_id','is',null); setMembers(data ?? []); await refresh();
  })(); }, [bookingId]);
  return <section className="grid gap-4 border-t border-border pt-6"><h2 className="text-xl font-semibold">Partage du dossier</h2><ul className="grid gap-2">{shares.map(s => <li key={s.id} className="flex flex-wrap items-center gap-3"><span>{members.find(m => m.user_id === s.recipient_id)?.display_name ?? 'Praticienne'} · {s.revoked_at ? 'Accès fermé' : s.ends_at ? `Jusqu’au ${new Date(s.ends_at).toLocaleString('fr-BE')}` : 'Partage permanent'}</span>{allowed && !s.revoked_at && <Button variant="medicalOutline" onClick={async () => { const { error } = await supabase.from('clinical_shares').update({ revoked_at: new Date().toISOString() }).eq('id',s.id); setMessage(error ? 'Accès non fermé.' : 'Accès fermé.'); await refresh(); }}>Fermer l’accès</Button>}</li>)}</ul>{allowed && <form className="grid gap-3" onSubmit={async e => {
    e.preventDefault(); setMessage('');
    const { error } = await supabase.from('clinical_shares').insert({ booking_id: bookingId, recipient_id: recipient, consent_obtained: consent, consent_at: new Date(consentDate).toISOString(), consent_method: method, starts_at: start ? new Date(start).toISOString() : new Date().toISOString(), ends_at: end ? new Date(end).toISOString() : null });
    setMessage(error ? 'Partage refusé. Vérifiez les dates et l’autorisation.' : 'Partage enregistré et attribué à votre nom.'); if (!error) { setConsent(false); await refresh(); }
  }}><Label htmlFor="share-recipient">Praticienne</Label><select id="share-recipient" required value={recipient} onChange={e => setRecipient(e.target.value)} className="border border-input rounded-md bg-background p-3"><option value="">Choisir</option>{practitionerOptions(members).map(({name,member}) => <option key={name} value={member?.user_id ?? ''} disabled={!member?.user_id}>{name}{!member?.user_id ? ' · compte à activer' : ''}</option>)}</select><label className="flex items-center gap-3"><input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />Accord du patient obtenu</label><Label htmlFor="consent-date">Date et heure de l’accord</Label><Input id="consent-date" required type="datetime-local" value={consentDate} onChange={e => setConsentDate(e.target.value)} /><Label htmlFor="consent-method">Moyen de recueil de l’accord</Label><Input id="consent-method" required maxLength={200} placeholder="Oral en consultation, téléphone, écrit…" value={method} onChange={e => setMethod(e.target.value)} /><Label htmlFor="share-start">Début de l’accès (vide : maintenant)</Label><Input id="share-start" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} /><Label htmlFor="share-end">Fin de l’accès (vide : permanent)</Label><Input id="share-end" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} /><Button type="submit" variant="medical" disabled={!consent}>Partager le dossier</Button></form>}{message && <p role="status">{message}</p>}</section>;
}