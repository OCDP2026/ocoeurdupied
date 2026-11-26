import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { getExternalAssignmentHistory } from '@/lib/calendar-assignment.functions';
import { getTeamPeriod } from '@/lib/team-workspace.functions';
import { appointmentHistoryRows, type AppointmentHistoryRow } from '@/lib/appointment-history';
import { Button } from './ui/button';
import { matchesPatientText } from '@/lib/patient-text-search';
import { Input } from './ui/input';
import { Label } from './ui/label';
const format = new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'medium', timeStyle: 'short' });
export function TeamAppointmentHistory({ selectedName, search = '' }: { selectedName?: string | undefined; search?: string }) {
  const load = useServerFn(getTeamPeriod);
  const loadAssignments=useServerFn(getExternalAssignmentHistory);
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [rows, setRows] = useState<AppointmentHistoryRow[]>([]);
  const [practitioner, setPractitioner] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const assignments=useQuery({queryKey:['external-assignment-period',from,until],queryFn:()=>loadAssignments({data:{from,until}}),enabled:!!from&&!!until});
  useEffect(() => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
    setFrom(`${today.slice(0, 4)}-01-01`); setUntil(`${today.slice(0, 7)}-${new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate()}`);
  }, []);
  useEffect(() => {
    if (!from || !until) return;
    let active = true; setLoading(true); setError('');
    void load({ data: { from, until, practitioners: selectedName ? [selectedName] : [] } }).then(data => {
      if (active) setRows(appointmentHistoryRows(data.bookings, data.history));
    }).catch(() => { if (active) { setRows([]); setError('L’historique ne peut pas être chargé. Vérifiez les dates et votre accès.'); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load, from, until, selectedName]);
  const shown = rows.filter(row => (!status || row.status === status) && (!practitioner || row.practitioner === practitioner) && matchesPatientText(row.patient, search));
  return <section className="grid gap-4" aria-labelledby="appointment-history-title">
    <h2 id="appointment-history-title" className="text-2xl font-semibold">Historique des rendez-vous</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div><Label htmlFor="history-from">Du</Label><Input id="history-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
      <div><Label htmlFor="history-until">Au (inclus)</Label><Input id="history-until" type="date" min={from} value={until} onChange={e => setUntil(e.target.value)} /></div>
      {!selectedName && <Label className="grid gap-1">Praticienne<select className="input" value={practitioner} onChange={e => setPractitioner(e.target.value)}><option value="">Toute l’équipe</option>{['Sophie', 'Peggy', 'Lucie'].map(name => <option key={name}>{name}</option>)}</select></Label>}
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Statut des rendez-vous">{['', 'Confirmé', 'Annulé', 'Suspendu'].map(s => <Button key={s} variant={status === s ? 'medical' : 'medicalOutline'} aria-pressed={status === s} onClick={() => setStatus(s)}>{s || 'Tous les statuts'}</Button>)}</div>
    {error && <p role="alert">{error}</p>}
    {assignments.error&&<p role="alert">L’historique des réattributions Google ne peut pas être chargé.</p>}
    {!!assignments.data?.length&&<section className="grid gap-3" aria-label="Historique des attributions Google"><h3 className="font-semibold">Réattributions des rendez-vous Google</h3>{assignments.data.filter(h=>(!selectedName||[h.source,h.target].includes(selectedName.toLowerCase()))&&(!practitioner||[h.source,h.target].includes(practitioner.toLowerCase()))&&matchesPatientText(h.title,search)).map(h=><div key={h.id} className="grid gap-1 border-b border-border py-3"><strong>{h.title}</strong><span>{format.format(new Date(h.start))}</span><span>Attribution d’origine : {h.source} → {h.target}</span><span className="text-sm">Modifié le {format.format(new Date(h.at))} par {h.actor} · {h.reason}</span></div>)}</section>}
    {loading ? <p role="status">Chargement de l’historique…</p> : <><p className="text-sm text-muted-foreground">{shown.length} rendez-vous</p><ul className="grid gap-3">{shown.map(row => <li key={row.key} className="grid gap-3 border-b border-border py-4 sm:grid-cols-[1fr_auto] sm:items-center"><div className="grid gap-1"><strong>{row.patient}</strong><span>{format.format(new Date(row.startsAt))}</span><span>{row.practitioner} · <strong>{row.status}</strong></span></div><Button variant="medicalOutline" asChild><Link to="/anamnese/$bookingId" params={{ bookingId: row.bookingId }}>Anamnèse</Link></Button></li>)}</ul>{!shown.length && !error && <p>Aucun rendez-vous pour ces critères.</p>}</>}
  </section>;
}