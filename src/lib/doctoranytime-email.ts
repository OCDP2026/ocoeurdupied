// Browser-safe parser for Doctoranytime practitioner confirmation e-mails.
export type DoctoranytimeBooking = {
  startsLocal: string; // "2026-11-24T09:00"
  practitioner: 'Peggy' | 'Lucie' | 'Sophie' | null;
  motif: string;
  firstName: string; lastName: string;
  birthDate: string; // YYYY-MM-DD
  phone: string; email: string;
  message: string;
  address: { street: string; cp: string; commune: string } | null;
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&plus;/gi, '+')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/\u00A0/g, ' ');
}

export function normalizeDoctoranytimePhone(raw: string): string {
  const cleaned = decodeHtmlEntities(raw).trim().replace(/^(\+\d{1,3})\s*\(0\)\s*/, '$1');
  const leadPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 8) return '';
  return leadPlus ? `+${digits}` : digits;
}

export function missingContactPatch(
  record: { tel?: string | null | undefined; email?: string | null | undefined } | null | undefined,
  contact: { phone?: string | null | undefined; email?: string | null | undefined },
): { tel?: string; email?: string } | null {
  const patch: { tel?: string; email?: string } = {};
  if (!record?.tel?.trim() && contact.phone?.trim()) patch.tel = contact.phone.trim();
  if (!record?.email?.trim() && contact.email?.trim()) patch.email = contact.email.trim();
  return Object.keys(patch).length ? patch : null;
}

export const htmlToText = (html: string) =>
  decodeHtmlEntities(
    html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '),
  ).replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const pick = (t: string, re: RegExp) => (t.match(re)?.[1] ?? '').trim();

/** Extracts a Belgian postal address from free text (street + number, 4-digit postcode). */
export function extractAddress(message: string): DoctoranytimeBooking['address'] {
  const m = message.match(/([A-Za-zÀ-ÿ'’.\- ]{3,}?\s\d{1,4}[A-Za-z]?(?:\s?(?:bte|bt|boîte|bus)\s?\w+)?)(?:[\s,;-]+|\s+à\s+)(?:B-?)?(\d{4})\s+([A-Za-zÀ-ÿ'’\- ]{2,40})/i);
  if (!m) return null;
  return { street: m[1]!.trim().replace(/^(adresse\s*:?\s*)/i, ''), cp: m[2]!, commune: m[3]!.trim().split(/\s{2,}|\n/)[0]!.trim() };
}

export function parseDoctoranytimeEmail(html: string): DoctoranytimeBooking | null {
  const t = htmlToText(html).replace(/\n/g, ' ');
  if (!/Données patient/i.test(t)) return null;
  const when = t.match(/(\d{2})[\/.-](\d{2})[\/.-](\d{4}),?\s*(\d{2}):(\d{2})/);
  const birthMatch = t.match(/Date de naissance\s*:\s*(\d{2})[\/.-](\d{2})[\/.-](\d{4})/i);
  const name = pick(t, /\bNom\s*:\s*(.+?)\s+Date de naissance/i);
  if (!when || !birthMatch || !name) return null;
  const parts = name.split(/\s+/);
  const prat = pick(t, /Praticien\s*:\s*(.+?),/i).toLowerCase();
  const message = pick(t, /Message du patient\s*(.*?)\s*Gérer le rendez-vous/i);
  const phoneRaw =
    pick(t, /(?:Numéro de\s+)?(?:téléphone(?:\s+mobile)?|tél\.?|gsm|mobile|phone)\s*:\s*([+\d][\d\s./()-]{6,24})/i) ||
    pick(html, /href=["']tel:([^"']+)["']/i);
  const emailRaw =
    pick(t, /(?:Email|E-mail|Adresse\s+e-?mail|Mail)\s*:\s*([^\s<>,;]+@[^\s<>,;]+)/i) ||
    pick(html, /href=["']mailto:([^"'?]+)["']/i);
  return {
    startsLocal: `${when[3]}-${when[2]}-${when[1]}T${when[4]}:${when[5]}`,
    practitioner: prat.includes('peggy') ? 'Peggy' : prat.includes('lucie') ? 'Lucie' : prat.includes('sophie') ? 'Sophie' : null,
    motif: pick(t, /Motif de la visite\s*:\s*(.+?)\s+Données patient/i),
    firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') || (parts[0] ?? ''),
    birthDate: `${birthMatch[3]}-${birthMatch[2]}-${birthMatch[1]}`,
    phone: normalizeDoctoranytimePhone(phoneRaw),
    email: decodeHtmlEntities(emailRaw).replace(/[.,;]+$/, '').trim(),
    message,
    address: extractAddress(message),
  };
}
