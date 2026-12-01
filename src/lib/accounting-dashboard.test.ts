import { describe, expect, it } from "vitest";
import { defaultAccount } from "./accounting";
import {
  canMarkCarePerformed,
  chronologicalBookings,
  combinePeriodImportEntries,
  buildAccountingHighlights,
  inferCalendarPractitioner,
  monthBounds,
  periodImportEntries,
  summarizeByPractitioner,
  sumAccountingPeriod,
} from "./accounting-dashboard";

const current = { ...defaultAccount("cabinet"), performed: true };
const previous = { ...current, amount_cents: 4000 };
const bookings = [
  { id: "current", starts_at: "2026-11-30T09:00:00+01:00", status: "confirmed" },
  { id: "previous", starts_at: "2025-11-30T09:00:00+01:00", status: "confirmed" },
];
const accounts = { current, previous };

describe("Ma compta", () => {
  it("compares 30 November 2026 with the same day in 2025", () => {
    const day = buildAccountingHighlights(bookings, accounts, "2026-11-30")[0];
    expect(day?.amountCents).toBe(5000);
    expect(day?.previousCents).toBe(4000);
    expect(day?.differenceCents).toBe(1000);
    expect(day?.variationPercent).toBe(25);
  });

  it("counts only care explicitly marked as performed", () => {
    expect(sumAccountingPeriod(bookings, { current: { ...current, performed: false }, previous }, "2026-11-01", "2026-11-30")).toBe(0);
  });

  it("never includes a cancelled appointment in the totals", () => {
    expect(sumAccountingPeriod([{ id: "current", starts_at: "2026-11-30T09:00:00+01:00", status: "cancelled" }], accounts, "2026-11-01", "2026-11-30")).toBe(0);
  });

  it("uses the complete selected month, including its last day", () => {
    expect(monthBounds("2026-11")).toEqual({ from: "2026-11-01", until: "2026-11-30" });
    expect(monthBounds("2028-02")).toEqual({ from: "2028-02-01", until: "2028-02-29" });
  });
});

describe('corrections Ma compta', () => {
  it('classe du premier au dernier rendez-vous du mois sans muter la source', () => {
    const rows = [{ starts_at: '2026-11-30T16:00:00+01:00' }, { starts_at: '2026-11-01T09:00:00+01:00' }, { starts_at: '2026-11-30T11:00:00+01:00' }];
    expect(chronologicalBookings(rows).map(r => r.starts_at)).toEqual(['2026-11-01T09:00:00+01:00','2026-11-30T11:00:00+01:00','2026-11-30T16:00:00+01:00']);
    expect(rows[0]?.starts_at).toBe('2026-11-30T16:00:00+01:00');
  });
  it('autorise la case dès le jour du rendez-vous en heure belge et bloque les jours suivants', () => {
    expect(canMarkCarePerformed('2026-12-01T10:15:00+01:00', Date.parse('2026-12-01T09:06:00Z'))).toBe(true);
    expect(canMarkCarePerformed('2026-12-01T10:15:00+01:00', Date.parse('2026-12-01T10:15:00Z'))).toBe(true);
    expect(canMarkCarePerformed('2026-12-02T09:00:00+01:00', Date.parse('2026-12-01T22:59:59Z'))).toBe(false);
  });

  it('inclut les rendez-vous futurs du mois dans la liste bleu ciel tout en réservant la validation au jour du RDV', () => {
    const now = Date.parse('2026-12-01T11:30:00Z');
    const entries = periodImportEntries([
      { id: 'future', starts_at: '2026-12-22T09:00:00+01:00', status: 'confirmed' },
      { id: 'cancelled', starts_at: '2026-12-02T09:00:00+01:00', status: 'cancelled' },
      { id: 'today', starts_at: '2026-12-01T10:15:00+01:00', status: 'confirmed' },
    ], now);
    expect(entries.map(e => ({ id: e.booking.id, selectable: e.selectable }))).toEqual([
      { id: 'today', selectable: true },
      { id: 'future', selectable: false },
    ]);
  });
});

