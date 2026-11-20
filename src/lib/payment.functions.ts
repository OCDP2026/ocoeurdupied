import { createServerFn } from "@tanstack/react-start";
import { getRequest, getCookie, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
export const startDepositTest = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().email().max(255) }).parse(d))
  .handler(async ({ data }) => {
    const { createStripeClient, getStripeErrorMessage } = await import("./stripe.server");
    try {
      const stripe = createStripeClient("sandbox");
      const prices = await stripe.prices.list({
        lookup_keys: ["ocdp_last_minute_deposit_eur"],
        active: true,
      });
      const price = prices.data[0];
      if (!price || price.unit_amount !== 2000 || price.currency !== "eur")
        return { error: "L’acompte de 20 € n’est pas configuré." };
      const product = await stripe.products.retrieve(
        typeof price.product === "string" ? price.product : price.product.id,
      );
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        ui_mode: "embedded_page",
        locale: "fr",
        line_items: [{ price: price.id, quantity: 1 }],
        automatic_tax: { enabled: true },
        customer_email: data.email,
        return_url: `${new URL(getRequest().url).origin}/paiement?session_id={CHECKOUT_SESSION_ID}`,
        payment_intent_data: { description: product.name },
        metadata: { purpose: "deposit_test", managed_payments: "false" },
      });
      const { newPrivateProof, privateProofHash } = await import('./private-capabilities.server');
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const token = newPrivateProof();
      const saved = await supabaseAdmin.from('test_payment_access').insert({ checkout_session_id: session.id, token_hash: await privateProofHash(token), expires_at: new Date(Date.now() + 86400000).toISOString() });
      if (saved.error) return { error: 'L’essai ne peut pas être sécurisé. Réessayez.' };
      setCookie(`ocdp-test-${session.id}`, token, { httpOnly: true, secure: new URL(getRequest().url).protocol === 'https:', sameSite: 'lax', path: '/', maxAge: 86400 });
      return { clientSecret: session.client_secret || "", sessionId: session.id };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });
export const checkDepositTest = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ sessionId: z.string().max(255).regex(/^cs_test_[a-zA-Z0-9_]+$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const token = getCookie(`ocdp-test-${data.sessionId}`);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return { error: 'Vérifiez cet essai depuis le navigateur qui l’a démarré.' };
    const { privateProofHash, proofIsCurrent } = await import('./private-capabilities.server');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const access = await supabaseAdmin.from('test_payment_access').select('expires_at').eq('checkout_session_id', data.sessionId).eq('token_hash', await privateProofHash(token)).maybeSingle();
    if (access.error || !access.data || !proofIsCurrent(access.data.expires_at)) return { error: 'Cet essai n’est pas accessible ou a expiré.' };
    const { createStripeClient, getStripeErrorMessage } = await import("./stripe.server");
    try {
      const s = await createStripeClient("sandbox").checkout.sessions.retrieve(data.sessionId);
      return {
        paid:
          s.payment_status === "paid" &&
          s.amount_total === 2000 &&
          s.metadata?.["purpose"] === "deposit_test",
      };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });
