import React, { useMemo, useState } from "react";

export type MobileWorkspaceRole = "admin" | "sophie" | "peggy" | "lucie";

export interface MobileWorkspaceBooking {
  id: string | number;
  date?: string;
  startTime: string;
  endTime: string;
  title: string;
  subtitle?: string;
  practitioner?: "Sophie" | "Peggy" | "Lucie" | "Admin" | string;
  badgeText?: string;
  isOff?: boolean;
  isAllDay?: boolean;
  bookingId?: string;
  externalId?: string;
  onClick?: () => void;
}

export interface OcdpTeamWorkspaceMobileProps {
  role?: MobileWorkspaceRole;
  canSwitchRole?: boolean;
  onSelectRole?: (role: MobileWorkspaceRole) => void;
  practitionerName?: string;
  bookings?: MobileWorkspaceBooking[];
  selectedDate?: Date | string;
  onChangeDate?: (date: Date) => void;
  onSelectDateIso?: (isoDate: string) => void;
  viewMode?: "day" | "week" | "month";
  onChangeViewMode?: (mode: "day" | "week" | "month") => void;
  activeSection?: "agenda" | "patients" | "availability" | "billing";
  onChangeSection?: (section: "agenda" | "patients" | "availability" | "billing") => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onSearchSubmit?: (q: string) => void;
  onCreatePatient?: () => void;
  onCreateAppointment?: () => void;
  onLocalityAvailability?: () => void;
  onLogout?: () => void;
  onSelectBooking?: (booking: MobileWorkspaceBooking) => void;
}

