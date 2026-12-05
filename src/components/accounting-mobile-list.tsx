import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, CheckCircle2, ChevronRight, MapPin, Save, XCircle } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { PatientCheckout } from "./patient-checkout";
import { TeamAppointmentEditor } from "./team-appointment-editor";
import { PatientActionHistory } from "./patient-action-history";
import { BookingTransferPanel } from "./booking-transfer-panel";
import { defaultAccount, type AccountValues } from "@/lib/accounting";
import { canMarkCarePerformed } from "@/lib/accounting-dashboard";
import { isRetainedCare, validationOptions, type AccountingValidation } from "@/lib/accounting-review";
import { saveBookingAccount } from "@/lib/team-accounts.functions";

export type MobileBookingItem = {
  id: string;
  starts_at: string;
  practitioner: string;
  location: string;
  first_name: string;
  last_name: string;
  address: string;
  review_reason?: string;
};

export type MobileAccountDraft = AccountValues & {
  payment_method: "cash" | "payconiq" | "transfer" | "invoice" | "";
  validation_status: AccountingValidation;
  review_override: boolean;
};

const dateFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" });
const euroFmt = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
const euros = (cents: number) => euroFmt.format(cents / 100);
const shortMethod = (method: string) =>
  method === "cash" ? "Espèces" : method === "payconiq" ? "Bancontact" : method === "transfer" ? "Virement" : method === "invoice" ? "Facture" : "";

