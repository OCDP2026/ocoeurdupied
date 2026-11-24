import React, { useEffect, useMemo, useState } from "react";

export type OcdpPractitioner = "peggy" | "lucie" | "sophie";

export interface OcdpAppointment {
  id: string;
  patientId?: string;
  patientName: string;
  birthDate?: string;
  postalCodeOrPlace?: string;
  address: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  practitioner: OcdpPractitioner;
  careType?: string;
  isOff?: boolean;
}

export type OcdpSheetAction =
  | "dossier"
  | "anamnese"
  | "bilan"
  | "facturation";

export interface OcdpMobileWorkspaceProps {
  appointments: OcdpAppointment[];
  defaultPractitioner?: OcdpPractitioner;
  initialDate?: string;
  onCreateAppointment: (date: string, practitioner: OcdpPractitioner) => void;
  onMoveOrEditAppointment?: (payload: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    practitioner: OcdpPractitioner;
  }) => Promise<void> | void;
  onCancelAppointment?: (payload: {
    id: string;
    reason: string;
  }) => Promise<void> | void;
  onOpenSection: (
    section: OcdpSheetAction,
    appointment: OcdpAppointment
  ) => void;
  secondaryToolsContent?: React.ReactNode;
}

const PRACTITIONER_NAMES: Record<OcdpPractitioner, string> = {
  peggy: "Peggy",
  lucie: "Lucie",
  sophie: "Sophie",
};

const getTodayIso = () => new Date().toISOString().slice(0, 10);

export const OcdpMobileWorkspace: React.FC<OcdpMobileWorkspaceProps> = ({
  appointments,
  defaultPractitioner = "peggy",
  initialDate,
  onCreateAppointment,
  onMoveOrEditAppointment,
  onCancelAppointment,
  onOpenSection,
  secondaryToolsContent,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate ?? getTodayIso()
  );
  const [selectedPractitioner, setSelectedPractitioner] =
    useState<OcdpPractitioner>(defaultPractitioner);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<
    string | null
  >(null);
  const [sheetMode, setSheetMode] = useState<"view" | "edit" | "cancel">("view");
  const [showSecondary, setShowSecondary] = useState(false);

  // Toujours relire le rendez-vous à jour depuis la liste (pas de copie figée)
  const activeAppointment = useMemo(
    () =>
      appointments.find((item) => item.id === selectedAppointmentId) ?? null,
    [appointments, selectedAppointmentId]
  );

  const [editDate, setEditDate] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editPractitioner, setEditPractitioner] =
    useState<OcdpPractitioner>("peggy");
  const [cancelReason, setCancelReason] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!activeAppointment) return;
    setSheetMode("view");
    setEditDate(activeAppointment.date);
    setEditStart(activeAppointment.startTime);
    setEditEnd(activeAppointment.endTime);
    setEditPractitioner(activeAppointment.practitioner);
    setCancelReason("");
    setFeedbackError(null);
  }, [activeAppointment]);

  useEffect(() => {
    if (!selectedAppointmentId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedAppointmentId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedAppointmentId]);

  const dayAppointments = useMemo(() => {
    return appointments
      .filter(
        (appt) =>
          appt.date === selectedDate &&
          (selectedPractitioner === "sophie" ||
            appt.practitioner === selectedPractitioner)
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [appointments, selectedDate, selectedPractitioner]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppointment) return;
    setFeedbackError(null);

    if (!editDate || !editStart || !editEnd) {
      setFeedbackError("Complétez la date et les heures.");
      return;
    }
    if (editEnd <= editStart) {
      setFeedbackError("L'heure de fin doit être après l'heure de début.");
      return;
    }

    try {
      setIsSaving(true);
      await onMoveOrEditAppointment?.({
        id: activeAppointment.id,
        date: editDate,
        startTime: editStart,
        endTime: editEnd,
        practitioner: editPractitioner,
      });
      setSheetMode("view");
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "Erreur lors de la modification."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