function toValidDate(value?: Date | string): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === "string") {
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (isoMatch) {
      const y = Number(isoMatch[1]);
      const m = Number(isoMatch[2]);
      const d = Number(isoMatch[3]);
      return new Date(y, m - 1, d, 12, 0, 0);
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
}

function toIsoDay(date: Date | string): string {
  const d = toValidDate(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateFr(date: Date | string): string {
  return toValidDate(date).toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatLongDayFr(date: Date | string): string {
  const formatted = toValidDate(date).toLocaleDateString("fr-BE", {
    day: "numeric",
    month: "long",
    weekday: "long",
  });
  const parts = formatted.split(" ");
  if (parts.length >= 3 && parts[0]) {
    const weekday = parts[0];
    const rest = parts.slice(1).join(" ");
    return `${rest} ${weekday}`;
  }
  return formatted;
}

function addDays(date: Date | string, delta: number): Date {
  const next = new Date(toValidDate(date));
  next.setDate(next.getDate() + delta);
  return next;
}

function shiftPeriod(date: Date | string, view: "day" | "week" | "month", delta: number): Date {
  const next = new Date(toValidDate(date));
  if (view === "month") {
    next.setDate(1);
    next.setMonth(next.getMonth() + delta);
    return next;
  }
  next.setDate(next.getDate() + delta * (view === "week" ? 7 : 1));
  return next;
}

function weekRangeIso(date: Date): { start: string; end: string } {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const mondayOffset = (base.getDay() + 6) % 7;
  const start = new Date(base);
  start.setDate(base.getDate() - mondayOffset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: toIsoDay(start), end: toIsoDay(end) };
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
  canSwitchRole = false,
  onSelectRole,
  practitionerName,
  bookings = [],
  selectedDate: controlledDate,
  onChangeDate,
  onSelectDateIso,
  viewMode: controlledView,
  onChangeViewMode,
  activeSection: controlledSection,
  onChangeSection,
  searchQuery: controlledSearch,
  onSearchChange,
  onSearchSubmit,
  onCreatePatient,
  onCreateAppointment,
  onLocalityAvailability,
  onLogout,
  onSelectBooking,
}) => {
  const [internalRole, setInternalRole] = useState<MobileWorkspaceRole>(role);
  const [internalDate, setInternalDate] = useState<Date>(() => toValidDate(controlledDate));
  const [internalView, setInternalView] = useState<"day" | "week" | "month">(controlledView ?? "day");
  const [internalSection, setInternalSection] = useState<"agenda" | "patients" | "availability" | "billing">(
    controlledSection ?? "agenda"
  );
  const [internalSearch, setInternalSearch] = useState<string>(controlledSearch ?? "");

  const currentRole: MobileWorkspaceRole = canSwitchRole && !onSelectRole ? internalRole : role;
  const currentDate = controlledDate !== undefined ? toValidDate(controlledDate) : internalDate;
  const currentDateIso = toIsoDay(currentDate);
  const currentView = controlledView ?? internalView;
  const currentSection = controlledSection ?? internalSection;
  const currentSearch = controlledSearch ?? internalSearch;

  const activeRoleLabel = useMemo(() => {
    if (practitionerName) return practitionerName;
    if (currentRole === "admin") return "Admin";
    if (currentRole === "peggy") return "Praticienne Peggy";
    if (currentRole === "lucie") return "Praticienne Lucie";
    return "Praticienne Sophie";
  }, [currentRole, practitionerName]);

  const setDateSafe = (d: Date) => {
    const valid = toValidDate(d);
    setInternalDate(valid);
    onChangeDate?.(valid);
    onSelectDateIso?.(toIsoDay(valid));
  };

  const setRoleSafe = (nextRole: MobileWorkspaceRole) => {
    if (!canSwitchRole) return;
    setInternalRole(nextRole);
    onSelectRole?.(nextRole);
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
    const week = weekRangeIso(currentDate);
    const monthPrefix = currentDateIso.slice(0, 7);

    return bookings
      .filter((b) => {
        const matchesRole =
          currentRole === "admin" ||
          !b.practitioner ||
          b.practitioner.toLowerCase() === currentRole.toLowerCase();
        const matchesSearch =
          !q ||
          b.title.toLowerCase().includes(q) ||
          (b.subtitle && b.subtitle.toLowerCase().includes(q));
        const matchesPeriod =
          !b.date ||
          (currentView === "day"
            ? b.date === currentDateIso
            : currentView === "week"
              ? b.date >= week.start && b.date <= week.end
              : b.date.startsWith(monthPrefix));
        return matchesRole && matchesSearch && matchesPeriod;
      })
      .sort((a, b) => {
        const dateCmp = (a.date ?? "").localeCompare(b.date ?? "");
        if (dateCmp !== 0) return dateCmp;
        if (Boolean(a.isAllDay) !== Boolean(b.isAllDay)) return a.isAllDay ? -1 : 1;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [bookings, currentRole, currentSearch, currentDate, currentDateIso, currentView]);

  const periodHeading = useMemo(() => {
    if (currentView === "month") {
      return currentDate.toLocaleDateString("fr-BE", { month: "long", year: "numeric" });
    }
    if (currentView === "week") {
      const { start, end } = weekRangeIso(currentDate);
      return `Semaine du ${formatDateFr(start)} au ${formatDateFr(end)}`;
    }
    return formatLongDayFr(currentDate);
  }, [currentDate, currentView]);

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden bg-[#f7f7f5] text-[#1f2924] pb-10">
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

        {canSwitchRole && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: "admin", label: "Vue Admin" },
                { id: "sophie", label: "Vue Sophie" },
                { id: "peggy", label: "Vue Peggy" },
                { id: "lucie", label: "Vue Lucie" },
              ] as const
            ).map((item) => {
              const active = currentRole === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoleSafe(item.id)}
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
        )}

        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit?.(currentSearch);
          }}
        >
          <input
            type="text"
            value={currentSearch}
            onChange={(e) => setSearchSafe(e.target.value)}
            placeholder="Nom, prénom ou naissance"
            className="flex-1 rounded-lg bg-[#e7eff7] px-3.5 py-2.5 text-sm text-[#1f2924] placeholder:text-[#6b7785] focus:outline-none focus:ring-2 focus:ring-[#2f523b]/40"
          />
          <button
            type="submit"
            aria-label="Rechercher"
            className="rounded-lg bg-[#e7efe9] px-3.5 py-2.5 text-sm font-medium text-[#1f2924]"
          >
            🔍
          </button>
        </form>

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
            onClick={() => setDateSafe(shiftPeriod(currentDate, currentView, -1))}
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
            onClick={() => setDateSafe(shiftPeriod(currentDate, currentView, 1))}
            aria-label="Jour suivant"
            className="rounded-lg bg-[#e7efe9] px-3 py-2 text-sm font-medium text-[#1f2924]"
          >
            &gt;
          </button>
          <label className="relative flex-1 rounded-lg bg-[#f2f4f2] border border-black/15 px-3 py-2 text-sm font-medium text-[#1f2924] text-center cursor-pointer">
            <span>{formatDateFr(currentDate)} ⌄</span>
            <input
              type="date"
              aria-label="Choisir une date"
              value={currentDateIso}
              onChange={(e) => {
                if (e.target.value) setDateSafe(toValidDate(e.target.value));
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>
      </div>

      <div className="bg-white px-4 pt-4 pb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[22px] font-semibold text-[#181818]">
            {periodHeading}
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
                    <div className="w-14 shrink-0 text-[13px] leading-tight text-[#5a5e5c] tabular-nums whitespace-nowrap">
                      {item.isAllDay ? (
                        <div>Journée</div>
                      ) : (
                        <>
                          <div>{item.startTime}</div>
                          <div className="mt-1">{item.endTime}</div>
                        </>
                      )}
                    </div>

                    <div
                      className={`w-[2px] shrink-0 rounded-full ${
                        item.isOff ? "bg-[#9ca3af]" : "bg-[#66bb8a]"
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium text-[#1e1e1e] truncate">
                        {item.title}
                      </div>
                      {(item.subtitle || (currentView !== "day" && item.date)) && (
                        <div className="text-[14px] text-[#7a7d7b] truncate mt-0.5">
                          {[
                            currentView !== "day" && item.date ? formatDateFr(item.date) : "",
                            item.subtitle ?? "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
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
