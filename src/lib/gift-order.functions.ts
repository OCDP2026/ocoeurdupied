import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GIFT_ORDER_EMAIL, GIFT_ORDER_RECIPIENTS, giftOffer } from "./gift-offers";

export const giftOrderSchema = z.object({
  offer: z.string().refine((id) => !!giftOffer(id), "Formule inconnue"),
  buyer: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).refine((v) => v.replace(/\D/g, "").length >= 9, "Téléphone invalide"),
  beneficiary: z.string().trim().max(120).optional().default(""),
  website: z.string().max(0).optional().default(""), // champ piège anti-robots, doit rester vide
});

export function giftOrderReference(now = new Date()) {
  const d = now.toISOString().slice(0, 10).replace(/-/g, "");
  return `CMD-${d}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/** Envoie la commande à l'équipe (info.ocdp@gmail.com) et un accusé de réception au client. */
export const sendGiftOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => giftOrderSchema.parse(data))
  .handler(async ({ data }) => {
    const offer = giftOffer(data.offer)!;
    const reference = giftOrderReference();
    const templateData = { offer: offer.label, price: offer.price, buyer: data.buyer, email: data.email, phone: data.phone, beneficiary: data.beneficiary, reference };
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    // Une commande doit arriver dans au moins une boîte de l'équipe ; un destinataire « supprimé » compte comme un échec.
    let delivered = 0;
    for (const to of GIFT_ORDER_RECIPIENTS) {
      try {
        const r = await sendTemplateEmail("gift-order-notice", to, { templateData, replyTo: data.email, idempotencyKey: `${reference}-notice-${to}` });
        if (!r || (r as { sent?: boolean }).sent !== false) delivered += 1;
        else console.error("Gift order notice suppressed for", to.split("@")[1]);
      } catch (error) {
        console.error("Gift order notice failed", error instanceof Error ? error.name : "unknown");
      }
    }
    if (delivered === 0) throw new Error("La commande n'a pu être envoyée à aucune boîte de l'équipe");
    let confirmationSent = true;
    try {
      await sendTemplateEmail("gift-order-confirmation", data.email, { templateData, replyTo: GIFT_ORDER_EMAIL, idempotencyKey: `${reference}-client` });
    } catch (error) {
      confirmationSent = false;
      console.error("Gift order confirmation failed", error instanceof Error ? error.name : "unknown");
    }
    return { reference, confirmationSent };
  });
