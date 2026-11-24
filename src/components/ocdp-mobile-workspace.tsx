import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AgendaViewMode = "day" | "week" | "month";
export type PractitionerRole = "admin" | "sophie" | "peggy" | "lucie";

export interface AgendaItem {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  title: string;
  location?: string;
  practitioner?: string;
  isUnavailable?: boolean;
  isAllDay?: boolean;
  bookingId?: string;
  externalId?: string;
}

export interface OcdpTeamWorkspaceMobileProps {
  role?: PractitionerRole;
  canSwitchRole?: boolean;
  selectedDate?: string;
  items?: AgendaItem[];
  onSelectDate?: (date: string) => void;
  onSelectRole?: (role: PractitionerRole) => void;
  onSelectItem?: (item: AgendaItem) => void;
  onCreateAppointment?: () => void;
  onOpenDossiers?: () => void;
  onOpenAvailability?: () => void;
  onOpenBilling?: () => void;
  children?: React.ReactNode;
}

const WEEKDAYS_FR = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const ROLE_TABS = [
  { id: "admin", label: "Vue Admin" },
  { id: "sophie", label: "Vue Sophie" },
  { id: "peggy", label: "Vue Peggy" },
  { id: "lucie", label: "Vue Lucie" },
] as const;
const VIEW_MODES = [
  { id: "day", label: "Jour" },
  { id: "week", label: "Semaine" },
  { id: "month", label: "Mois" },
] as const;

function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const parts = iso.split("-").map(Number);
  return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
}

function addDays(iso: string, delta: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + delta);
  return toIsoDate(dt);
}

function getMondayOfWeek(iso: string): string {
  const dt = parseIsoDate(iso);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toIsoDate(dt);
}

function formatFrenchLongDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat("fr-BE", {
    day: "numeric",
    month: "long",
    weekday: "long",
  }).format(dt);
}

export const OcdpTeamWorkspaceMobile: React.FC<OcdpTeamWorkspaceMobileProps> = ({
  role = "admin",
  canSwitchRole = false,
  selectedDate,
  items = [],
  onSelectDate,
  onSelectRole,
  onSelectItem,
  onCreateAppointment,
  onOpenDossiers,
  onOpenAvailability,
  onOpenBilling,
  children,
}) => {
  const [viewMode, setViewMode] = useState<AgendaViewMode>("day");
  const [internalDate, setInternalDate] = useState<string>(
    selectedDate || toIsoDate(new Date())
  );
  const [activeRole, setActiveRole] = useState<PractitionerRole>(role);

  const currentDate = selectedDate || internalDate;
  const displayedRole = onSelectRole ? role : activeRole;

  const setDate = (next: string) => {
    setInternalDate(next);
    onSelectDate?.(next);
  };

  const handleRoleChange = (nextRole: PractitionerRole) => {
    if (!canSwitchRole) return;
    setActiveRole(nextRole);
    onSelectRole?.(nextRole);
  };

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (displayedRole === "admin") return true;
        if (!item.practitioner) return true;
        return item.practitioner.toLowerCase() === displayedRole;
      })
      .sort((a, b) => {
        if (a.isAllDay && !b.isAllDay) return -1;
        if (!a.isAllDay && b.isAllDay) return 1;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [items, displayedRole]);

  const dayItems = useMemo(
    () => filteredItems.filter((item) => item.date === currentDate),
    [filteredItems, currentDate]
  );

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(currentDate);
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDays(monday, idx);
      const dt = parseIsoDate(iso);
      return {
        iso,
        label: `${WEEKDAYS_FR[idx] ?? ""} ${dt.getDate()}`,
        count: filteredItems.filter((it) => it.date === iso).length,
      };
    });
  }, [currentDate, filteredItems]);

  const monthDays = useMemo(() => {
    const dt = parseIsoDate(currentDate);
    const year = dt.getFullYear();
    const month = dt.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startMonday = getMondayOfWeek(toIsoDate(firstOfMonth));
    return Array.from({ length: 35 }, (_, idx) => {
      const iso = addDays(startMonday, idx);
      const dObj = parseIsoDate(iso);
      return {
        iso,
        dayNumber: dObj.getDate(),
        inMonth: dObj.getMonth() === month,
        count: filteredItems.filter((it) => it.date === iso).length,
      };
    });
  }, [currentDate, filteredItems]);

  const stepPeriod = (direction: -1 | 1) => {
    if (viewMode === "day") {
      setDate(addDays(currentDate, direction));
    } else if (viewMode === "week") {
      setDate(addDays(currentDate, direction * 7));
    } else {
      const dt = parseIsoDate(currentDate);
      dt.setMonth(dt.getMonth() + direction);
      setDate(toIsoDate(dt));
    }
  };

  return (
    <section className="grid gap-4 rounded-lg border border-border bg-card p-3 sm:p-4 text-card-foreground" aria-label="Vue mobile de l’agenda">
      {canSwitchRole && (
        <div className="flex flex-wrap items-center gap-2">
          {ROLE_TABS.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              variant={displayedRole === tab.id ? "medical" : "medicalOutline"}
              aria-pressed={displayedRole === tab.id}
              onClick={() => handleRoleChange(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Button type="button" variant="medicalOutline" className="action-create-appointment min-h-12" onClick={onCreateAppointment}>
          + Nouveau RDV
        </Button>
        <Button type="button" variant="medicalOutline" className="action-create-patient min-h-12" onClick={onOpenDossiers}>
          Patients
        </Button>
        <Button type="button" variant="medicalOutline" className="min-h-12" onClick={onOpenAvailability}>
          Disponibilités
        </Button>
        <Button type="button" variant="medicalOutline" className="action-bilan min-h-12" onClick={onOpenBilling}>
          Facturation
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-2.5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode d’affichage">
          {VIEW_MODES.map((mode) => (
            <Button
              key={mode.id}
              type="button"
              size="sm"
              variant={viewMode === mode.id ? "medical" : "medicalOutline"}
              aria-pressed={viewMode === mode.id}
              onClick={() => setViewMode(mode.id)}
            >
              {mode.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="medicalOutline" size="icon" aria-label="Période précédente" onClick={() => stepPeriod(-1)}>
            <ChevronLeft />
          </Button>
          <Button type="button" variant="medicalOutline" size="sm" onClick={() => setDate(toIsoDate(new Date()))}>
            Aujourd’hui
          </Button>
          <Button type="button" variant="medicalOutline" size="icon" aria-label="Période suivante" onClick={() => stepPeriod(1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>

      <p className="text-sm font-semibold capitalize">{formatFrenchLongDate(currentDate)}</p>

      {viewMode === "week" && (
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((day) => (
            <Button
              key={day.iso}
              type="button"
              size="sm"
              variant={day.iso === currentDate ? "medical" : "medicalOutline"}
              className="h-auto flex-col gap-0.5 px-1 py-2 text-xs"
              onClick={() => setDate(day.iso)}
            >
              <span>{day.label}</span>
              <span className="text-[11px] opacity-80">{day.count}</span>
            </Button>
          ))}
        </div>
      )}

      {viewMode === "month" && (
        <div className="grid gap-1">
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {WEEKDAYS_FR.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((day) => (
              <Button
                key={day.iso}
                type="button"
                size="sm"
                variant={day.iso === currentDate ? "medical" : "ghost"}
                className={`h-auto flex-col gap-0.5 px-1 py-2 text-xs ${day.inMonth ? "" : "opacity-45"}`}
                onClick={() => {
                  setDate(day.iso);
                  setViewMode("day");
                }}
              >
                <span>{day.dayNumber}</span>
                {day.count > 0 && <span className="text-[11px] font-semibold">{day.count}</span>}
              </Button>
            ))}
          </div>
        </div>
      )}

      {viewMode !== "month" && (
        <ul className="grid gap-2">
          {dayItems.length === 0 ? (
            <li className="rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground">
              Aucun rendez-vous ni indisponibilité sur cette journée.
            </li>
          ) : (
            dayItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectItem?.(item)}
                  className="planning-window flex w-full flex-wrap items-center justify-between gap-2 border border-border text-left"
                  data-kind={item.isUnavailable ? "indisponible" : item.location === "Domicile" ? "domicile" : "cabinet"}
                >
                  <span className="grid gap-0.5">
                    <span className="text-sm font-semibold">{item.title}</span>
                    <span className="text-xs opacity-85">
                      {item.isAllDay ? "Journée entière" : `${item.startTime} – ${item.endTime}`}
                      {item.location ? ` · ${item.location}` : ""}
                    </span>
                  </span>
                  {item.practitioner && (
                    <span className="planning-person text-xs" data-person={item.practitioner.toLowerCase()}>
                      {item.practitioner}
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      {children}
    </section>
  );
};
