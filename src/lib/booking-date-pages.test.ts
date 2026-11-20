import { expect, it } from 'vitest';
import { bookingDatePage } from './booking-date-pages';
const dates = Array.from({length:21}, (_,i)=> {
  const d=new Date(Date.UTC(2026,10,20+i));
  return {date:d.toISOString().slice(0,10),weekday:d.getUTCDay()};
});
it('limite les premières dates aux sept prochains jours', () => {
  expect(bookingDatePage(dates,'2026-11-20',0).map(d=>d.date)).toEqual(['2026-11-20','2026-11-21','2026-11-23','2026-11-24','2026-11-25','2026-11-26']);
});
it('autres dates passe aux sept jours suivants', () => {
  expect(bookingDatePage(dates,'2026-11-20',1).map(d=>d.date)).toEqual(['2026-11-27','2026-11-28','2026-11-30','2026-12-01','2026-12-02','2026-12-03']);
});
it('ne présente aucun dimanche dans aucune période', () => {
  expect([0,1,2].flatMap(p=>bookingDatePage(dates,'2026-11-20',p)).some(d=>d.weekday===0)).toBe(false);
});