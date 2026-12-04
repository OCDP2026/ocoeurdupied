import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bell, Check } from 'lucide-react';
import { getTeamPeriod } from '@/lib/team-workspace.functions';
import { getTeamCalendarEvents } from '@/lib/team-calendar.functions';
import { dueReminders, type AppointmentReminder } from '@/lib/appointment-reminders';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

const brusselsToday = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(ms);

export function TeamAppointmentReminders({ practitioner, onOpen, showSettings = true }: { practitioner: string; onOpen: (start: string) => void; showSettings?: boolean }) {
  const load = useServerFn(getTeamPeriod);
  const loadExternal = useServerFn(getTeamCalendarEvents);
  const [enabled, setEnabled] = useState(true);
  const [minutes, setMinutes] = useState(30);
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const today = brusselsToday(now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const remindersQuery = useQuery({
    queryKey: ['team-reminders-today', today],
    queryFn: async () => {
      const [data, external] = await Promise.all([
        load({ data: { from: today, until: today, practitioners: [] } }),
        loadExternal({ data: { from: today, until: today } }),
      ]);
      const moved = new Set(external.events.flatMap(e => e.bookingId ? [e.bookingId] : []));
      const appointments: AppointmentReminder[] = data.bookings
        .filter(b => b.status === 'confirmed' && !moved.has(b.id))
        .map(b => ({ id: b.id, start: b.starts_at, patient: `${b.last_name.toUpperCase()} ${b.first_name}`, location: b.location === 'domicile' ? `À domicile · ${b.address}` : 'Cabinet · Meise', practitioner: b.practitioner }));
      const projected: AppointmentReminder[] = external.events
        .filter(e => !e.unavailability && !e.allDay)
        .map(e => ({ id: e.id, start: e.start, patient: e.title, location: e.location || 'Lieu non précisé dans l’agenda', practitioner: e.practitioner || 'Praticienne non précisée' }));
      return { rows: [...appointments, ...projected], error: external.error };
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const rows = useMemo(() => {
    const list = remindersQuery.data?.rows ?? [];
    if (!practitioner) return list;
    const lower = practitioner.toLowerCase();
    return list.filter(r => r.practitioner.toLowerCase() === lower);
  }, [remindersQuery.data, practitioner]);
  const error = remindersQuery.error ? 'Les rappels ne peuvent pas être actualisés. Consultez votre agenda.' : (remindersQuery.data?.error ?? '');
  const due = enabled ? dueReminders(rows, now, minutes).filter(r => !dismissed.includes(`${r.id}|${r.start}`)) : [];
  if (!showSettings && !due.length) return null;
  return <section className="grid gap-3 border-b border-border pb-4" aria-label="Rappels des rendez-vous">{showSettings && <div className="flex flex-wrap items-center gap-3"><Bell /><label className="flex items-center gap-2 font-semibold">Rappels dans l’application<Switch aria-label="Activer les rappels dans l’application" checked={enabled} onCheckedChange={setEnabled}/></label><label className="flex items-center gap-2">Avant le rendez-vous<select className="input" aria-label="Délai du rappel" value={minutes} onChange={e => setMinutes(Number(e.target.value))}><option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>1 heure</option></select></label></div>}{showSettings && error && <p role="alert">{error}</p>}{due.map(row => <div key={`${row.id}|${row.start}`} role="alert" className="grid gap-2 rounded-md border border-primary bg-secondary p-4"><strong><Bell className="mr-2 inline size-5"/>Rendez-vous à {new Date(row.start).toLocaleTimeString('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' })}</strong><p className="font-semibold">{row.patient}</p><p>{row.location} · {row.practitioner}</p><div className="flex flex-wrap gap-2"><Button variant="medical" onClick={() => onOpen(row.start)}>Voir dans l’agenda</Button><Button variant="medicalOutline" onClick={() => setDismissed(old => [...old, `${row.id}|${row.start}`])}><Check />J’ai vu ce rappel</Button></div></div>)}</section>;
}