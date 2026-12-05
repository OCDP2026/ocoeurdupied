// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ExternalCalendarEvent } from '@/lib/patient-calendar';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: async () => ({ data: [] }) }) } }));
vi.mock('@tanstack/react-start', async (importOriginal) => ({ ...(await importOriginal<typeof import('@tanstack/react-start')>()), useServerFn: () => vi.fn() }));
vi.mock('./team-patient-create', () => ({ TeamPatientCreate: ({ prefill }: { prefill:{ record:{ nom:string } } }) => <div>Création préremplie : {prefill.record.nom}</div> }));

import { ExternalAgendaCard } from './external-agenda-card';

afterEach(cleanup);

it('ouvre une création préremplie sans fermer le rendez-vous lorsque aucune fiche n’existe', async () => {
  const event: ExternalCalendarEvent = { id:'external-new', title:'NOUVEAU Patient / Phone:+32470000000 / Email:patient@example.be', start:'2026-12-22T08:00:00Z', end:'2026-12-22T09:00:00Z', allDay:false, practitioner:'Lucie', description:'', location:'', originLabel:'D' };
  const closed = vi.fn();
  render(<ExternalAgendaCard event={event} bookings={[]} adminView onOpenPatient={vi.fn()} onOpenSavedPatient={vi.fn()} onSaved={vi.fn()} onClose={closed} />);
  fireEvent.click(await screen.findByRole('button', { name:'Patient' }));
  expect(await screen.findByText('Création préremplie : NOUVEAU')).not.toBeNull();
  expect(closed).not.toHaveBeenCalled();
});