export function AccountingMobileList({
  bookings,
  accounts,
  adminView,
  highlightedBookingId,
  onSavedAccount,
  onRefresh,
}: {
  bookings: MobileBookingItem[];
  accounts: Record<string, MobileAccountDraft>;
  adminView: boolean;
  highlightedBookingId: string;
  onSavedAccount: (bookingId: string, account: MobileAccountDraft) => void;
  onRefresh: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (highlightedBookingId && bookings.some(b => b.id === highlightedBookingId)) {
      setSelectedId(highlightedBookingId);
    }
  }, [highlightedBookingId, bookings]);

  const selected = bookings.find(b => b.id === selectedId) ?? null;
  const selectedAccount = selected
    ? (accounts[selected.id] ?? { ...defaultAccount(selected.location, selected.starts_at), payment_method: "", validation_status: "OK" as const, review_override: false })
    : null;

  return (
    <>
      <div className="accounting-mobile-list" role="list" aria-label="Liste mobile des prestations à encaisser">
        {!bookings.length && <p className="accounting-empty">Aucun rendez-vous sur cette période.</p>}
        {bookings.map(b => {
          const draft = accounts[b.id] ?? { ...defaultAccount(b.location, b.starts_at), payment_method: "", validation_status: "OK" as const, review_override: false };
          const paid = isRetainedCare(draft);
          const future = !canMarkCarePerformed(b.starts_at, now);
          const method = shortMethod(draft.payment_method);
          return (
            <button
              key={b.id}
              type="button"
              role="listitem"
              className={`accounting-mobile-row${paid ? " is-paid" : ""}${highlightedBookingId === b.id ? " is-highlighted" : ""}`}
              data-person={b.practitioner.toLowerCase()}
              onClick={() => setSelectedId(b.id)}
            >
              <span className="accounting-mobile-main">
                <span className="accounting-mobile-meta">
                  <time>{dateFmt.format(new Date(b.starts_at))} · {timeFmt.format(new Date(b.starts_at))}</time>
                  <span aria-hidden="true">·</span>
                  <span>{(draft.care_location ?? b.location) === "domicile" ? "Domicile" : "Cabinet"}</span>
                  {adminView && <em className="accounting-import-prac" data-person={b.practitioner.toLowerCase()}>{b.practitioner}</em>}
                </span>
                <strong className="accounting-mobile-name">{b.last_name.toUpperCase()} {b.first_name}</strong>
              </span>
              <span className="accounting-mobile-right">
                <strong className="accounting-mobile-amount">{euros(draft.amount_cents)}</strong>
                {paid ? (
                  <span className="accounting-mobile-status is-paid">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    {method ? `Encaissé · ${method}` : "Encaissé"}
                  </span>
                ) : draft.validation_status !== "OK" ? (
                  <span className="accounting-mobile-status is-muted">{draft.validation_status}</span>
                ) : future ? (
                  <span className="accounting-mobile-status is-muted">Prévu</span>
                ) : (
                  <span className="accounting-mobile-status is-todo">À encaisser</span>
                )}
              </span>
              <ChevronRight className="accounting-mobile-chevron" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelectedId(null); }}>
        <DialogContent className="accounting-mobile-sheet">
          {selected && selectedAccount && (
            <MobileCheckoutPanel
              key={selected.id}
              booking={selected}
              value={selectedAccount}
              adminView={adminView}
              future={!canMarkCarePerformed(selected.starts_at, now)}
              onSavedAccount={next => onSavedAccount(selected.id, next)}
              onRefresh={onRefresh}
              onClose={() => setSelectedId(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function MobileCheckoutPanel({
  booking: b,
  value,
  adminView,
  future,
  onSavedAccount,
  onRefresh,
  onClose,
}: {
  booking: MobileBookingItem;
  value: MobileAccountDraft;
  adminView: boolean;
  future: boolean;
  onSavedAccount: (account: MobileAccountDraft) => void;
  onRefresh: () => void;
  onClose: () => void;
}) {
  const save = useServerFn(saveBookingAccount);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [optMessage, setOptMessage] = useState("");
  const [edit, setEdit] = useState<null | "datetime" | "address" | "cancel">(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => { setDraft(value); }, [value]);
  const paid = isRetainedCare(draft);
  const isSophieCare = b.practitioner.trim().toLowerCase() === "sophie";

  async function saveOptions(next: MobileAccountDraft, label: string) {
    setBusy(true);
    setOptMessage("");
    try {
      const saved = await save({
        data: {
          booking_id: b.id,
          amount_cents: next.amount_cents,
          charge_mode: next.charge_mode,
          commission_percent: next.commission_percent,
          rent_cents: next.rent_cents,
          performed: next.performed,
          collected_by_sophie: !isSophieCare && Boolean(next.collected_by_sophie),
          validation_status: next.review_override ? next.validation_status : null,
          care_location: next.care_location,
          ...(next.payment_method ? { payment_method: next.payment_method } : {}),
        },
      });
      const accepted: MobileAccountDraft = {
        ...next,
        performed: saved.performed,
        collected_by_sophie: saved.collected_by_sophie,
        validation_status: saved.validation_status as AccountingValidation,
      };
      setDraft(accepted);
      onSavedAccount(accepted);
      setOptMessage(label);
    } catch (cause) {
      setOptMessage(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <header className="accounting-sheet-head">
        <DialogTitle className="text-xl font-bold">{b.last_name.toUpperCase()} {b.first_name}</DialogTitle>
        <DialogDescription className="text-sm">
          {dateFmt.format(new Date(b.starts_at))} à {timeFmt.format(new Date(b.starts_at))} · {(draft.care_location ?? b.location) === "domicile" ? "À domicile" : "Au cabinet"} · {b.practitioner}
        </DialogDescription>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {paid ? (
            <span className="accounting-mobile-status is-paid"><CheckCircle2 className="size-4 shrink-0" />Déjà encaissé</span>
          ) : future ? (
            <span className="accounting-mobile-status is-muted">Rendez-vous à venir</span>
          ) : (
            <span className="accounting-mobile-status is-todo">Pas encore encaissé</span>
          )}
          {draft.validation_status !== "OK" && <span className="accounting-mobile-status is-muted">{draft.validation_status}</span>}
        </div>
      </header>

      {future && <p className="text-sm text-muted-foreground">Ce soin est prévu plus tard : l’encaissement pourra être validé le jour du rendez-vous.</p>}

      <PatientCheckout
        bookingId={b.id}
        location={draft.care_location ?? b.location}
        practitioner={b.practitioner}
        compact
        onSaved={() => { onRefresh(); }}
      />

      <details className="accounting-mobile-more">
        <summary>Plus d’options (commission, statut ou modifier le RDV)</summary>
        <div className="grid gap-3 pt-3">
          <Label>Type de soin
            <select className="input" disabled={busy} value={draft.care_location ?? b.location} onChange={e => {
              const loc: "cabinet" | "domicile" = e.target.value === "domicile" ? "domicile" : "cabinet";
              setDraft({ ...draft, care_location: loc, amount_cents: defaultAccount(loc, b.starts_at).amount_cents });
            }}>
              <option value="cabinet">Cabinet</option>
              <option value="domicile">Domicile</option>
            </select>
          </Label>
          <Label>Statut comptable
            <select className="input" disabled={busy} value={draft.validation_status} onChange={e => {
              const validation = e.target.value as AccountingValidation;
              const next = { ...draft, validation_status: validation, review_override: true, performed: validation === "OK" && draft.performed };
              setDraft(next);
              void saveOptions(next, "Statut enregistré.");
            }}>
              {validationOptions.map(v => <option key={v}>{v}</option>)}
            </select>
          </Label>
          {!isSophieCare && (
            <>
              <Label>Mode part ÔCDP
                <select className="input" disabled={busy} value={draft.charge_mode} onChange={e => setDraft({ ...draft, charge_mode: e.target.value === "fixed" ? "fixed" : "percentage" })}>
                  <option value="percentage">Commission (%)</option>
                  <option value="fixed">Commission fixe / loyer (€)</option>
                </select>
              </Label>
              <Label>{draft.charge_mode === "percentage" ? "Commission (%)" : "Commission fixe / loyer (€)"}
                <Input type="number" min="0" max={draft.charge_mode === "percentage" ? 100 : undefined} step="0.01" disabled={busy}
                  value={draft.charge_mode === "percentage" ? draft.commission_percent : draft.rent_cents / 100}
                  onChange={e => {
                    const n = Number(e.target.value);
                    setDraft({
                      ...draft,
                      ...(draft.charge_mode === "percentage"
                        ? { commission_percent: Number.isFinite(n) && n >= 0 ? Math.min(100, n) : 0 }
                        : { rent_cents: Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0 }),
                    });
                  }}
                />
              </Label>
            </>
          )}
          {paid && (
            <Button type="button" variant="medicalOutline" disabled={busy} onClick={() => void saveOptions({ ...draft, performed: false }, "Soin retiré des encaissés.")}>
              Retirer des soins encaissés
            </Button>
          )}
          <Button type="button" variant="medical" disabled={busy} onClick={() => void saveOptions(draft, "Options enregistrées.")}>
            <Save className="size-4" />Enregistrer ces options
          </Button>
          {optMessage && <p role="status" className="text-sm font-medium text-primary">{optMessage}</p>}
          <div className="grid gap-2 border-t border-border pt-3">
            <Button type="button" variant="medicalOutline" className="justify-start" onClick={() => setEdit("datetime")}><CalendarClock className="size-4" />Modifier date &amp; heure</Button>
            <Button type="button" variant="medicalOutline" className="justify-start" onClick={() => setEdit("address")}><MapPin className="size-4" />Modifier adresse PEC</Button>
            <Button type="button" variant="medicalOutline" className="justify-start" onClick={() => setEdit("cancel")}><XCircle className="size-4" />Annuler cette PEC</Button>
          </div>
          <BookingTransferPanel bookingId={b.id} onDone={({ cancelledSource, summary }) => { setOptMessage(summary); onRefresh(); if (cancelledSource) onClose(); }} />
          {edit && (
            <div className="border-t border-border pt-3">
              <TeamAppointmentEditor key={`${b.id}-${edit}`} bookingId={b.id} adminView={adminView} {...(edit === "cancel" ? { initialAction: "cancel" as const } : { focusSection: edit })} onSaved={() => { setRevision(v => v + 1); setEdit(null); onRefresh(); }} />
              <PatientActionHistory bookingId={b.id} revision={revision} />
            </div>
          )}
        </div>
      </details>

      <Button type="button" variant="medicalOutline" className="min-h-12 w-full" onClick={onClose}>
        Fermer et revenir à la liste
      </Button>
    </div>
  );
}