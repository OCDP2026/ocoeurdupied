export const DOCUMENT_PAYMENT_TERMS = 'À réception';
export const FINANCIAL_LINK_EXPIRES_AUTOMATICALLY = false;
export function whatsappNumber(value: string) {
  const digits = value.replace(/\D/g, '').replace(/^00/, '');
  return digits.startsWith('0') ? `32${digits.slice(1)}` : digits;
}
export function dailyArchiveKey(bookingId: string, date: string) { return `${bookingId}:${date}`; }
export function whatsappDocumentUrl(number: string, label: string, docNumber: string, url: string) {
  const text = `Bonjour, voici votre ${label} ${docNumber} d’Ô Cœur du Pied : ${url}\nMerci de votre confiance, au plaisir de prendre soin de vous.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
