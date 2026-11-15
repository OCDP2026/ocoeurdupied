export const DOCUMENT_PAYMENT_TERMS = 'À réception';
export const FINANCIAL_LINK_EXPIRES_AUTOMATICALLY = false;
export function whatsappNumber(value: string) {
  const digits = value.replace(/\D/g, '').replace(/^00/, '');
  return digits.startsWith('0') ? `32${digits.slice(1)}` : digits;
}
export function dailyArchiveKey(bookingId: string, date: string) { return `${bookingId}:${date}`; }