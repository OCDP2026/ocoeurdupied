export function bookingDatePage<T extends { date: string; weekday: number }>(dates: T[], today: string, page: number) {
  const from = Date.parse(`${today}T12:00:00Z`) + page * 7 * 86400000;
  const until = from + 7 * 86400000;
  return dates.filter(d => d.weekday !== 0 && Date.parse(`${d.date}T12:00:00Z`) >= from && Date.parse(`${d.date}T12:00:00Z`) < until);
}