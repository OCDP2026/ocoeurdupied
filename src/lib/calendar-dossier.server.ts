import {calendarPatientFields,type CalendarPatient} from './calendar-patient';
export async function calendarDossierFields(bookingId:string,patient:CalendarPatient) {
  const {patientDriveFolderUrl}=await import('./clinical-drive.server');
  const dossierUrl=await patientDriveFolderUrl({nom:patient.lastName,prenom:patient.firstName,naissance:patient.birthDate});
  return calendarPatientFields({...patient,dossierUrl,bookingId});
}