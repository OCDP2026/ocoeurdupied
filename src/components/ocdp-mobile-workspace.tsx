import React, { useMemo, useState } from "react";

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
}

export interface OcdpTeamWorkspaceMobileProps {
  role?: PractitionerRole;
  selectedDate?: string;
  items?: AgendaItem[];
  onSelectDate?: (date: string) => void;
  onSelectRole?: (role: PractitionerRole) => void;
  onCreateAppointment?: () => void;
  onOpenDossiers?: () => void;
  onOpenAvailability?: () => void;
  onOpenBilling?: () => void;
  children?: React.ReactNode;
}

const WEEKDAYS_FR = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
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
  selectedDate,
  items = [],
  onSelectDate,
  onSelectRole,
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

  const setDate = (next: string) => {
    setInternalDate(next);
    onSelectDate?.(next);
  };

  const handleRoleChange = (nextRole: PractitionerRole) => {
    setActiveRole(nextRole);
    onSelectRole?.(nextRole);
  };

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => !item.isAllDay)
      .filter((item) => {
        if (activeRole === "admin") return true;
        if (!item.practitioner) return true;
        return item.practitioner.toLowerCase() === activeRole;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [items, activeRole]);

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
        label: `${WEEKDAYS_FR[idx]} ${dt.getDate()}`,
      };
    });
  }, [currentDate]);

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
    <div className="w-full max-w-3xl mx-auto space-y-4 p-3 sm:p-4 bg-white text-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "admin", label: "Vue Admin" },
            { id: "sophie", label: "Vue Sophie" },
            { id: "peggy", label: "Vue Peggy" },
            { id: "lucie", label: "Vue Lucie" },
          ] as const
        ).map((tab) => {
          const active = activeRole === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleRoleChange(tab.id)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium border transition ${
                active
                  ? "bg-slate-700 text-white border-slate-700"
                  : "bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={onCreateAppointment}
          className="px-3 py-2 rounded-md text-sm font-medium bg-amber-50 hover:bg-amber-100 border border-amber-200 text-slate-900"
        >
          + Nouveau RDV
        </button>
        <button
          type="button"
          onClick={onOpenDossiers}
          className="px-3 py-2 rounded-md text-sm font-medium bg-sky-50 hover:bg-sky-100 border border-sky-200 text-slate-900"
        >
          Patients
        </button>
        <button
          type="button"
          onClick={onOpenAvailability}
          className="px-3 py-2 rounded-md text-sm font-medium bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-slate-900"
        >
          Disponibilités
        </button>
        <button
          type="button"
          onClick={onOpenBilling}
          className="px-3 py-2 rounded-md text-sm font-medium bg-rose-50 hover:bg-rose-100 border border-rose-200 text-slate-900"
        >
          Facturation
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-200 py-2.5">
        <div className="inline-flex rounded-md overflow-hidden border border-slate-300">
          {(
            [
              { id: "day", label: "Jour" },
