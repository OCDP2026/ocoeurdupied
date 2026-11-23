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

export const htmlToText = (html: string) =>
  html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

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
  const when = t.match(/(\d{2})\/(\d{2})\/(\d{4}),\s*(\d{2}):(\d{2})/);
  const birth = pick(t, /Date de naissance\s*:\s*(\d{2}\/\d{2}\/\d{4})/i).split('/');
  const name = pick(t, /\bNom\s*:\s*(.+?)\s+Date de naissance/i);
  if (!when || birth.length !== 3 || !name) return null;
  const parts = name.split(/\s+/);
  const prat = pick(t, /Praticien\s*:\s*(.+?),/i).toLowerCase();
  const message = pick(t, /Message du patient\s*(.*?)\s*Gérer le rendez-vous/i);
  return {
    startsLocal: `${when[3]}-${when[2]}-${when[1]}T${when[4]}:${when[5]}`,
    practitioner: prat.includes('peggy') ? 'Peggy' : prat.includes('lucie') ? 'Lucie' : prat.includes('sophie') ? 'Sophie' : null,
    motif: pick(t, /Motif de la visite\s*:\s*(.+?)\s+Données patient/i),
    firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') || (parts[0] ?? ''),
    birthDate: `${birth[2]}-${birth[1]}-${birth[0]}`,
    phone: pick(t, /Numéro de téléphone\s*:\s*(\+?[\d ]{8,})/i).replace(/\s/g, ''),
    email: pick(t, /Email\s*:\s*(\S+@\S+)/i),
    message,
    address: extractAddress(message),
  };
}
