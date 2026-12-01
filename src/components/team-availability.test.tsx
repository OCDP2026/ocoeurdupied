// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => {
  const member = { id: 'm1', user_id: 'u1', display_name: 'Peggy', is_public: true };
  const win = { id: 'w1', member_id: 'm1', weekday: null, exception_date: '2026-11-26', starts: '13:00:00', ends: '18:00:00', kind: 'indisponible', active: true, sectors: [] as string[] };
  const rows: Record<string, unknown[]> = { team_members: [member], availability_windows: [win], bookings: [] };
  function builder(table: string) {
    let single = false;
    const b: unknown = new Proxy({}, {
      get(_t, prop) {
        if (typeof prop === 'symbol') return undefined;
        if (prop === 'then') return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
          Promise.resolve({ data: single ? { id: 'w1' } : (rows[table] ?? []).map(r => ({ ...(r as object) })), error: null }).then(ok, ko);
        if (prop === 'single' || prop === 'maybeSingle') return () => { single = true; return b; };
        return () => b;
      },
    });
    return b;
  }
  return { builder, syncSavedAvailability: vi.fn(async () => ({ synced: true })) };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => mocks.builder(table) } }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/team-calendar.functions', () => ({ syncSavedAvailability: mocks.syncSavedAvailability }));
vi.mock('./availability-month', () => ({ AvailabilityMonth: () => null }));

import { TeamAvailability } from './team-availability';

function Harness({ onOpened }: { onOpened?: () => void }) {
  const [id, setId] = useState('w1');
  const [shown, setShown] = useState(true);
  return <>
    <button onClick={() => setShown(s => !s)}>basculer l’onglet</button>
    {shown && <TeamAvailability admin={false} userId="u1" selectedMember="m1" initialWindowId={id}
      onInitialWindowOpened={() => { onOpened?.(); setId(''); }} />}
  </>;
}

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => { mocks.syncSavedAvailability.mockClear(); });
afterEach(() => { cleanup(); });
const settle = () => new Promise(resolve => setTimeout(resolve, 60));

it('ouvre la plage demandée une seule fois', async () => {
  const opened = vi.fn();
  render(<Harness onOpened={opened} />);
  await screen.findByRole('heading', { name: 'Modifier la plage · Peggy' });
  await settle();
  expect(opened).toHaveBeenCalledTimes(1);
});

it('garde le message de confirmation et ne rouvre pas l’éditeur après l’enregistrement', async () => {
  render(<Harness />);
  await screen.findByRole('heading', { name: 'Modifier la plage · Peggy' });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
  await screen.findByText('Heures modifiées et agenda actualisé.');
  await settle();
  expect(mocks.syncSavedAvailability).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Heures modifiées et agenda actualisé.')).not.toBeNull();
  expect(screen.queryByText('Modifier la plage')).toBeNull();
});

it('ne rouvre pas la plage au retour sur l’onglet « Mes disponibilités »', async () => {
  render(<Harness />);
  await screen.findByRole('heading', { name: 'Modifier la plage · Peggy' });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
  await screen.findByText('Heures modifiées et agenda actualisé.');
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'basculer l’onglet' }));
  fireEvent.click(screen.getByRole('button', { name: 'basculer l’onglet' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Ajouter une plage · Peggy' })).not.toBeNull());
  await settle();
  expect(screen.queryByText('Modifier la plage')).toBeNull();
});
