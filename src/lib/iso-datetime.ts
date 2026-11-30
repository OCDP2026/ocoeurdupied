import { z } from 'zod';
import { normalizeIsoDatetime } from './user-error-message';

/**
 * Accepts every date-time shape the app receives (Google "+01:00", database "+00",
 * space separator, "Z") and normalises it to an ISO UTC string, so a cancellation or
 * move is never rejected because of how a stored time happens to be written.
 */
export const isoDateTimeInput = z.string().min(1).max(60).transform((value, ctx) => {
  const normalized = normalizeIsoDatetime(value);
  if (!normalized) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'La date et l’heure du rendez-vous sont invalides.' });
    return z.NEVER;
  }
  return normalized;
});
