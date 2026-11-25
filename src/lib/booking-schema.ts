import { isPhoneOnlyPostalCode } from "./postal-zones";
import { z } from "zod";
import { canSearchAvailability } from './booking-flow';
import {
  consultationReasons,
  patientPractitioners,
  referralOptions,
  type PractitionerId,
} from "./booking-rules";

export const patientPractitionerIds = patientPractitioners.map((p) => p.id) as [
  PractitionerId,
  ...PractitionerId[],
];
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const reasonIds = consultationReasons.map((r) => r.id) as [string, ...string[]];

export const bookingSchema = z
  .object({
    acceptTerms: z.literal(true),
    practitioner: z.enum(patientPractitionerIds),
    location: z.enum(["cabinet", "domicile"]),
    reasons: z.array(z.enum(reasonIds)).min(1).max(consultationReasons.length),
    reasonOther: z.string().trim().max(300).optional(),
    date: dateSchema,
    start: z.number().int(),
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    birthDate: dateSchema,
    // Adresse demandée uniquement pour un soin à domicile.
    street: z.string().trim().max(200).optional().default(""),
    postalCode: z.string().trim().max(4).optional().default(""),
    city: z.string().trim().max(100).optional().default(""),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9 ()./-]{8,20}$/),
    email: z.string().trim().email().max(255),
    referral: z.union([z.enum(referralOptions), z.literal("")]).optional().default(""),
    referralOther: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((d) => !d.reasons.includes("autre") || (d.reasonOther?.length ?? 0) > 1, {
    message: "Précisez brièvement le motif",
    path: ["reasonOther"],
  })
  .refine(
    (d) =>
      canSearchAvailability(d.location,d),
    { message: "Adresse complète nécessaire", path: ["street"] },
  )
  .refine((d) => d.location !== "domicile" || !isPhoneOnlyPostalCode(d.postalCode), {
    message: "Pour ce code postal, merci d'appeler le 0476 79 43 09",
    path: ["postalCode"],
  })
  .refine((d) => d.birthDate < new Date().toISOString().slice(0, 10), { path: ["birthDate"] });

export function missingBookingFields(input: {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  birthDate: string;
  location: "cabinet" | "domicile";
  street: string;
  postalCode: string;
  city: string;
  reasons: string[];
  reasonOther: string;
  acceptTerms: boolean;
  date: string | null;
  start: number | null;
  practitioner: PractitionerId | null;
}): string[] {
  const missing: string[] = [];
  if (!input.date || input.start === null || !input.practitioner) missing.push("Date, heure et praticienne");
  if (!input.firstName.trim()) missing.push("Prénom");
  if (!input.lastName.trim()) missing.push("Nom");
  if (!/^[+0-9 ()./-]{8,20}$/.test(input.phone.trim())) missing.push("Téléphone (numéro valide)");
  if (!z.string().trim().email().max(255).safeParse(input.email).success) missing.push("Adresse e-mail valide");
  const today = new Date().toISOString().slice(0, 10);
  if (!dateSchema.safeParse(input.birthDate).success || input.birthDate >= today) missing.push("Date de naissance");
  if (input.location === "domicile") {
    if (!canSearchAvailability("domicile", input)) missing.push("Adresse complète à domicile (rue, numéro, code postal et commune)");
    else if (isPhoneOnlyPostalCode(input.postalCode)) missing.push("Code postal réservable en ligne (appelez le 0476 79 43 09)");
  }
  if (input.reasons.length === 0) missing.push("Motif du soin");
  if (input.reasons.includes("autre") && input.reasonOther.trim().length <= 1) missing.push("Précision du motif « Autre »");
  if (!input.acceptTerms) missing.push("Acceptation du Règlement du cabinet & CGV");
  return missing;
}
