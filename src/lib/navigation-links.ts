/** Browser-safe route links to a patient address for Google Maps and Waze. */
export function navigationLinks(address: string) {
  const q = encodeURIComponent(address.trim());
  return { googleMaps: `https://www.google.com/maps/search/?api=1&query=${q}`, waze: `https://waze.com/ul?q=${q}&navigate=yes` };
}
