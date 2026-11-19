import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import type { Patient } from '@/lib/anamnesis/model';

type Account = { amount_cents: number; parking_cents: number; payment_method: string | null; performed: boolean };
type Payment = { id: string; starts_at: string; practitioner: string; booking_accounts: Account | Account[] | null };
export function PatientPaymentHistory({ patient, refreshKey }: { patient: Patient; refreshKey: number }) {
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void supabase.from('bookings').select('id,starts_at,practitioner,booking_accounts(amount_cents,parking_cents,payment_method,performed)').eq('last_name', patient.nom).eq('first_name', patient.prenom).eq('birth_date', patient.naissance).order('starts_at', { ascending: false }).then(({ data, error }) => {
      if (!active) return;
      if (error) setError('Historique des encaissements inaccessible.');
      else { setRows(data as unknown as Payment[]); setError(''); }
    });
    return () => { active = false; };
  }, [patient.nom, patient.prenom, patient.naissance, refreshKey]);
  const paid = (rows ?? []).flatMap(row => {
    const accounts = Array.isArray(row.booking_accounts) ? row.booking_accounts : row.booking_accounts ? [row.booking_accounts] : [];
    return accounts.filter(a => a.performed).map(account => ({ ...row, account }));
  });
  const methods: Record<string, string> = { cash: 'Espèces', payconiq: 'Payconiq', transfer: 'Virement', invoice: 'Facture' };
  return <section className="patient-payment-history grid gap-3 border-t border-border py-5"><h3 className="text-xl font-semibold">Historique de tous les encaissements</h3>{error ? <p role="alert">{error}</p> : rows === null ? <p role="status">Chargement…</p> : paid.length === 0 ? <p>Aucun encaissement enregistré.</p> : <ul className="grid gap-3">{paid.map(r => <li key={r.id} className="border-b border-border pb-3"><Link to="/anamnese/$bookingId" params={{ bookingId: r.id }} className="font-semibold text-primary underline">{new Date(r.starts_at).toLocaleDateString('fr-BE', { timeZone: 'Europe/Brussels' })}</Link><dl className="patient-payment-facts"><div><dt>Praticienne</dt><dd>{r.practitioner}</dd></div><div><dt>Moyen de paiement</dt><dd>{methods[r.account.payment_method ?? ''] ?? 'Non précisé'}</dd></div><div><dt>Prestation</dt><dd>{(r.account.amount_cents / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' })}</dd></div><div><dt>Stationnement</dt><dd>{(r.account.parking_cents / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' })}</dd></div><div><dt>Total</dt><dd><strong>{((r.account.amount_cents + r.account.parking_cents) / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' })}</strong></dd></div></dl></li>)}</ul>}</section>;
}