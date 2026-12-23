import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const jsonHeaders = { "Content-Type": "application/json" };

function hexToBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(value)) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function verifyStripeSignature(raw: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map((part) => part.split("="));
  const timestamp = parts.find((part) => part[0] === "t")?.[1];
  const signatures = parts.filter((part) => part[0] === "v1").map((part) => part[1]).filter(Boolean);
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signedPayload = encoder.encode(timestamp + "." + raw);
  for (const signature of signatures) {
    const bytes = hexToBytes(signature);
    if (bytes && await crypto.subtle.verify("HMAC", key, bytes, signedPayload)) return true;
  }
  return false;
}

const isoFromSeconds = (value: number | null | undefined) =>
  typeof value === "number" && value > 0 ? new Date(value * 1000).toISOString() : null;

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405);

  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  if (!secret || !service || !url) return response({ error: "Webhook is not configured" }, 503);

  const raw = await req.text();
  if (raw.length > 1_000_000) return response({ error: "Webhook payload too large" }, 413);
  if (!await verifyStripeSignature(raw, req.headers.get("stripe-signature") || "", secret)) {
    return response({ error: "Invalid Stripe signature" }, 400);
  }

  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return response({ error: "Invalid JSON payload" }, 400);
  }
  if (!event?.id || !event?.type || event.livemode !== false) {
    return response({ error: "Only valid Stripe test-mode events are accepted" }, 400);
  }

  const db = createClient(url, service);
  const { error: insertError } = await db.from("socialos_stripe_events").insert({
    event_id: event.id,
    event_type: event.type,
    livemode: false,
    payload: event,
  });

  if (insertError && insertError.code !== "23505") {
    return response({ error: "Could not persist Stripe event" }, 500);
  }

  if (insertError?.code === "23505") {
    const { data: priorEvent, error: priorError } = await db
      .from("socialos_stripe_events")
      .select("processed_at")
      .eq("event_id", event.id)
      .maybeSingle();
    if (priorError) return response({ error: "Could not verify prior Stripe event" }, 500);
    if (priorEvent?.processed_at) return response({ received: true, duplicate: true });
    // A previous attempt failed before marking the event processed. Re-run it.
  }

  try {
    const obj = event.data?.object || {};

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      if (obj.payment_status !== "unpaid") {
        const { error } = await db.from("socialos_checkout_sessions")
          .update({ status: "complete", stripe_customer_id: obj.customer || null, updated_at: new Date().toISOString() })
          .eq("stripe_checkout_session_id", obj.id);
        if (error) throw error;
      }
    } else if (event.type === "checkout.session.async_payment_failed") {
      const { error } = await db.from("socialos_checkout_sessions")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("stripe_checkout_session_id", obj.id);
      if (error) throw error;
    } else if (event.type === "checkout.session.expired") {
      const { error } = await db.from("socialos_checkout_sessions")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("stripe_checkout_session_id", obj.id);
      if (error) throw error;
    }

    if (event.type.startsWith("customer.subscription.")) {
      const metadata = obj.metadata || {};
      const ownerId = metadata.owner_id;
      const businessId = metadata.business_id;
      const planKey = metadata.plan_key;
      if (ownerId && businessId && ["starter", "growth", "pro"].includes(planKey)) {
        const item = obj.items?.data?.[0];
        const { error } = await db.rpc("apply_billing_subscription_event", {
          p_owner_id: ownerId,
          p_business_id: businessId,
          p_stripe_customer_id: obj.customer || null,
          p_stripe_subscription_id: obj.id,
          p_stripe_price_id: item?.price?.id || null,
          p_plan_key: planKey,
          p_status: obj.status || "incomplete",
          p_current_period_start: isoFromSeconds(item?.current_period_start ?? obj.current_period_start),
          p_current_period_end: isoFromSeconds(item?.current_period_end ?? obj.current_period_end),
          p_cancel_at_period_end: !!obj.cancel_at_period_end,
          p_canceled_at: isoFromSeconds(obj.canceled_at),
          p_trial_end: isoFromSeconds(obj.trial_end),
          p_event_created_at: event.created,
        });
        if (error) throw error;
      }
    }

    if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const subscription = obj.subscription || obj.parent?.subscription_details?.subscription;
      const subscriptionId = typeof subscription === "string" ? subscription : subscription?.id;
      if (subscriptionId) {
        const { error } = await db.rpc("apply_billing_subscription_status", {
          p_stripe_subscription_id: subscriptionId,
          p_status: event.type === "invoice.paid" ? "active" : "past_due",
          p_event_created_at: event.created,
        });
        if (error) throw error;
      }
    }

    const { error: processedError } = await db.from("socialos_stripe_events")
      .update({ processed_at: new Date().toISOString(), processing_error: null })
      .eq("event_id", event.id);
    if (processedError) throw processedError;

    return response({ received: true });
  } catch (error) {
    await db.from("socialos_stripe_events")
      .update({ processing_error: String((error as Error)?.message || error) })
      .eq("event_id", event.id);
    return response({ error: "Stripe event processing failed; retry is safe." }, 500);
  }
});
