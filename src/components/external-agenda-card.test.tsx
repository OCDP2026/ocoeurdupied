// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';

const mocks = vi.hoisted(() => ({
  fiches: [] as unknown[],
  backfill: vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => false),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: async () => ({ data: mocks.fiches }) }) } }));
vi.mock('@/lib/team-patients', () => ({ backfillMissingFicheContact: (...args: unknown[]) => mocks.backfill(...args) }));
vi.mock('@tanstack/react-start', async (importOriginal) => ({ ...(await importOriginal<typeof import('@tanstack/react-start')>()), useServerFn: () => vi.fn() }));
vi.mock('./team-patient-create', () => ({ TeamPatientCreate: ({ prefill }: { prefill:{ record:{ nom:string } } }) => <div>Création préremplie : {prefill.record.nom}</div> }));

import { ExternalAgendaCard } from './external-agenda-card';

afterEach(() => {
  cleanup();
  mocks.fiches = [];
  mocks.backfill.mockReset();
  mocks.backfill.mockResolvedValue(false);
});

it('ouvre une création préremplie sans fermer le rendez-vous lorsque aucune fiche n’existe', async () => {
  const event: ExternalCalendarEvent = { id:'external-new', title:'NOUVEAU Patient / Phone:+32470000000 / Email:patient@example.be', start:'2026-12-22T08:00:00Z', end:'2026-12-22T09:00:00Z', allDay:false, practitioner:'Lucie', description:'', location:'', originLabel:'D' };
  const closed = vi.fn();
  render(<ExternalAgendaCard event={event} bookings={[]} adminView onOpenPatient={vi.fn()} onOpenSavedPatient={vi.fn()} onSaved={vi.fn()} onClose={closed} />);
  fireEvent.click(await screen.findByRole('button', { name:'Patient' }));
  expect(await screen.findByText('Création préremplie : NOUVEAU')).not.toBeNull();
  expect(closed).not.toHaveBeenCalled();
});

it('complète le GSM manquant de la fiche Doctoranytime depuis l’événement agenda avant ouverture', async () => {
  mocks.fiches = [{
    id: 'fiche-plumerel',
    last_name: 'Plumerel',
    first_name: 'Brigitte',
    practitioner: 'Lucie',
    record: { tel: '', email: 'brigitte.plumerel@gmail.com', ficheACompleter: true, referral: 'Doctoranytime', source: { kind: 'doctoranytime', rdv: '2026-12-05T16:30' } },
  }];
  mocks.backfill.mockResolvedValueOnce(true);
  const event: ExternalCalendarEvent = {
    id: 'ext-plumerel',
    title: 'Brigitte Plumerel / Phone:+32495757693 / Email: brigitte.plumerel@gmail.com',
    start: '2026-12-05T15:30:00Z',
    end: '2026-12-05T16:15:00Z',
    allDay: false,
    practitioner: 'Lucie',
    description: 'Brigitte Plumerel / Phone:+32495757693 / Email: brigitte.plumerel@gmail.com',
    location: '',
    originLabel: 'D',
  };
  const onOpenSavedPatient = vi.fn();
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(<ExternalAgendaCard event={event} bookings={[]} adminView onOpenPatient={vi.fn()} onOpenSavedPatient={onOpenSavedPatient} onSaved={onSaved} onClose={onClose} />);
  await screen.findByText('Fiche à compléter');
  fireEvent.click(screen.getByRole('button', { name: 'Fiche à compléter' }));
  await vi.waitFor(() => expect(onOpenSavedPatient).toHaveBeenCalledWith('fiche-plumerel'));
  expect(mocks.backfill).toHaveBeenCalledWith('fiche-plumerel', expect.objectContaining({ tel: '' }), { phone: '+32495757693', email: 'brigitte.plumerel@gmail.com' });
  expect(onSaved).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});