it('un soin futur oublié ne compte pas tant qu’il n’est pas réalisé', () => {
 expect(sumAccountingPeriod([{id:'future',starts_at:'2096-12-30T02:00:00Z',status:'confirmed'}],{future:{...current,performed:false}},'2096-12-01','2096-12-31')).toBe(0);
});

describe('comptes de novembre 2026 et import Google Agenda', () => {
  it('fusionne les rendez-vous enregistrés et Google Agenda de novembre 2026 sans doublon ni filtre date du jour', () => {
    const dec1 = Date.parse('2026-12-01T14:45:00Z');
    const novBookings = [
      { id: 'b-peggy-1', starts_at: '2026-11-01T08:00:00Z', status: 'confirmed', practitioner: 'Peggy', calendar_event_id: null },
      { id: 'b-lucie-1', starts_at: '2026-11-12T10:00:00Z', status: 'confirmed', practitioner: 'Lucie', calendar_event_id: 'ev-lucie-linked' },
    ];
    const googleEvents = [
      {
        calendarEventId: 'ev-lucie-linked',
        practitioner: 'Lucie' as const,
        starts_at: '2026-11-12T10:00:00Z',
        ends_at: '2026-11-12T11:00:00Z',
        last_name: 'DE LESTRE',
        first_name: 'Brigitte',
        birth_date: null,
        location: 'domicile' as const,
        address: 'Meise',
        phone: '',
        email: '',
        title: 'DE LESTRE Brigitte',
        amount_cents: 6000,
      },
      {
        calendarEventId: 'ev-sophie-nov',
        practitioner: 'Sophie' as const,
        starts_at: '2026-11-05T09:00:00Z',
        ends_at: '2026-11-05T10:00:00Z',
        last_name: 'DUPONT',
        first_name: 'Claire',
        birth_date: null,
        location: 'cabinet' as const,
        address: 'Eeuwfeestlaan 6, 1860 Meise',
        phone: '',
        email: '',
        title: 'DUPONT Claire',
        amount_cents: 5000,
      },
    ];
    const merged = combinePeriodImportEntries(novBookings, googleEvents, dec1);
    expect(merged.map(m => ({ key: m.key, practitioner: m.practitioner, selectable: m.selectable }))).toEqual([
      { key: 'b:b-peggy-1', practitioner: 'Peggy', selectable: true },
      { key: 'g:ev-sophie-nov', practitioner: 'Sophie', selectable: true },
      { key: 'b:b-lucie-1', practitioner: 'Lucie', selectable: true },
    ]);
  });

  it('identifie la praticienne par son nom ou sa couleur Google Agenda', () => {
    expect(inferCalendarPractitioner({ practitioner: 'peggy' })).toBe('Peggy');
    expect(inferCalendarPractitioner({ colorId: '5' })).toBe('Peggy');
    expect(inferCalendarPractitioner({ colorId: '3' })).toBe('Lucie');
    expect(inferCalendarPractitioner({ colorId: '7' })).toBe('Sophie');
    expect(inferCalendarPractitioner({ colorId: '8' })).toBeNull();
  });

  it('calcule le récapitulatif par praticienne avec commission 20 %', () => {
    const rows = [
      { id: '1', practitioner: 'Peggy', location: 'domicile', status: 'confirmed' },
      { id: '2', practitioner: 'Lucie', location: 'cabinet', status: 'confirmed' },
      { id: '3', practitioner: 'Lucie', location: 'domicile', status: 'confirmed' },
    ];
    const recap = summarizeByPractitioner(rows, {
      '1': { ...defaultAccount('domicile'), performed: true },
      '2': { ...defaultAccount('cabinet'), performed: true },
      '3': { ...defaultAccount('domicile'), performed: false },
    }, defaultAccount);
    expect(recap).toEqual([
      { practitioner: 'Peggy', performedCount: 1, totalCount: 1, totalCents: 6000, chargeCents: 1200, netCents: 4800 },
      { practitioner: 'Lucie', performedCount: 1, totalCount: 2, totalCents: 5000, chargeCents: 1000, netCents: 4000 },
    ]);
  });
});
