import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getPatientActionHistory } from '@/lib/patient-action-history.functions';

export function PatientActionHistory({ bookingId, patientId, revision = 0 }: { bookingId?: string | undefined; patientId?: string | undefined; revision?: number }) {
  const load = useServerFn(getPatientActionHistory);
  const query = useQuery({ queryKey: ['patient-actions', bookingId, patientId, revision], queryFn: () => load({ data: { ...(bookingId ? { bookingId } : {}), ...(patientId ? { patientId } : {}) } }) });
  return <section className="patient-action-history" aria-label="Historique des manipulations">
    <h3 className="text-sm font-semibold">Historique des manipulations</h3>
    {query.isPending && <p role="status">Chargement de l’historique…</p>}
    {query.error && <p role="alert">L’historique n’a pas pu être chargé.</p>}
    {query.data?.length === 0 && <p>Aucune manipulation enregistrée.</p>}
    <ol>{query.data?.map(r => <li key={r.id}><span className="history-actor" data-person={r.actor.toLowerCase()}>{/patient/i.test(r.actor) ? 'Mail' : /admin/i.test(r.actor) ? 'A' : r.actor.slice(0, 1).toUpperCase()}</span><div className="min-w-0"><p><strong>{r.actor}</strong> · {r.action}</p><time dateTime={r.at}>{new Date(r.at).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' })}</time>{r.detail && <p className="text-muted-foreground">{r.detail}</p>}</div></li>)}</ol>
  </section>;
}