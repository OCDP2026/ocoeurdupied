import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, ChevronDown, ChevronUp, Download, Link2, Save, Upload, MoreVertical, CalendarClock, MapPin, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAccountingBookings, getAccountingCalendarAppointments, importCalendarCareAccount, saveBookingAccount } from "@/lib/team-accounts.functions";
import { linkGoogleDuplicateToBooking } from "@/lib/team-booking-link.functions";
import { cabinetShareCents, chargeCents, csvCell, defaultAccount, netPractitionerCents, type AccountValues } from "@/lib/accounting";
import { downloadTeamBlob, exportTeamPdf, exportTeamExcel } from "@/lib/team-exports";
import { chronologicalBookings, canMarkCarePerformed, brusselsDateKey, buildAccountingHighlights, combinePeriodImportEntries, monthBounds, paymentMethodLabel, summarizeByPractitioner, UNKNOWN_BIRTH_DATE, type AccountingCalendarAppointment } from "@/lib/accounting-dashboard";
import { PatientCheckout } from "./patient-checkout";
import { TeamForgottenCare } from "./team-forgotten-care";
import { TeamAppointmentEditor } from './team-appointment-editor';
import { PatientActionHistory } from './patient-action-history';
import { BookingTransferPanel } from './booking-transfer-panel';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { classifyAccountingRows, isAccountingExcludedMarker, isRetainedCare, sameAccountingPatient, validationOptions, type AccountingValidation } from '@/lib/accounting-review';
import { monthlyStatements } from '@/lib/accounting-statements';
import { AccountingMonthlyStatements } from './accounting-monthly-statements';
import { AccountingMobileList } from './accounting-mobile-list';

type AccountingData = Awaited<ReturnType<typeof getAccountingBookings>>;
type Booking = AccountingData["bookings"][number];
type StoredAccount = AccountingData["accounts"][number];
type PaymentMethod = "cash" | "payconiq" | "transfer" | "invoice";
type AccountDraft = AccountValues & { payment_method: PaymentMethod | ""; validation_status: AccountingValidation; review_override: boolean };
type Audit = { id: string; action: string; actor_name: string; created_at: string; old_start: string | null; new_start: string | null; change_reason: string | null };
const date = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", dateStyle: "short", timeStyle: "short" });
const euroFmt = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
const birthFmt = new Intl.DateTimeFormat("fr-BE");
const euros = (cents: number) => euroFmt.format(cents / 100);
const birth = (value: string) => birthFmt.format(new Date(`${value}T12:00:00`));
function useIsDesktopAccounting() {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 760px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}
const accountDraft = (location: string, row?: StoredAccount, startsAt?: string, validation: AccountingValidation = "OK"): AccountDraft => ({
  ...defaultAccount(location, startsAt),
  ...(row ? {
    amount_cents: row.amount_cents,
    charge_mode: row.charge_mode === "fixed" ? "fixed" : "percentage",
    commission_percent: Number(row.commission_percent),
    rent_cents: row.rent_cents,
    performed: row.performed,
    collected_by_sophie: Boolean(row.collected_by_sophie),
  } : {}),
  payment_method: row?.payment_method === "cash" || row?.payment_method === "payconiq" || row?.payment_method === "transfer" || row?.payment_method === "invoice" ? row.payment_method : "",
  care_location: row?.care_location === "cabinet" || row?.care_location === "domicile" ? row.care_location : location === "domicile" ? "domicile" : "cabinet",
  validation_status: validationOptions.includes(row?.validation_status as AccountingValidation) ? row?.validation_status as AccountingValidation : validation,
  review_override: Boolean(row?.validation_status),
});

export function BookingHistory({ bookingId }: { bookingId: string }) {
  const [rows, setRows] = useState<Audit[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    supabase.from("booking_history").select("id,action,actor_name,created_at,old_start,new_start,change_reason")
      .eq("booking_id", bookingId).order("created_at", { ascending: false }).then(({ data, error }) => {
        if (!active) return;
        if (error) setError("L’historique n’a pas pu être chargé.");
        else setRows(data ?? []);
      });
    return () => { active = false; };
  }, [bookingId]);
  return <div className="grid gap-3 py-3" aria-label="Historique du rendez-vous">
    <h3 className="font-semibold">Historique du rendez-vous</h3>
    {error && <p role="alert">{error}</p>}
    {!error && rows.length === 0 && <p>Aucune action enregistrée depuis la mise en place de l’historique.</p>}
    <ol className="grid gap-3">{rows.map(row => <li key={row.id} className="border-l-2 border-border pl-3">
      <p>{row.action} · <strong>{row.actor_name}</strong></p>{row.change_reason && <p>Raison : {row.change_reason}</p>}
      <p className="text-sm text-muted-foreground">{date.format(new Date(row.created_at))}</p>
      {row.old_start && row.new_start && row.old_start !== row.new_start && <p className="text-sm">{date.format(new Date(row.old_start))} → {date.format(new Date(row.new_start))}</p>}
    </li>)}</ol>
  </div>;
}

