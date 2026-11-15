export async function firstAvailable<T extends { start: number }>(days: string[], after: number, load: (day: string) => Promise<T[]>) {
  for (const day of days) {
    const choices = (await load(day)).filter(c => c.start > after).sort((a,b) => a.start-b.start);
    if (choices[0]) return { date: day, choice: choices[0] };
  }
  return null;
}