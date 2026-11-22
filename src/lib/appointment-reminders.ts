export type AppointmentReminder = { id: string; start: string; patient: string; location: string; practitioner: string };
export function dueReminders(rows: AppointmentReminder[], now: number, minutes: number) {
  return rows.filter(row => {
    const remaining = Date.parse(row.start) - now;
    return remaining > 0 && remaining <= minutes * 60000;
  }).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}