export function TeamBookings({ selectedName, onAppointmentsChanged }: { selectedName?: string | undefined; onAppointmentsChanged?: () => void } = {}) {
  const load = useServerFn(getAccountingBookings);
  const loadCalendar = useServerFn(getAccountingCalendarAppointments);
  const saveImport = useServerFn(saveBookingAccount);
  const importGoogle = useServerFn(importCalendarCareAccount);
  const linkGoogleDup = useServerFn(linkGoogleDuplicateToBooking);
  const queryClient = useQueryClient();
  const [today] = useState(() => brusselsDateKey(new Date()));
  const initialMonth = today.slice(0, 7);
  const initialRange = monthBounds(initialMonth);
  const [month, setMonth] = useState(initialMonth);
  const [from, setFrom] = useState(initialRange.from);
  const [until, setUntil] = useState(initialRange.until);
  const [practitionerFilter, setPractitionerFilter] = useState("");
  const [accountOverrides, setAccountOverrides] = useState<Record<string, AccountDraft>>({});
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [forgottenOpen, setForgottenOpen] = useState(false);
  const [highlightedBookingId, setHighlightedBookingId] = useState("");
  const [importSelection, setImportSelection] = useState<string[]>([]);
  const [importMessage, setImportMessage] = useState("");
  const [importRows, setImportRows] = useState<{ booking_id: string; amount_cents: number; commission_percent: number; rent_cents: number; charge_mode: "fixed" | "percentage"; performed: boolean; collected_by_sophie?: boolean; payment_method?: PaymentMethod; validation_status?: AccountingValidation; care_location?: "cabinet" | "domicile" }[]>([]);
  const [editDialog, setEditDialog] = useState<{ booking: Booking; mode: "datetime" | "address" | "cancel" } | null>(null);
  const [editRevision, setEditRevision] = useState(0);
  const [mergeDialog, setMergeDialog] = useState<{
    booking: Booking;
    google: AccountingCalendarAppointment;
    careLocation: "cabinet" | "domicile";
    amountCents: number;
    markPerformed: boolean;
  } | null>(null);
  const isDesktop = useIsDesktopAccounting();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const activePractitioner = selectedName || practitionerFilter;
  const currentYear = Number(today.slice(0, 4));
  const overviewFrom = from < `${currentYear - 1}-01-01` ? from : `${currentYear - 1}-01-01`;
  const overviewUntil = until > `${currentYear}-12-31` ? until : `${currentYear}-12-31`;

  const bookingsQuery = useQuery({
    queryKey: ["accounting-bookings", overviewFrom, overviewUntil, selectedName ?? "all"],
    queryFn: () => load({ data: { from: overviewFrom, until: overviewUntil, practitioners: selectedName ? [selectedName] : [] } }),
    placeholderData: keepPreviousData,
    staleTime: 45_000,
  });
  const calendarQuery = useQuery({
    queryKey: ["accounting-calendar", from, until, selectedName ?? "all"],
    queryFn: () => loadCalendar({ data: { from, until, practitioners: selectedName ? [selectedName] : [] } }).catch(() => ({
      events: [] as AccountingCalendarAppointment[],
      error: "Les rendez-vous Google Agenda ne peuvent pas être lus pour le moment.",
    })),
    placeholderData: keepPreviousData,
    staleTime: 90_000,
    retry: false,
  });
  useEffect(() => {
    setAccountOverrides({});
  }, [bookingsQuery.dataUpdatedAt, selectedName]);

  const refresh = useCallback(async () => {
    setError("");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["accounting-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["accounting-calendar"] }),
    ]);
  }, [queryClient]);

  const loading = bookingsQuery.isLoading && !bookingsQuery.data;
  const loadError = error || (bookingsQuery.error instanceof Error ? bookingsQuery.error.message : bookingsQuery.error ? "Chargement impossible." : "");
  const calendarWarning = calendarQuery.data?.error ?? "";

  const allCalendarEvents = useMemo(
    () => (calendarQuery.data?.events ?? []).filter(e => !isAccountingExcludedMarker(e.title || `${e.last_name} ${e.first_name}`, e.comments ?? "")),
    [calendarQuery.data],
  );
  const calendarEvents = useMemo(() => {
    if (!activePractitioner) return allCalendarEvents;
    const lower = activePractitioner.toLowerCase();
    return allCalendarEvents.filter(e => e.practitioner.toLowerCase() === lower);
  }, [allCalendarEvents, activePractitioner]);

  const { allTeamBookings, baseAccounts } = useMemo(() => {
    const result = bookingsQuery.data;
    if (!result) return { allTeamBookings: [] as Booking[], baseAccounts: {} as Record<string, AccountDraft> };
    const filtered = result.bookings.filter(b =>
      !isAccountingExcludedMarker(`${b.last_name} ${b.first_name}`, `${b.access_notes ?? ""}`),
    );
    const accountById = new Map(result.accounts.map(a => [a.booking_id, a]));
    const periodFiltered = allCalendarEvents.length
      ? filtered.filter(b => {
        const day = brusselsDateKey(b.starts_at);
        return day >= from && day <= until;
      })
      : [];
    const reviews = allCalendarEvents.length
      ? classifyAccountingRows([...periodFiltered.map(b => ({ ...b, comments: `${b.access_notes ?? ""}` })), ...allCalendarEvents.map(e => ({ ...e, id: `google:${e.calendarEventId}` }))])
      : null;
    const classified = reviews
      ? filtered.map(b => ({ ...b, review_validation: reviews[b.id]?.validation ?? b.review_validation, review_reason: reviews[b.id]?.reason || b.review_reason }))
      : filtered;
    const values: Record<string, AccountDraft> = {};
    for (const booking of classified) {
      values[booking.id] = accountDraft(booking.location, accountById.get(booking.id), booking.starts_at, booking.review_validation);
    }
    return { allTeamBookings: classified, baseAccounts: values };
  }, [bookingsQuery.data, allCalendarEvents, from, until]);

  const allBookings = useMemo(() => {
    if (!activePractitioner) return allTeamBookings;
    const lower = activePractitioner.toLowerCase();
    return allTeamBookings.filter(b => b.practitioner.toLowerCase() === lower);
  }, [allTeamBookings, activePractitioner]);

  const accounts = useMemo(
    () => (Object.keys(accountOverrides).length ? { ...baseAccounts, ...accountOverrides } : baseAccounts),
    [baseAccounts, accountOverrides],
  );

  const handleSavedAccount = useCallback((id: string, draft: AccountDraft) => {
    setAccountOverrides(previous => ({ ...previous, [id]: draft }));
  }, []);
  const handleRefresh = useCallback(() => {
    void refresh();
    onAppointmentsChanged?.();
  }, [refresh, onAppointmentsChanged]);
  const handleOpenEdit = useCallback((booking: Booking, mode: "datetime" | "address" | "cancel") => {
    setEditDialog({ booking, mode });
  }, []);

  const shown = useMemo(() => chronologicalBookings(allBookings.filter(b => {
    const day = brusselsDateKey(b.starts_at);
    return day >= from && day <= until;
  })), [allBookings, from, until]);
  const listRows = useMemo(() => shown.filter(b => b.status !== "cancelled"), [shown]);
  const completed = useMemo(() => listRows.filter(b => { const a = accounts[b.id]; return a && isRetainedCare(a); }), [listRows, accounts]);
  const total = useMemo(() => completed.reduce((sum, b) => sum + (accounts[b.id]?.amount_cents ?? 0), 0), [completed, accounts]);
  const charges = useMemo(() => completed.reduce((sum, b) => sum + chargeCents(accounts[b.id] ?? defaultAccount(b.location, b.starts_at)), 0), [completed, accounts]);
  const pureCommission = useMemo(() => completed.reduce((sum, b) => sum + cabinetShareCents(accounts[b.id] ?? defaultAccount(b.location, b.starts_at)), 0), [completed, accounts]);
  const collectedByOcdpTotal = useMemo(() => completed.reduce((sum, b) => { const a = accounts[b.id]; return sum + (a?.collected_by_sophie ? a.amount_cents : 0); }, 0), [completed, accounts]);
  const netTotal = useMemo(() => completed.reduce((sum, b) => sum + netPractitionerCents(accounts[b.id] ?? defaultAccount(b.location, b.starts_at)), 0), [completed, accounts]);
  const highlights = useMemo(() => buildAccountingHighlights(allBookings, accounts, today), [allBookings, accounts, today]);
  const importEntries = useMemo(
    () => combinePeriodImportEntries(shown, calendarEvents, now).map(entry => entry.source === "booking" ? { ...entry, selectable: entry.selectable && accounts[entry.booking.id]?.validation_status === "OK" } : entry),
    [shown, calendarEvents, now, accounts],
  );
  const selectableImportEntries = useMemo(() => importEntries.filter(entry => entry.selectable), [importEntries]);
  const unimportedGoogleCount = useMemo(() => importEntries.filter(entry => entry.source === "google").length, [importEntries]);
  const practitionerRecap = useMemo(() => summarizeByPractitioner(listRows, accounts, defaultAccount), [listRows, accounts]);
  const statements = useMemo(() => monthlyStatements(shown, accounts), [shown, accounts]);
  const headers = ["Référence", "Date", "Patient", "Praticienne", "Lieu", "Situation", "Soin réalisé", "Montant EUR", "Commission ou loyer", "Pourcentage", "Charge EUR", "Solde EUR", "Encaissement", "Adresse"];

  function exportRows() {
    return listRows.map(b => {
      const a = accounts[b.id] ?? accountDraft(b.location, undefined, b.starts_at);
      const retained = isRetainedCare(a);
      const modeLabel = a.collected_by_sophie ? "Encaissé chez OCDP (-80 %)" : a.charge_mode === "fixed" ? "Loyer fixe" : "Commission";
      const rateCell = a.collected_by_sophie ? -80 : a.charge_mode === "fixed" ? "" : a.commission_percent;
      return [b.id, date.format(new Date(b.starts_at)), `${b.last_name} ${b.first_name}`, b.practitioner, a.care_location ?? b.location, a.validation_status, retained ? "Oui" : "Non", (a.amount_cents / 100).toFixed(2), modeLabel, rateCell, (retained ? chargeCents(a) / 100 : 0).toFixed(2), (retained ? netPractitionerCents(a) / 100 : 0).toFixed(2), paymentMethodLabel(a.payment_method), b.address];
    });
  }
  function pdfRows() {
    const base = exportRows().map(r => r.filter((_, i) => i !== 0 && i !== 13));
    if (!selectedName && !practitionerFilter && practitionerRecap.length > 1) {
      for (const row of practitionerRecap) {
        base.push([
          `Récap ${row.practitioner}`,
          `${row.performedCount} soin(s) réalisé(s)`,
          row.practitioner,
          "",
          "",
          "Oui",
          (row.totalCents / 100).toFixed(2),
          "Part ÔCDP",
          "",
          (row.chargeCents / 100).toFixed(2),
          (row.netCents / 100).toFixed(2),
          "",
        ]);
      }
    }
    base.push([
      "TOTAL RÉALISÉS",
      `${completed.length} soin(s)`,
      activePractitioner || "Toute l’équipe",
      "",
      "",
      "Oui",
      (total / 100).toFixed(2),
      "Part ÔCDP",
      "",
      (charges / 100).toFixed(2),
      (netTotal / 100).toFixed(2),
      "",
    ]);
    return base;
  }
  function download() {
    downloadTeamBlob(new Blob(["\uFEFF" + [headers, ...exportRows()].map(line => line.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `ma-compta-${from}-${until}.csv`);
  }
  function chooseMonth(value: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return;
    const range = monthBounds(value);
    setMonth(value);
    startTransition(() => { setFrom(range.from); setUntil(range.until); });
  }
  function openImportPanel() {
    setImportOpen(true);
    setForgottenOpen(false);
    setImportSelection(
      selectableImportEntries
        .filter(entry => entry.source === "booking" && Boolean(accounts[entry.booking.id]?.performed))
        .map(entry => entry.key),
    );
    setImportMessage("");
  }
  async function importAgendaCare() {
    setExporting(true); setError(""); setImportMessage("");
    let done = 0;
    try {
      for (const entry of selectableImportEntries) {
        const shouldBePerformed = importSelection.includes(entry.key);
        if (entry.source === "booking") {
          const booking = entry.booking;
          const draft = accounts[booking.id] ?? accountDraft(booking.location);
          if (draft.performed === shouldBePerformed) continue;
          await saveImport({ data: {
            booking_id: booking.id,
            amount_cents: draft.amount_cents,
            charge_mode: draft.charge_mode,
            commission_percent: draft.commission_percent,
            rent_cents: draft.rent_cents,
            performed: shouldBePerformed,
            validation_status: draft.review_override ? draft.validation_status : null,
            care_location: draft.care_location,
            ...(draft.payment_method ? { payment_method: draft.payment_method } : {}),
          } });
          done++;
        } else if (shouldBePerformed) {
          const ev = entry.calendar;
          await importGoogle({ data: {
            calendar_event_id: ev.calendarEventId,
            practitioner: ev.practitioner,
            location: ev.location,
            starts_at: ev.starts_at,
            ends_at: ev.ends_at,
            first_name: ev.first_name,
            last_name: ev.last_name,
            birth_date: ev.birth_date,
            address: ev.address,
            phone: ev.phone,
            email: ev.email,
            amount_cents: ev.amount_cents,
            performed: true,
            title: ev.title,
            comments: ev.comments ?? "",
          } });
          done++;
        }
      }
      setImportMessage(done ? `${done} soin${done > 1 ? "s" : ""} mis à jour dans Ma compta.` : "Sélection confirmée.");
      setImportSelection([]); setImportOpen(false); await refresh(); onAppointmentsChanged?.();
    } catch {
      setError(`${done} soin(s) importé(s). Vérifiez la liste avant de reprendre.`);
    } finally { setExporting(false); }
  }
  function findGoogleMatchForBooking(booking: Booking): AccountingCalendarAppointment | undefined {
    const day = brusselsDateKey(booking.starts_at);
    return calendarEvents.find(ev =>
      ev.duplicateOfBookingId === booking.id
      || (brusselsDateKey(ev.starts_at) === day && sameAccountingPatient(booking, { ...ev, id: `google:${ev.calendarEventId}` })),
    );
  }
  function findBookingMatchForGoogle(ev: AccountingCalendarAppointment): Booking | undefined {
    if (ev.duplicateOfBookingId) {
      const exact = listRows.find(b => b.id === ev.duplicateOfBookingId);
      if (exact) return exact;
    }
    const day = brusselsDateKey(ev.starts_at);
    return listRows.find(b => brusselsDateKey(b.starts_at) === day && sameAccountingPatient(b, { ...ev, id: `google:${ev.calendarEventId}` }));
  }
  function openGoogleMerge(booking: Booking, google: AccountingCalendarAppointment) {
    const acc = accounts[booking.id] ?? accountDraft(booking.location, undefined, booking.starts_at);
    const loc: "cabinet" | "domicile" = acc.care_location === "cabinet" || acc.care_location === "domicile" ? acc.care_location : booking.location === "domicile" ? "domicile" : "cabinet";
    setMergeDialog({
      booking,
      google,
      careLocation: loc,
      amountCents: defaultAccount(loc, booking.starts_at).amount_cents,
      markPerformed: canMarkCarePerformed(booking.starts_at, now),
    });
  }
  async function confirmGoogleMerge() {
    if (!mergeDialog) return;
    setExporting(true); setError(""); setImportMessage("");
    try {
      const res = await linkGoogleDup({
        data: {
          targetBookingId: mergeDialog.booking.id,
          calendarEventId: mergeDialog.google.calendarEventId,
          title: mergeDialog.google.title,
          comments: mergeDialog.google.comments ?? "",
          address: mergeDialog.google.address,
          phone: mergeDialog.google.phone,
          email: mergeDialog.google.email,
          birthDate: mergeDialog.google.birth_date,
          careLocation: mergeDialog.careLocation,
          amountCents: mergeDialog.amountCents,
          markPerformed: mergeDialog.markPerformed,
        },
      });
      const extra = res.transferredFields.length ? ` (${res.transferredFields.join(", ")})` : "";
      setImportMessage(`Doublon fusionné en 1 seul soin (${mergeDialog.careLocation === "domicile" ? "Domicile" : "Cabinet"} · ${euros(mergeDialog.amountCents)})${extra}.`);
      setMergeDialog(null);
      await refresh();
      onAppointmentsChanged?.();
      focusBookingCard(res.bookingId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La fusion du doublon a échoué.");
    } finally {
      setExporting(false);
    }
  }
  async function manageGoogleCalendarEntry(ev: AccountingCalendarAppointment) {
    const matchedBooking = findBookingMatchForGoogle(ev);
    if (matchedBooking) {
      openGoogleMerge(matchedBooking, ev);
      return;
    }
    setExporting(true); setError("");
    try {
      const imported = await importGoogle({ data: {
        calendar_event_id: ev.calendarEventId,
        practitioner: ev.practitioner,
        location: ev.location,
        starts_at: ev.starts_at,
        ends_at: ev.ends_at,
        first_name: ev.first_name,
        last_name: ev.last_name,
        birth_date: ev.birth_date,
        address: ev.address,
        phone: ev.phone,
        email: ev.email,
        amount_cents: ev.amount_cents,
        performed: false,
        title: ev.title,
        comments: ev.comments ?? "",
        validation_status: ev.validation_status === "OK" ? null : ev.validation_status ?? "À vérifier",
      } });
      await refresh();
      onAppointmentsChanged?.();
      focusBookingCard(imported.bookingId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ce rendez-vous Google Agenda n’a pas pu être importé.");
    } finally { setExporting(false); }
  }
  function focusBookingCard(bookingId: string) {
    setImportOpen(false);
    setHighlightedBookingId(bookingId);
    window.requestAnimationFrame(() => {
      document.getElementById(`accounting-card-${bookingId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return <section className="billing-workspace accounting-workspace grid gap-5" aria-labelledby="team-bookings-title">
    <div className="accounting-title-row"><div><h2 id="team-bookings-title">Ma compta</h2><p>Vos soins, vos montants et votre part, simplement.</p></div></div>
    {!selectedName && <div className="accounting-practitioner-filter" aria-label="Filtrer Ma compta par praticienne">
      <Button type="button" variant={!practitionerFilter ? "medical" : "medicalOutline"} aria-pressed={!practitionerFilter} onClick={() => startTransition(() => setPractitionerFilter(""))}>Toute l’équipe</Button>
      {(["Sophie", "Peggy", "Lucie"] as const).map(name => <Button type="button" key={name} data-person={name.toLowerCase()} variant="medicalOutline" aria-pressed={practitionerFilter === name} onClick={() => startTransition(() => setPractitionerFilter(name))}>{name}</Button>)}
    </div>}

    <details className="accounting-file-import"><summary>Importer un tableau CSV ou Excel (optionnel)</summary><Label>Choisir le tableau exporté<Input type="file" accept=".csv,.xlsx" onChange={async event => {
        const file = event.target.files?.[0]; if (!file) return; setError(""); setImportRows([]);
        try {
          let matrix: unknown[][] = [];
          if (file.name.toLowerCase().endsWith(".xlsx")) { const { default: ExcelJS } = await import("exceljs"); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer()); const sheet = wb.worksheets[0]; if (!sheet) throw new Error(); sheet.eachRow(row => { matrix.push(Array.from({ length: 14 }, (_, i) => row.getCell(i + 1).value)); }); }
          else { const { default: Papa } = await import("papaparse"); const parsed = Papa.parse<string[]>(await file.text(), { delimiter: ";", skipEmptyLines: true }); if (parsed.errors.length) throw new Error(); matrix = parsed.data; }
          if (String(matrix[0]?.[0]).replace(/^\uFEFF/, "") !== "Référence") throw new Error();
          const values = matrix.slice(1).map(r => {
            const id = String(r[0]); if (!listRows.some(b => b.id === id)) throw new Error();
            const numeric = (v: unknown) => { const n = Number(String(v).replace(",", ".")); if (!Number.isFinite(n) || n < 0) throw new Error(); return n; };
            const modeCell = String(r[8] ?? "");
            const collectedBySophie = /encaiss[eé]\s+chez\s+(?:sophie|o?cdp|ôcdp)/i.test(modeCell) || String(r[9] ?? "").trim() === "-80";
            const mode = modeCell === "Loyer fixe" ? "fixed" as const : "percentage" as const;
            const amount = Math.round(numeric(r[7]) * 100); const rate = mode === "fixed" ? 0 : collectedBySophie ? 20 : numeric(r[9]);
            if (rate > 100 || amount > 10000000) throw new Error();
            const methodLabel = String(r[12] ?? "");
            const method: PaymentMethod | undefined = methodLabel === "Espèces" ? "cash" : methodLabel.startsWith("Bancontact") ? "payconiq" : methodLabel === "Virement" ? "transfer" : methodLabel === "Facture" ? "invoice" : undefined;
            const validation = validationOptions.find(v => v === String(r[5]));
            const care_location = String(r[4]).toLowerCase() === "domicile" ? "domicile" as const : "cabinet" as const;
            return { booking_id: id, amount_cents: amount, commission_percent: rate, rent_cents: mode === "fixed" ? Math.round(numeric(r[10]) * 100) : 0, charge_mode: mode, performed: r[6] === "Oui", collected_by_sophie: collectedBySophie, care_location, ...(validation ? { validation_status: validation } : {}), ...(method ? { payment_method: method } : {}) };
          });
          if (new Set(values.map(v => v.booking_id)).size !== values.length) throw new Error(); setImportRows(values);
        } catch { setError("Import refusé : utilisez un tableau exporté depuis cette période, avec des références et montants valides."); }
        event.target.value = "";
      }} /></Label>
      {!!importRows.length && <div className="grid gap-3 py-3"><p>{importRows.length} prestations à importer. Les réservations et les agendas ne seront pas modifiés.</p><Button variant="medical" disabled={exporting} onClick={async () => { setExporting(true); let done = 0; try { for (const row of importRows) { await saveImport({ data: row }); done++; } setImportRows([]); await refresh(); } catch { setError(`${done} prestations enregistrées. Import interrompu : vérifiez votre accès avant de reprendre.`); setImportRows(previous => previous.slice(done)); } finally { setExporting(false); } }}>Confirmer l’import des montants</Button><Button variant="medicalOutline" onClick={() => setImportRows([])}>Annuler l’import</Button></div>}</details>

    <div className="accounting-summary-strip" aria-label="Totaux et comparaison avec l’année précédente">
      {highlights.map(item => <article key={item.id} className="accounting-highlight">
        <h3>{item.label}</h3><strong>{euros(item.amountCents)}</strong>
        {item.id !== "week" && <p>N-1 : {euros(item.previousCents)}<span className={item.differenceCents >= 0 ? "is-up" : "is-down"}>{item.differenceCents >= 0 ? "+" : ""}{euros(item.differenceCents)}{item.variationPercent !== null ? ` · ${item.variationPercent > 0 ? "+" : ""}${item.variationPercent} %` : ""}</span></p>}
      </article>)}
      <article className="accounting-period-total"><span>Total des soins réalisés sur la période choisie</span><strong>{euros(total)}</strong><small>Part ÔCDP : {euros(charges)}{collectedByOcdpTotal > 0 ? ` (comm. ${euros(pureCommission)}, OCDP encaissé ${euros(collectedByOcdpTotal)})` : ""} · Net praticienne : {euros(netTotal)}</small></article>
    </div>

    <section className="accounting-period" aria-label="Choisir la période, importer et exporter">


      <div className="accounting-controls-stack">
        <div className="accounting-period-dates">
          <label className="accounting-control-field"><span>Mois à afficher</span><Input type="month" value={month} onChange={event => chooseMonth(event.target.value)} /></label>
          <label className="accounting-control-field" htmlFor="account-from"><span>Du</span><Input id="account-from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
          <label className="accounting-control-field" htmlFor="account-until"><span>Au (inclus)</span><Input id="account-until" type="date" min={from} value={until} onChange={event => setUntil(event.target.value)} /></label>
        </div>
        <div className="accounting-period-actions">
          <Button type="button" variant="medical" className="accounting-control-btn" disabled={loading || !!loadError} onClick={() => {
            if (importOpen) { setImportOpen(false); setImportMessage(""); }
            else openImportPanel();
          }}><Upload />{unimportedGoogleCount > 0 ? `Importer mes RDV (+${unimportedGoogleCount} Google)` : "Importer mes RDV"}</Button>
          <Button type="button" variant="medical" className="accounting-control-btn" onClick={() => { setForgottenOpen(v => !v); if (!forgottenOpen) setImportOpen(false); }}>+ Ajouter un RDV oublié</Button>
        </div>
      </div>

      {importOpen && <section className="accounting-import-panel" aria-label="Importer les soins depuis l’agenda">
        <div className="accounting-import-head">
          <div>
            <h3>Rendez-vous et soins de la période</h3>
            <p>Cochez les soins déjà réalisés (rendez-vous du site, Google Agenda et RDV oubliés).</p>
          </div>
          {!!selectableImportEntries.length && <div className="accounting-import-quick">
            <Button type="button" size="sm" variant="medicalOutline" onClick={() => setImportSelection(selectableImportEntries.map(e => e.key))}>Tout cocher</Button>
            <Button type="button" size="sm" variant="medicalOutline" onClick={() => setImportSelection([])}>Tout décocher</Button>
          </div>}
        </div>
        {calendarWarning && <p role="status" className="text-sm text-muted-foreground">{calendarWarning}</p>}
        {!importEntries.length ? <p>Aucun rendez-vous sur cette période.</p> : <div className="accounting-import-list">{importEntries.map(entry => {
          const isBooking = entry.source === "booking";
          const already = isBooking && Boolean(accounts[entry.booking.id]?.performed);
          const labelName = isBooking
            ? `${entry.booking.last_name.toUpperCase()} ${entry.booking.first_name}`
            : entry.calendar.title;
          const effectiveLocation = isBooking ? (accounts[entry.booking.id]?.care_location ?? entry.booking.location) : entry.calendar.location;
          const locationLabel = effectiveLocation === "domicile" ? "Domicile" : "Cabinet";
          const amountCents = isBooking
            ? (accounts[entry.booking.id] ?? accountDraft(entry.booking.location)).amount_cents
            : entry.calendar.amount_cents;
          const personKey = entry.practitioner.toLowerCase();
          const googlePair = isBooking ? findGoogleMatchForBooking(entry.booking) : undefined;
          const bookingPair = !isBooking ? findBookingMatchForGoogle(entry.calendar) : undefined;
          const hasMergePair = Boolean(googlePair || bookingPair);
          return <div key={entry.key} className={`accounting-import-row${entry.selectable ? "" : " is-future"}`} data-person={!selectedName ? personKey : undefined}>
            <label>
              <input type="checkbox" disabled={!entry.selectable} checked={entry.selectable && importSelection.includes(entry.key)} onChange={event => setImportSelection(current => event.target.checked ? [...new Set([...current, entry.key])] : current.filter(id => id !== entry.key))} />
              <span>
                <strong className="accounting-import-title">
                  <span>{date.format(new Date(entry.starts_at))} · {labelName}</span>
                  {!selectedName && <em className="accounting-import-prac" data-person={personKey}>{entry.practitioner}</em>}
                </strong>
                <small>{locationLabel} · {euros(amountCents)}{!isBooking ? " · Google Agenda" : ""} · {isBooking ? accounts[entry.booking.id]?.validation_status : entry.calendar.validation_status ?? "OK"}{entry.selectable ? (already ? " · Déjà compté ✓" : "") : canMarkCarePerformed(entry.starts_at, now) ? " · Hors totaux — à contrôler" : " · Prévu (validable le jour du RDV)"}</small>
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {hasMergePair && (
                <Button type="button" size="sm" variant="medical" disabled={exporting} onClick={() => {
                  if (isBooking && googlePair) openGoogleMerge(entry.booking, googlePair);
                  else if (!isBooking && bookingPair) openGoogleMerge(bookingPair, entry.calendar);
                }}><Link2 className="size-3.5" />Fusionner</Button>
              )}
              <Button type="button" size="sm" variant="medicalOutline" disabled={exporting} onClick={() => { if (isBooking) focusBookingCard(entry.booking.id); else void manageGoogleCalendarEntry(entry.calendar); }}>Gérer</Button>
            </div>
          </div>;
        })}</div>}
        <div className="accounting-import-actions"><Button type="button" variant="medical" disabled={exporting || !selectableImportEntries.length} onClick={() => void importAgendaCare()}>{exporting ? "Enregistrement…" : `Confirmer ${importSelection.length} soin${importSelection.length > 1 ? "s" : ""}`}</Button><Button type="button" variant="medicalOutline" onClick={() => setImportOpen(false)}>Fermer</Button></div>
      </section>}
      {importMessage && <p role="status" className="accounting-success">{importMessage}</p>}
      {!importOpen && unimportedGoogleCount > 0 && <div className="accounting-google-banner" role="status">
        <span>{unimportedGoogleCount} rendez-vous Google Agenda sur cette période sont prêts à être importés et validés.</span>
        <Button type="button" size="sm" variant="medical" onClick={openImportPanel}>Afficher et importer</Button>
      </div>}
      {!importOpen && calendarWarning && <p role="status" className="text-sm text-muted-foreground">{calendarWarning}</p>}

      <TeamForgottenCare hideTrigger open={forgottenOpen} onOpenChange={setForgottenOpen} selectedName={activePractitioner || undefined} adminView={!selectedName} onSaved={starts => { chooseMonth(brusselsDateKey(starts).slice(0, 7)); void refresh(); onAppointmentsChanged?.(); }} />

      <div className="accounting-exports-bar">
        <div className="accounting-export-row" aria-label="Exporter la comptabilité">
          <Button size="sm" variant="medicalOutline" onClick={download} disabled={loading || !!loadError || !listRows.length}><Download />CSV</Button>
          <Button size="sm" variant="medicalOutline" disabled={exporting || loading || !!loadError || !listRows.length} onClick={async () => { setExporting(true); try { await exportTeamExcel(headers, exportRows(), `ma-compta-${from}-${until}.xlsx`); } catch { setError("Le téléchargement Excel a échoué."); } finally { setExporting(false); } }}><Download />Excel</Button>
          <Button size="sm" variant="medicalOutline" disabled={exporting || loading || !!loadError || !listRows.length} onClick={async () => { setExporting(true); try { await exportTeamPdf(`Ma compta · ${from} au ${until}`, headers.filter((_, i) => i !== 0 && i !== 13), pdfRows(), `ma-compta-${from}-${until}.pdf`); } catch { setError("Le téléchargement PDF a échoué."); } finally { setExporting(false); } }}><Download />PDF</Button>
        </div>
      </div>
    </section>

    {loadError && <p role="alert" className="text-destructive">{loadError}</p>}
    {loading ? <p role="status">Chargement de Ma compta…</p> : <>
      {!selectedName && practitionerRecap.length > 0 && <section className="accounting-practitioner-recap" aria-label="Récapitulatif par praticienne sur la période">
        <h3>Récapitulatif par praticienne ({from.split("-").reverse().join("/")} au {until.split("-").reverse().join("/")})</h3>
        <div className="accounting-recap-grid">
          {practitionerRecap.map(row => <button key={row.practitioner} type="button" className="accounting-recap-row" data-person={row.practitioner.toLowerCase()} aria-pressed={practitionerFilter === row.practitioner} onClick={() => setPractitionerFilter(current => current === row.practitioner ? "" : row.practitioner)}>
            <span className="accounting-recap-who"><strong className="accounting-import-prac" data-person={row.practitioner.toLowerCase()}>{row.practitioner}</strong><small>{row.performedCount} réalisé{row.performedCount > 1 ? "s" : ""} / {row.totalCount} RDV</small></span>
            <span className="accounting-recap-nums"><strong>{euros(row.totalCents)}</strong><small>Part ÔCDP : {euros(row.chargeCents)} · Net : {euros(row.netCents)}</small></span>
          </button>)}
        </div>
      </section>}
      <AccountingMonthlyStatements rows={statements} />
      <div className="accounting-list-heading"><h3>Soins et rendez-vous de la période</h3><span>{completed.length} réalisé{completed.length > 1 ? "s" : ""} · {listRows.length} affiché{listRows.length > 1 ? "s" : ""}</span></div>
      {isDesktop !== true && <AccountingMobileList
        bookings={listRows}
        accounts={accounts}
        adminView={!selectedName}
        highlightedBookingId={highlightedBookingId}
        onSavedAccount={handleSavedAccount}
        onRefresh={handleRefresh}
      />}
      {isDesktop !== false && <div className="accounting-card-list">
        {!listRows.length && <p className="accounting-empty">Aucun rendez-vous sur cette période.</p>}
        {listRows.map(b => <AccountCard key={b.id} booking={b} value={accounts[b.id] ?? accountDraft(b.location, undefined, b.starts_at)} future={!canMarkCarePerformed(b.starts_at, now)} highlighted={highlightedBookingId === b.id} onSaved={handleSavedAccount} onRefresh={handleRefresh} onOpenEdit={handleOpenEdit} />)}
      </div>}
      <Dialog open={editDialog !== null} onOpenChange={open => { if (!open) setEditDialog(null); }}>
        <DialogContent className="patient-calendar-dialog">
          {editDialog && <>
            <DialogTitle>{editDialog.mode === "cancel" ? "Annuler cette PEC" : editDialog.mode === "address" ? "Modifier adresse PEC" : "Modifier date & heure"}</DialogTitle>
            <DialogDescription>{editDialog.booking.last_name.toUpperCase()} {editDialog.booking.first_name} · {editDialog.booking.practitioner}</DialogDescription>
            <TeamAppointmentEditor key={`${editDialog.booking.id}-${editDialog.mode}`} bookingId={editDialog.booking.id} adminView={!selectedName} {...(editDialog.mode === "cancel" ? { initialAction: "cancel" as const } : { focusSection: editDialog.mode })} onSaved={() => { setEditRevision(v => v + 1); setEditDialog(null); handleRefresh(); }} />
            <PatientActionHistory bookingId={editDialog.booking.id} revision={editRevision} />
          </>}
        </DialogContent>
      </Dialog>
      <Dialog open={mergeDialog !== null} onOpenChange={open => { if (!open) setMergeDialog(null); }}>
        <DialogContent className="patient-calendar-dialog">
          {mergeDialog && <>
            <DialogTitle>Fusionner et relier ce doublon</DialogTitle>
            <DialogDescription>
              {date.format(new Date(mergeDialog.booking.starts_at))} · {mergeDialog.booking.last_name.toUpperCase()} {mergeDialog.booking.first_name} ({mergeDialog.booking.practitioner})
            </DialogDescription>
            <div className="grid gap-3 text-sm">
              <div className="grid gap-2 rounded-lg border border-border bg-secondary/40 p-3">
                <p><strong>Fiche enregistrée :</strong> {mergeDialog.booking.last_name.toUpperCase()} {mergeDialog.booking.first_name} · {(accounts[mergeDialog.booking.id]?.care_location ?? mergeDialog.booking.location) === "domicile" ? "Domicile" : "Cabinet"} · {euros((accounts[mergeDialog.booking.id] ?? accountDraft(mergeDialog.booking.location, undefined, mergeDialog.booking.starts_at)).amount_cents)}{mergeDialog.booking.address ? ` · ${mergeDialog.booking.address}` : ""}</p>
                <p><strong>Copie Google Agenda :</strong> {mergeDialog.google.title} · {mergeDialog.google.location === "domicile" ? "Domicile" : "Cabinet"} · {euros(mergeDialog.google.amount_cents)}{mergeDialog.google.address ? ` · ${mergeDialog.google.address}` : ""}</p>
                <p className="text-xs text-muted-foreground">Toutes les informations manquantes (coordonnées, notes et lien Google Agenda) seront copiées sur la fiche retenue, sans créer de second soin.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Label>Lieu réel du soin
                  <select className="input" value={mergeDialog.careLocation} disabled={exporting} onChange={e => {
                    const loc: "cabinet" | "domicile" = e.target.value === "domicile" ? "domicile" : "cabinet";
                    setMergeDialog({ ...mergeDialog, careLocation: loc, amountCents: defaultAccount(loc, mergeDialog.booking.starts_at).amount_cents });
                  }}>
                    <option value="cabinet">Cabinet ({euros(defaultAccount("cabinet", mergeDialog.booking.starts_at).amount_cents)})</option>
                    <option value="domicile">Domicile ({euros(defaultAccount("domicile", mergeDialog.booking.starts_at).amount_cents)})</option>
                  </select>
                </Label>
                <Label>Montant retenu (€)
                  <Input type="number" min="0" step="0.01" disabled={exporting} value={mergeDialog.amountCents / 100} onChange={e => {
                    const n = Number(e.target.value);
                    setMergeDialog({ ...mergeDialog, amountCents: Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0 });
                  }} />
                </Label>
              </div>
              {canMarkCarePerformed(mergeDialog.booking.starts_at, now) && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={mergeDialog.markPerformed} disabled={exporting} onChange={e => setMergeDialog({ ...mergeDialog, markPerformed: e.target.checked })} />
                  <span>Marquer ce soin comme réalisé et le compter dans les totaux</span>
                </label>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="medical" disabled={exporting} onClick={() => void confirmGoogleMerge()}>
                  {exporting ? "Fusion en cours…" : "Relier en 1 seul soin (OK)"}
                </Button>
                <Button type="button" variant="medicalOutline" disabled={exporting} onClick={() => setMergeDialog(null)}>Annuler</Button>
              </div>
            </div>
          </>}
        </DialogContent>
      </Dialog>
      <div className="accounting-period-total accounting-bottom-total"><span>Total des soins réalisés</span><strong>{euros(total)}</strong><small>Part ÔCDP : {euros(charges)}{collectedByOcdpTotal > 0 ? ` (comm. ${euros(pureCommission)}, OCDP encaissé ${euros(collectedByOcdpTotal)})` : ""} · Net praticienne : {euros(netTotal)}</small></div>
    </>}
  </section>;
}

const AccountCard = memo(function AccountCard({ booking: b, value, future, highlighted, onSaved, onRefresh, onOpenEdit }: { booking: Booking; value: AccountDraft; future: boolean; highlighted: boolean; onSaved: (bookingId: string, account: AccountDraft) => void; onRefresh: () => void; onOpenEdit: (booking: Booking, mode: "datetime" | "address" | "cancel") => void }) {
  const save = useServerFn(saveBookingAccount);
  const [draft, setDraft] = useState(value);
  const lastSaved = useRef(value);
  const [checkout, setCheckout] = useState(false);
  const checkoutRef = useRef<HTMLDivElement>(null);
  const [menuOpen,setMenuOpen]=useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDraft(value);
  }, [value.amount_cents, value.charge_mode, value.commission_percent, value.rent_cents, value.performed, value.collected_by_sophie, value.payment_method, value.validation_status, value.care_location, value.review_override]);
  const charge = isRetainedCare(draft) ? chargeCents(draft) : 0;
  const netAmount = isRetainedCare(draft) ? netPractitionerCents(draft) : 0;
  const isSophieCare = b.practitioner.trim().toLowerCase() === "sophie";
  function sanitize(next: AccountDraft): AccountDraft {
    const fallback = defaultAccount(b.location, b.starts_at);
    const amount_cents = Number.isFinite(next.amount_cents) && next.amount_cents >= 0 ? Math.min(10000000, Math.round(next.amount_cents)) : fallback.amount_cents;
    const commission_percent = Number.isFinite(next.commission_percent) && next.commission_percent >= 0 ? Math.min(100, next.commission_percent) : fallback.commission_percent;
    const rent_cents = Number.isFinite(next.rent_cents) && next.rent_cents >= 0 ? Math.min(10000000, Math.round(next.rent_cents)) : fallback.rent_cents;
    return { ...next, amount_cents, commission_percent, rent_cents };
  }
  async function persist(next: AccountDraft, okLabel: string) {
    const clean = sanitize(next);
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const saved = await save({ data: {
        booking_id: b.id,
        amount_cents: clean.amount_cents,
        charge_mode: clean.charge_mode,
        commission_percent: clean.commission_percent,
        rent_cents: clean.rent_cents,
        performed: clean.performed,
        collected_by_sophie: !isSophieCare && Boolean(clean.collected_by_sophie),
        validation_status: clean.review_override ? clean.validation_status : null,
        care_location: clean.care_location,
        ...(clean.payment_method ? { payment_method: clean.payment_method } : {}),
      } });
      const accepted = { ...clean, performed: saved.performed, collected_by_sophie: saved.collected_by_sophie, validation_status: saved.validation_status as AccountingValidation };
      lastSaved.current = accepted; setDraft(accepted); onSaved(b.id, accepted); setMessage(okLabel);
    } catch (cause) { setDraft(lastSaved.current); onSaved(b.id, lastSaved.current); setFailed(true); setMessage(cause instanceof Error ? cause.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  const saveAmounts = () => persist(draft, "Montants enregistrés.");
  const togglePerformed = (checked: boolean) => {
    if (future || busy || draft.validation_status !== "OK") return;
    const next = sanitize({ ...draft, performed: checked });
    setDraft(next);
    void persist(next, checked ? "Soin marqué réalisé ✓" : "Soin retiré des réalisés.");
  };
  function toggleCheckout() {
    const next = !checkout;
    setCheckout(next);
    if (next) {
      window.requestAnimationFrame(() => checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }
  return <article id={`accounting-card-${b.id}`} className={`accounting-card${highlighted ? " is-highlighted" : ""}`} data-person={b.practitioner.toLowerCase()}>
    <header className="accounting-card-head">
      <div className="accounting-card-identity">
        <time>{date.format(new Date(b.starts_at))}</time>
        <span aria-hidden="true">·</span>
        <strong className="accounting-card-name">{b.last_name.toUpperCase()} {b.first_name}</strong>
        {b.birth_date && b.birth_date !== UNKNOWN_BIRTH_DATE && <><span aria-hidden="true">·</span><span className="accounting-card-birth">Né(e) le {birth(b.birth_date)}</span></>}
      </div>
      <div className="accounting-card-head-right"><span data-person={b.practitioner.toLowerCase()}>{b.practitioner}</span>{menuOpen ? <Popover open onOpenChange={setMenuOpen}><PopoverTrigger asChild><Button type="button" variant="medicalOutline" size="icon" aria-label={`Actions pour ${b.last_name.toUpperCase()} ${b.first_name}`}><MoreVertical /></Button></PopoverTrigger><PopoverContent align="end" className="grid gap-1"><Button variant="ghost" className="justify-start" onClick={()=>{setMenuOpen(false);onOpenEdit(b,'datetime');}}><CalendarClock />Modifier date &amp; heure</Button><Button variant="ghost" className="justify-start" onClick={()=>{setMenuOpen(false);onOpenEdit(b,'cancel');}}><XCircle />Annuler cette PEC</Button><Button variant="ghost" className="h-auto whitespace-normal justify-start text-left" onClick={()=>{setMenuOpen(false);onOpenEdit(b,'address');}}><MapPin />Modifier adresse PEC : cabinet ou domicile</Button></PopoverContent></Popover> : <Button type="button" variant="medicalOutline" size="icon" aria-label={`Actions pour ${b.last_name.toUpperCase()} ${b.first_name}`} onClick={()=>setMenuOpen(true)}><MoreVertical /></Button>}</div>
    </header>
    <p className="accounting-place"><strong>{(draft.care_location ?? b.location) === "domicile" ? "À domicile" : "Au cabinet"}</strong>{(draft.care_location ?? b.location) === "domicile" && b.address ? ` · ${b.address}` : " · Meise"}</p>
    <div className="accounting-fields">
      <Label>Type de soin<select className="input" aria-label={`Type de soin pour ${b.last_name}`} value={draft.care_location ?? b.location} disabled={busy} onChange={event => { const location: "cabinet" | "domicile" = event.target.value === "domicile" ? "domicile" : "cabinet"; const next = { ...draft, care_location: location, amount_cents: defaultAccount(location, b.starts_at).amount_cents }; setDraft(next); onSaved(b.id, next); setMessage("Type et tarif modifiés — enregistrez les montants."); }}><option value="cabinet">Cabinet</option><option value="domicile">Domicile</option></select></Label>
      <Label>Validation<select className="input" aria-label={`Validation pour ${b.last_name}`} value={draft.validation_status} disabled={busy} onChange={event => { const validation = event.target.value as AccountingValidation; const next = { ...draft, validation_status: validation, review_override: true, performed: validation === "OK" && draft.performed }; setDraft(next); void persist(next, "Validation enregistrée."); }}>{validationOptions.map(v => <option key={v}>{v}</option>)}</select></Label>
      <Label>Tarif unitaire (€)<Input aria-label={`Montant pour ${b.last_name}`} type="number" min="0" step="0.01" value={draft.amount_cents / 100} disabled={busy} onChange={event => { const n = Number(event.target.value); const next = { ...draft, amount_cents: Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0 }; setDraft(next); onSaved(b.id, next); }} /></Label>
      <Label>Encaissement<select className="input" aria-label={`Encaissement pour ${b.last_name}`} value={draft.payment_method} onChange={event => { const value = event.target.value; setDraft({ ...draft, payment_method: value === "cash" || value === "payconiq" || value === "transfer" || value === "invoice" ? value : "" }); }}><option value="">À préciser</option><option value="cash">Espèces</option><option value="payconiq">Bancontact / QR / en ligne</option><option value="transfer">Virement</option><option value="invoice">Facture</option></select></Label>
      <Label>Part ÔCDP<select className="input" value={draft.charge_mode} disabled={busy} onChange={event => { const next: AccountDraft = { ...draft, charge_mode: event.target.value === "fixed" ? "fixed" : "percentage" }; setDraft(next); onSaved(b.id, next); }}><option value="percentage">Commission (%)</option><option value="fixed">Commission fixe / loyer (€)</option></select></Label>
      <Label>{draft.charge_mode === "percentage" ? "Commission (%)" : "Commission fixe / loyer (€)"}<Input aria-label={`Commission ou loyer pour ${b.last_name}`} type="number" min="0" max={draft.charge_mode === "percentage" ? 100 : undefined} step="0.01" value={draft.charge_mode === "percentage" ? draft.commission_percent : draft.rent_cents / 100} disabled={busy} onChange={event => { const n = Number(event.target.value); const next = { ...draft, ...(draft.charge_mode === "percentage" ? { commission_percent: Number.isFinite(n) && n >= 0 ? Math.min(100, n) : 0 } : { rent_cents: Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0 }) }; setDraft(next); onSaved(b.id, next); setMessage("Commission modifiée — enregistrez les montants."); }} /></Label>
    </div>
    {!isSophieCare && <label className="accounting-collected-sophie"><input type="checkbox" disabled={busy} checked={Boolean(draft.collected_by_sophie)} onChange={event => { const next = { ...draft, collected_by_sophie: event.target.checked }; setDraft(next); onSaved(b.id, next); void persist(next, event.target.checked ? "Encaissement chez OCDP (-80 %) enregistré." : "Encaissement praticienne (+20 %) enregistré."); }} /><span>Encaissé chez OCDP (-80 % sur la part ÔCDP)</span></label>}
    {b.review_reason && <p className="text-sm text-muted-foreground">{b.review_reason}{draft.review_override ? " · Validation manuelle appliquée" : ""}</p>}
    <div className="accounting-split"><span>Part ÔCDP{draft.collected_by_sophie && !isSophieCare ? " (-80 %)" : ""} : <strong>{euros(charge)}</strong></span><span>Net praticienne : <strong>{euros(netAmount)}</strong></span></div>
    <label className={`accounting-performed${future || draft.validation_status !== "OK" ? " is-locked" : draft.performed ? " is-active is-checked" : " is-active"}`}><input aria-label={`Soin réalisé pour ${b.last_name}`} type="checkbox" disabled={future || busy || draft.validation_status !== "OK"} checked={isRetainedCare(draft)} onChange={event => togglePerformed(event.target.checked)} /><span><strong>Soin réalisé</strong>{draft.validation_status !== "OK" ? " · hors totaux, validation OK requise" : future ? " (disponible le jour du RDV)" : busy ? " · enregistrement…" : draft.performed ? " · compté dans les totaux ✓" : " · cliquer pour valider ce soin"}</span></label>
    <Button className="accounting-save" variant="medical" disabled={busy} onClick={() => void saveAmounts()}><Save />{busy ? "Enregistrement…" : "Enregistrer les montants"}</Button>
    {message && <p role={failed ? "alert" : "status"} className={failed ? "text-sm font-medium text-destructive" : "text-sm font-medium text-primary"}>{message}</p>}
    {draft.validation_status !== "OK" && (
      <div className="grid gap-2 rounded-lg border border-border bg-secondary/40 p-2.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span><strong>Statut : {draft.validation_status}</strong> — exclu des totaux et commissions.</span>
          <Button type="button" size="sm" variant="medical" disabled={busy} onClick={() => {
            const next = { ...draft, validation_status: "OK" as const, review_override: true };
            setDraft(next);
            void persist(next, "Soin retenu (OK) : vous pouvez maintenant cocher « Soin réalisé ».");
          }}>Retenir ce soin (OK)</Button>
        </div>
        <BookingTransferPanel bookingId={b.id} onDone={({ summary }) => { setMessage(summary); onRefresh(); }} />
      </div>
    )}
    <div className="accounting-checkout-section" ref={checkoutRef}>
      <Button type="button" variant="medicalOutline" className="accounting-checkout-toggle" onClick={toggleCheckout} aria-expanded={checkout}>
        <span className="flex items-center gap-2"><CalendarPlus className="size-4 shrink-0" />Encaissement &amp; documents</span>
        {checkout ? <ChevronUp className="size-4 shrink-0" /> : <ChevronDown className="size-4 shrink-0" />}
      </Button>
      {checkout && <PatientCheckout bookingId={b.id} location={draft.care_location ?? b.location} practitioner={b.practitioner} onSaved={onRefresh} />}
    </div>
  </article>;
});
