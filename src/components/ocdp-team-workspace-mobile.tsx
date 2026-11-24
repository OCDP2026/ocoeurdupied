import React from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  OcdpMobileWorkspace,
  type OcdpAppointment,
  type OcdpPractitioner,
  type OcdpSheetAction,
} from "./ocdp-mobile-workspace";

interface OcdpTeamWorkspaceMobileProps {
  appointments: OcdpAppointment[];
  defaultPractitioner?: OcdpPractitioner;
  onSelectCreateTab: (date: string, practitioner: OcdpPractitioner) => void;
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
  onOpenPatientQuickActions?: (appointment: OcdpAppointment) => void;
  onOpenPodiatricAssessment?: (appointment: OcdpAppointment) => void;
  onOpenBillingTab?: (appointment: OcdpAppointment) => void;
  secondaryToolsContent?: React.ReactNode;
}

export const OcdpTeamWorkspaceMobile: React.FC<
  OcdpTeamWorkspaceMobileProps
> = ({
  appointments,
  defaultPractitioner = "peggy",
  onSelectCreateTab,
  onMoveOrEditAppointment,
  onCancelAppointment,
  onOpenPatientQuickActions,
  onOpenPodiatricAssessment,
  onOpenBillingTab,
  secondaryToolsContent,
}) => {
  const navigate = useNavigate();

  const handleOpenSection = (
    section: OcdpSheetAction,
    appointment: OcdpAppointment
  ) => {
    switch (section) {
      case "anamnese":
        navigate({
          to: "/anamnese/$bookingId",
          params: { bookingId: appointment.id },
        });
        break;
      case "dossier":
        if (onOpenPatientQuickActions) {
          onOpenPatientQuickActions(appointment);
        } else if (appointment.patientId) {
          navigate({ to: `/patients/${appointment.patientId}` as never });
        }
        break;
      case "bilan":
        if (onOpenPodiatricAssessment) {
          onOpenPodiatricAssessment(appointment);
        } else {
          navigate({
            to: "/anamnese/$bookingId",
            params: { bookingId: appointment.id },
          });
        }
        break;
      case "facturation":
        if (onOpenBillingTab) {
          onOpenBillingTab(appointment);
        } else {
          navigate({ to: "/facturation" as never });
        }
        break;
    }
  };

  return (
    <OcdpMobileWorkspace
      appointments={appointments}
      defaultPractitioner={defaultPractitioner}
      onCreateAppointment={onSelectCreateTab}
      onMoveOrEditAppointment={onMoveOrEditAppointment}
      onCancelAppointment={onCancelAppointment}
      onOpenSection={handleOpenSection}
      secondaryToolsContent={secondaryToolsContent}
    />
  );
};
