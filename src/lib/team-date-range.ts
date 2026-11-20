import { upcomingDates } from './booking-rules';

export function teamDateRange(from: number) {
  return upcomingDates(from, 366).filter(d => d.weekday !== 0);
}