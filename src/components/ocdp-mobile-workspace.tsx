import React, { useMemo, useState } from "react";

export interface MobileWorkspaceBooking {
  id: string | number;
  startTime: string;
  endTime: string;
  title: string;
  subtitle?: string;
  practitioner?: "Sophie" | "Peggy" | "Lucie" | "Admin" | string;
  badgeText?: string;
  isOff?: boolean;
  onClick?: () => void;
}

export interface OcdpTeamWorkspaceMobileProps {
  role?: "admin" | "sophie" | "peggy" | "lucie";
  practitionerName?: string;
  bookings?: MobileWorkspaceBooking[];
  selectedDate?: Date;
  onChangeDate?: (date: Date) => void;
  viewMode?: "day" | "week" | "month";
  onChangeViewMode?: (mode: "day" | "week" | "month") => void;
  activeSection?: "agenda" | "patients" | "availability" | "billing";
  onChangeSection?: (section: "agenda" | "patients" | "availability" | "billing") => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onCreatePatient?: () => void;
  onCreateAppointment?: () => void;
  onLocalityAvailability?: () => void;
  onLogout?: () => void;
  onSelectBooking?: (booking: MobileWorkspaceBooking) => void;
}

function formatDateFr(date: Date): string {
  return date.toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatLongDayFr(date: Date): string {
  const formatted = date.toLocaleDateString("fr-BE", {
    day: "numeric",
    month: "long",
    weekday: "long",
  });
  const parts = formatted.split(" ");
  if (parts.length >= 3) {
    const weekday = parts[0];
    const rest = parts.slice(1).join(" ");
    return `${rest} ${weekday}`;
  }
  return formatted;
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

function getBadgeLabel(booking: MobileWorkspaceBooking): string {
  if (booking.badgeText) return booking.badgeText;
  const p = (booking.practitioner || "").toLowerCase();
  if (p === "lucie") return "L";
  if (p === "peggy") return "P";
  if (p === "sophie") return "S";
  return "Ô";
}

function isLucieBadge(booking: MobileWorkspaceBooking): boolean {
  const p = (booking.practitioner || "").toLowerCase();
  return p === "lucie" || getBadgeLabel(booking) === "L";
}

export const OcdpTeamWorkspaceMobile: React.FC<OcdpTeamWorkspaceMobileProps> = ({
  role = "sophie",
  practitionerName,
  bookings = [],
  selectedDate: controlledDate,
  onChangeDate,
  viewMode: controlledView,
  onChangeViewMode,
  activeSection: controlledSection,
  onChangeSection,
  searchQuery: controlledSearch,
  onSearchChange,
  onCreatePatient,
  onCreateAppointment,
  onLocalityAvailability,
  onLogout,
  onSelectBooking,
}) => {
  const [internalRole, setInternalRole] = useState<string>(role);
  const [internalDate, setInternalDate] = useState<Date>(controlledDate ?? new Date(2026, 10, 25));
  const [internalView, setInternalView] = useState<"day" | "week" | "month">(controlledView ?? "day");
  const [internalSection, setInternalSection] = useState<"agenda" | "patients" | "availability" | "billing">(
    controlledSection ?? "agenda"
  );
  const [internalSearch, setInternalSearch] = useState<string>(controlledSearch ?? "");

  const currentDate = controlledDate ?? internalDate;
  const currentView = controlledView ?? internalView;
  const currentSection = controlledSection ?? internalSection;
  const currentSearch = controlledSearch ?? internalSearch;

  const activeRoleLabel = useMemo(() => {
    if (practitionerName) return practitionerName;
    if (internalRole === "admin") return "Admin";
    if (internalRole === "peggy") return "Praticienne Peggy";
    if (internalRole === "lucie") return "Praticienne Lucie";
    return "Praticienne Sophie";
  }, [internalRole, practitionerName]);

  const setDateSafe = (d: Date) => {
    setInternalDate(d);
    onChangeDate?.(d);
  };

  const setViewSafe = (v: "day" | "week" | "month") => {
    setInternalView(v);
    onChangeViewMode?.(v);
  };

  const setSectionSafe = (s: "agenda" | "patients" | "availability" | "billing") => {
    setInternalSection(s);
    onChangeSection?.(s);
  };

  const setSearchSafe = (val: string) => {
    setInternalSearch(val);
    onSearchChange?.(val);
  };

  const filteredBookings = useMemo(() => {
    const q = currentSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchesRole =
        internalRole === "admin" ||
        !b.practitioner ||
        b.practitioner.toLowerCase() === internalRole.toLowerCase();
      const matchesSearch =
        !q ||
        b.title.toLowerCase().includes(q) ||
        (b.subtitle && b.subtitle.toLowerCase().includes(q));
      return matchesRole && matchesSearch;
    });
  }, [bookings, internalRole, currentSearch]);

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#1f2924] pb-10">
      <div className="px-4 pt-4 pb-3 space-y-3 border-b border-black/10 bg-[#f7f7f5]">
        <div className="text-[11px] tracking-[0.18em] uppercase text-[#5c6861] font-medium">
          — ESPACE RÉSERVÉ À L&apos;ÉQUIPE
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-[#1b2620]">Outils</h1>

        <div className="flex items-center justify-between gap-2">
          <div className="text-xl font-medium text-[#1f2924]">{activeRoleLabel}</div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#e6efe8] px-3 py-2 text-sm font-medium text-[#1f2924] hover:bg-[#d8e6db] transition"
          >
            <span>→]</span>
            <span>Se déconnecter</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "admin", label: "Vue Admin" },
            { id: "sophie", label: "Vue Sophie" },
            { id: "peggy", label: "Vue Peggy" },
            { id: "lucie", label: "Vue Lucie" },
          ].map((item) => {
            const active = internalRole === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setInternalRole(item.id)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#2f523b] text-white"
                    : "bg-[#e7efe9] text-[#1f2924] hover:bg-[#dae5dd]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={currentSearch}
            onChange={(e) => setSearchSafe(e.target.value)}
            placeholder="Nom, prénom ou naissance"
            className="flex-1 rounded-lg bg-[#e7eff7] px-3.5 py-2.5 text-sm text-[#1f2924] placeholder:text-[#6b7785] focus:outline-none focus:ring-2 focus:ring-[#2f523b]/40"
          />
          <button
            type="button"
            aria-label="Rechercher"
            className="rounded-lg bg-[#e7efe9] px-3.5 py-2.5 text-sm font-medium text-[#1f2924]"
          >
            🔍
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCreatePatient}
            className="rounded-lg bg-[#dcf0e2] px-3 py-2.5 text-sm font-medium text-[#1b2e22] hover:bg-[#cce7d4] transition"
          >
            + Créer patient
          </button>
          <button
            type="button"
            onClick={onCreateAppointment}
            className="rounded-lg bg-[#f9e7b2] px-3 py-2.5 text-sm font-medium text-[#2d2610] hover:bg-[#f4dd98] transition"
          >
            📅 Créer Nouveau RDV
          </button>
        </div>

        <button
          type="button"
          onClick={onLocalityAvailability}
          className="w-full rounded-lg bg-[#e5dcf7] px-3 py-2.5 text-sm font-medium text-[#251d38] hover:bg-[#d9ccf4] transition"
        >
          📍 Disponibilités par commune
        </button>

        <div className="grid grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSectionSafe("agenda")}
            className={`rounded-xl p-2.5 text-center text-xs font-medium transition ${
              currentSection === "agenda"
                ? "bg-[#2f523b] text-white border-l-4 border-[#1b3323]"
                : "bg-[#2f523b]/90 text-white"
            }`}
          >
            <div className="text-base mb-1">📅</div>
            <div>Agenda</div>
          </button>

          <button
            type="button"
            onClick={() => setSectionSafe("patients")}
            className={`rounded-xl p-2.5 text-center text-xs font-medium transition ${
              currentSection === "patients"
                ? "bg-[#cfe2f5] text-[#162838] ring-2 ring-[#2f523b]"
                : "bg-[#dceaf7] text-[#1f2924]"
            }`}
          >
            <div className="text-base mb-1">🗂️</div>
            <div>Patients</div>
          </button>

          <button
            type="button"
            onClick={() => setSectionSafe("availability")}
            className={`rounded-xl p-2.5 text-center text-xs font-medium leading-tight transition ${
              currentSection === "availability"
                ? "bg-[#f6df96] text-[#2b220a] ring-2 ring-[#2f523b]"
                : "bg-[#f9e9b8] text-[#1f2924]"
            }`}
          >
            <div className="text-base mb-1">☀️</div>
            <div>Mes disponibilités</div>
          </button>

          <button
            type="button"
            onClick={() => setSectionSafe("billing")}
            className={`rounded-xl p-2.5 text-center text-xs font-medium leading-tight transition ${
              currentSection === "billing"
                ? "bg-[#f4c9cf] text-[#36171c] ring-2 ring-[#2f523b]"
                : "bg-[#f8dce0] text-[#1f2924]"
            }`}
          >
            <div className="text-base mb-1">💲</div>
            <div>Ma facturation</div>
          </button>
        </div>

        <div className="flex items-center gap-2 pt-1">
          {(
            [
              { key: "day", label: "Jour" },
              { key: "week", label: "Semaine" },
              { key: "month", label: "Mois" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setViewSafe(btn.key)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                currentView === btn.key
                  ? "bg-[#2f523b] text-white"
                  : "bg-[#e7efe9] text-[#1f2924]"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDateSafe(addDays(currentDate, -1))}
            aria-label="Jour précédent"
            className="rounded-lg bg-[#e7efe9] px-3 py-2 text-sm font-medium text-[#1f2924]"
          >
            &lt;
          </button>
          <button
            type="button"
            onClick={() => setDateSafe(new Date())}
            className="rounded-lg bg-[#e7efe9] px-3.5 py-2 text-sm font-medium text-[#1f2924]"
          >
            Aujourd&apos;hui
          </button>
          <button
            type="button"
            onClick={() => setDateSafe(addDays(currentDate, 1))}
            aria-label="Jour suivant"
            className="rounded-lg bg-[#e7efe9] px-3 py-2 text-sm font-medium text-[#1f2924]"
          >
            &gt;
          </button>
          <div className="flex-1 rounded-lg bg-[#f2f4f2] border border-black/15 px-3 py-2 text-sm font-medium text-[#1f2924] text-center">
            {formatDateFr(currentDate)} ⌄
          </div>
        </div>
      </div>

      <div className="bg-white px-4 pt-4 pb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[22px] font-semibold text-[#181818]">
            {formatLongDayFr(currentDate)}
          </h2>
          <button
            type="button"
            onClick={onCreateAppointment}
            aria-label="Ajouter un rendez-vous"
            className="h-9 w-9 rounded-full flex items-center justify-center text-2xl font-light text-[#181818] hover:bg-black/5"
          >
            +
          </button>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#6b726e]">
            Aucun rendez-vous à afficher sur cette sélection.
          </div>
        ) : (
          <div className="divide-y divide-black/5">
            {filteredBookings.map((item) => {
              const badge = getBadgeLabel(item);
              const lucieStyle = isLucieBadge(item);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.onClick?.();
                    onSelectBooking?.(item);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#f8faf8] active:bg-[#eff4f0] transition"
                >
                  <div className="flex items-stretch gap-3 min-w-0 flex-1">
                    <div className="w-12 shrink-0 text-[13px] leading-tight text-[#5a5e5c] tabular-nums">
                      <div>{item.startTime}</div>
                      <div className="mt-1">{item.endTime}</div>
                    </div>

                    <div className="w-[2px] shrink-0 rounded-full bg-[#66bb8a]" />

                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium text-[#1e1e1e] truncate">
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="text-[14px] text-[#7a7d7b] truncate mt-0.5">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold ${
                      lucieStyle
                        ? "bg-[#9d85b8] text-white"
                        : "border-2 border-[#39b56a] text-[#39b56a] bg-white"
                    }`}
                  >
                    {badge}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default OcdpTeamWorkspaceMobile;
