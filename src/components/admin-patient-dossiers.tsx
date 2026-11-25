import { matchesPatientText } from '@/lib/patient-text-search';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { getAdminPatientDossiers } from '@/lib/admin-patient-dossiers.functions';
import { Button } from './ui/button';
import { TeamPurgePatientDossier } from './team-purge-booking';

export function AdminPatientDossiers({ search = '' }: { search?: string }) {
  const load = useServerFn(getAdminPatientDossiers);
  const [practitioner, setPractitioner] = useState<'Peggy' | 'Lucie' | 'Sophie'>('Peggy');
  const [rows, setRows] = useState<Awaited<ReturnType<typeof getAdminPatientDossiers>> | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true; setRows(null); setError('');
    void load({ data: { practitioner } }).then(result => { if (active) setRows(result); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Chargement impossible.'); });
    return () => { active = false; };
  }, [load, practitioner, reload]);
  const visible = rows?.filter(r => matchesPatientText(`${r.lastName} ${r.firstName} ${r.birthDate} ${new Date(`${r.birthDate}T12:00:00`).toLocaleDateString('fr-BE')}`, search));
  return <section className="grid gap-4" aria-label="Dossiers par praticienne"><h3 className="text-xl font-semibold">Patients & dernier bilan podologique</h3><div className="flex flex-wrap gap-2" aria-label="Choisir la praticienne des dossiers">{(['Peggy', 'Lucie', 'Sophie'] as const).map(name => <Button key={name} variant={practitioner === name ? 'medical' : 'medicalOutline'} aria-pressed={practitioner === name} onClick={() => setPractitioner(name)}>{name}</Button>)}</div>{error ? <p role="alert">{error}</p> : !rows ? <p role="status">Chargement des dossiers de {practitioner}…</p> : <><p className="text-sm text-muted-foreground">{visible?.length} patient(s) · {practitioner}</p><ul className="grid gap-4">{visible?.map(row => <li key={row.bookingId} className="grid min-w-0 gap-2 border-b border-border pb-4"><strong>{row.lastName.toUpperCase()} {row.firstName}</strong><p className="text-sm text-muted-foreground">Né(e) le {new Date(`${row.birthDate}T12:00:00`).toLocaleDateString('fr-BE')}</p>{row.accessible ? <><p className="font-semibold">{row.lastBilan ? `Dernier bilan · ${new Date(`${row.lastBilan.date}T12:00:00`).toLocaleDateString('fr-BE')}` : 'Aucun bilan renseigné'}</p>{row.lastBilan && <p className="whitespace-pre-wrap break-words text-sm">{row.lastBilan.summary}</p>}<div className="flex flex-wrap gap-2"><Button variant="medicalOutline" className="w-fit max-w-full whitespace-normal" asChild><Link to="/anamnese/$bookingId" params={{ bookingId: row.lastBilan?.bookingId ?? row.bookingId }}>Consulter le dossier et le bilan</Link></Button><TeamPurgePatientDossier bookingId={row.bookingId} patientName={`${row.lastName.toUpperCase()} ${row.firstName}`} adminView onDone={() => setReload(n => n + 1)} /></div></> : <p className="text-sm text-muted-foreground">Accès clinique non autorisé pour ce compte.</p>}</li>)}</ul>{!visible?.length && <p>Aucun patient trouvé.</p>}</>}</section>;
}