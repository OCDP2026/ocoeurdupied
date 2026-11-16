import { describe, expect, it } from 'vitest';
import { navigationLinks } from './navigation-links';
describe('navigationLinks', () => {
  it('opens Google Maps and Waze on the patient address', () => {
    const l = navigationLinks('Rue X 2, 1860 Meise');
    expect(l.googleMaps).toBe('https://www.google.com/maps/dir/?api=1&destination=Rue%20X%202%2C%201860%20Meise');
    expect(l.waze).toBe('https://waze.com/ul?q=Rue%20X%202%2C%201860%20Meise&navigate=yes');
  });
});
