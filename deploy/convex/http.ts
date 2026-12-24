import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { mapStripeStatus } from "./billing";

const http = httpRouter();
auth.addHttpRoutes(http);

// ─── Stripe signature verification helpers ───────────────────
async function verifyStripeSignature(
  body: string,
  sigHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map(p => {
      const [k, v] = p.split("=");
      return [k, v];
    }),
  );
  const timestamp = parts["t"];
  const expectedSig = parts["v1"];
  if (!timestamp || !expectedSig) return false;

  // Tolerance: 5 minutes
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp, 10)) > 300) return false;

  const payload = `${timestamp}.${body}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const hex = Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
  return hex === expectedSig;
}

declare const process: { env: Record<string, string | undefined> };

// ─── Stripe webhook ──────────────────────────────────────────
http.route({
  path: "/stripe/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    const sigHeader = request.headers.get("stripe-signature");
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    // Signature verification is mandatory: without a configured
    // secret we cannot trust the event, so refuse it rather than
    // activating subscriptions from unsigned payloads.
    if (!webhookSecret) {
      console.error("Stripe webhook: STRIPE_WEBHOOK_SECRET not set");
      return new Response("Webhook not configured", { status: 500 });
    }
    const valid = await verifyStripeSignature(body, sigHeader, webhookSecret);
    if (!valid) {
      console.error("Stripe webhook: invalid signature");
      return new Response("Invalid signature", { status: 401 });
    }

    let event: {
      type: string;
      data: {
        object: {
          id?: string;
          customer?: string;
          // On checkout.session.* events: the subscription ID and
          // whether payment actually completed.
          subscription?: string;
          payment_status?: string;
          status?: string;
          metadata?: Record<string, string>;
          current_period_start?: number;
          current_period_end?: number;
        };
      };
    };

    try {
      event = JSON.parse(body);
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    const obj = event.data.object;
    console.log("Stripe webhook:", event.type, obj.id);

    if (
      event.type === "checkout.session.completed" ||
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated"
    ) {
      const userId = obj.metadata?.convex_user_id;
      const plan = obj.metadata?.plan;
      // A completed Checkout session only counts once payment succeeded.
      const checkoutPaid =
        event.type !== "checkout.session.completed" ||
        obj.payment_status === "paid" ||
        obj.payment_status === "no_payment_required";
      if (
        checkoutPaid &&
        userId &&
        plan &&
        (plan === "starter" || plan === "premium")
      ) {
        // Map Stripe status to ours; incomplete/unpaid never grants
        // access. A checkout session has no subscription status, but
        // checkoutPaid above already proved payment succeeded.
        const status =
          event.type === "checkout.session.completed"
            ? "active"
            : mapStripeStatus(obj.status);

        await ctx.runMutation(internal.stripe.upsertSubscription, {
          userId: userId as never, // Convex ID type
          plan,
          mode: "cloud",
          stripeCustomerId: obj.customer,
          // checkout.session.* carries the subscription ID in
          // `subscription` (obj.id is the session); subscription
          // events carry it in obj.id.
          stripeSubscriptionId:
            event.type === "checkout.session.completed"
              ? obj.subscription
              : obj.id,
          status,
        });

        // Also mark onboarding complete
        await ctx.runMutation(internal.stripe.upsertProfile, {
          userId: userId as never,
          onboardingComplete: true,
          aiMode: "cloud",
        });
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const userId = obj.metadata?.convex_user_id;
      if (userId) {
        await ctx.runMutation(internal.stripe.upsertSubscription, {
          userId: userId as never,
          plan: "free",
          mode: "cloud",
          stripeCustomerId: obj.customer,
          status: "canceled",
        });
      }
    }

    return new Response("OK", { status: 200 });
  }),
});

export default http;
