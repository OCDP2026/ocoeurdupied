import { expect,it } from 'vitest';
import { inBrusselsPeriod,periodSchema } from './team-period';
it('inclut le début et la fin de la période en Belgique',()=>{expect(inBrusselsPeriod('2026-11-13T23:00:00Z','2026-11-14','2026-11-14')).toBe(true);expect(inBrusselsPeriod('2026-11-14T22:59:59Z','2026-11-14','2026-11-14')).toBe(true);expect(inBrusselsPeriod('2026-11-14T23:00:00Z','2026-11-14','2026-11-14')).toBe(false);});
it('refuse une période inversée',()=>expect(periodSchema.safeParse({from:'2026-11-15',until:'2026-11-14'}).success).toBe(false));