import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { migratePatient, newPatient, type Patient } from '@/lib/anamnesis/model';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel } from './ui/alert-dialog';
import { Button } from './ui/button';

export type ExistingPatient = { kind: 'patient' | 'booking'; id: string | null };
export function PatientExistsAlert({ matches, onClose, onResume }: { matches: ExistingPatient[]; onClose: () => void; onResume: (id: string, patient: Patient) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const accessible = matches.filter(m => m.id);
  async function resume(id: string) {
    setBusy(true); setError('');
    try {
      const { data, error } = await supabase.from('team_patients').select('record').eq('id', id).single();
      if (error || !data) throw new Error('Cette fiche n’est pas accessible avec votre compte.');
      onResume(id, migratePatient({ ...newPatient(), ...(data.record as unknown as Patient) })); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Ouverture impossible.'); }
    finally { setBusy(false); }
  }
  return <AlertDialog open={matches.length > 0} onOpenChange={open => { if (!open) onClose(); }}><AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg"><AlertDialogTitle>Patient existe déjà</AlertDialogTitle><AlertDialogDescription>Une fiche correspond à ce nom, ce prénom et cette date de naissance. Aucun doublon ne sera créé.</AlertDialogDescription>
    <div className="grid gap-2">{accessible.map((m, i) => m.id ? m.kind === 'patient' ? <Button key={`${m.kind}-${m.id}`} variant="medical" disabled={busy} onClick={() => void resume(m.id ?? '')}>Reprendre le dossier existant{accessible.length > 1 ? ` · ${i + 1}` : ''}</Button> : <Button key={m.id} variant="medical" asChild><Link to="/anamnese/$bookingId" params={{ bookingId: m.id }}>Ouvrir le dossier du rendez-vous{accessible.length > 1 ? ` · ${i + 1}` : ''}</Link></Button> : null)}</div>
    {!accessible.length && <p className="text-sm">Demandez à l’administratrice l’accès au dossier existant.</p>}{error && <p role="alert" className="text-destructive">{error}</p>}
    <AlertDialogCancel asChild><Button variant="medicalOutline">Revenir à l’identité</Button></AlertDialogCancel>
  </AlertDialogContent></AlertDialog>;
}