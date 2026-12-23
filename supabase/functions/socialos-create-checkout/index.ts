import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://abhijitbathe1989-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");

    if (!url || !anon || !service) return json({ error: "Billing service is not configured." }, 503);
    if (!stripeKey || !(stripeKey.startsWith("sk_test_") || stripeKey.startsWith("rk_test_"))) {
      return json({ error: "SocialOS billing is restricted to Stripe test-mode keys. Live checkout is disabled." }, 503);
    }

    const authorization = req.headers.get("Authorization") || "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return json({ error: "Sign in required." }, 401);

    const body = await req.json();
    const businessId = String(body.business_id || "");
    const planKey = String(body.plan_key || "");
    const interval = body.interval === "year" ? "year" : "month";
    const requestId = String(body.request_id || "");

    if (!businessId || !["starter", "growth", "pro"].includes(planKey) || !isUuid(requestId)) {
      return json({ error: "A valid business, plan and checkout request ID are required." }, 400);
    }

    const admin = createClient(url, service);
    const { data: business, error: businessError } = await admin
      .from("business_profiles")
      .select("id,owner_id,business_name")
      .eq("id", businessId)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (businessError || !business) return json({ error: "Business not found or access denied." }, 403);

    // Existing active subscriptions must be managed, not duplicated through another Checkout Session.
    const { data: currentSubscription, error: subscriptionError } = await admin
      .from("billing_subscriptions")
      .select("status,plan_key,current_period_end")
      .eq("business_id", businessId)
      .in("status", ["active", "trialing", "past_due", "unpaid", "incomplete", "paused"])
      .limit(1)
      .maybeSingle();

    if (subscriptionError) return json({ error: "Could not verify the current subscription." }, 500);
    if (currentSubscription) {
      return json({
        error: "This business already has a subscription. Use subscription management to change or cancel it.",
        current_plan: currentSubscription.plan_key,
        status: currentSubscription.status,
      }, 409);
    }

    const { data: plan, error: planError } = await admin
      .from("socialos_plan_catalog")
      .select("plan_key,currency,active,test_mode_only,stripe_monthly_price_id,stripe_annual_price_id")
      .eq("plan_key", planKey)
      .eq("active", true)
      .eq("test_mode_only", true)
      .maybeSingle();

    if (planError || !plan) return json({ error: "Plan is not available for test checkout." }, 404);
    const priceId = interval === "year" ? plan.stripe_annual_price_id : plan.stripe_monthly_price_id;
    if (!priceId || plan.currency !== "INR") return json({ error: "The selected INR test price is not configured." }, 409);

    const { data: prior, error: priorError } = await admin
      .from("socialos_checkout_sessions")
      .select("id,owner_id,business_id,plan_key,billing_interval,status,checkout_url")
      .eq("idempotency_key", requestId)
      .maybeSingle();

    if (priorError) return json({ error: "Could not verify the checkout request." }, 500);
    if (prior && (prior.owner_id !== user.id || prior.business_id !== businessId || prior.plan_key !== planKey || prior.billing_interval !== interval)) {
      return json({ error: "Checkout request ID has already been used for a different purchase." }, 409);
    }
    if (prior?.status === "complete") return json({ error: "This checkout request has already completed." }, 409);
    if (prior?.checkout_url && prior.status === "pending") {
      return json({ checkout_url: prior.checkout_url, mode: "test", reused: true });
    }

    let checkoutRow = prior;
    if (!checkoutRow) {
      const { data: inserted, error: insertError } = await admin
        .from("socialos_checkout_sessions")
        .insert({
          owner_id: user.id,
          business_id: businessId,
          plan_key: planKey,
          billing_interval: interval,
          idempotency_key: requestId,
          status: "pending",
        })
        .select("id,status,checkout_url")
        .single();

      if (insertError) {
        if (insertError.code !== "23505") return json({ error: "Could not record the checkout request." }, 500);
        const { data: raced, error: raceError } = await admin
          .from("socialos_checkout_sessions")
          .select("id,owner_id,business_id,plan_key,billing_interval,status,checkout_url")
          .eq("idempotency_key", requestId)
          .maybeSingle();
        if (raceError || !raced) return json({ error: "Could not recover the checkout request." }, 500);
        if (raced.checkout_url && raced.status === "pending") return json({ checkout_url: raced.checkout_url, mode: "test", reused: true });
        checkoutRow = raced;
      } else {
        checkoutRow = inserted;
      }
    }

    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("line_items[0][price]", priceId);
    form.set("line_items[0][quantity]", "1");
    form.set("client_reference_id", businessId);
    if (user.email) form.set("customer_email", user.email);
    form.set("allow_promotion_codes", "true");
    form.set("success_url", "https://abhijitbathe1989-svg.github.io/socialos/?billing=success&session_id={CHECKOUT_SESSION_ID}");
    form.set("cancel_url", "https://abhijitbathe1989-svg.github.io/socialos/billing.html?billing=cancelled");
    const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 8).toLowerCase();
    form.set("integration_identifier", "socialos_checkout_" + suffix);
    form.set("metadata[owner_id]", user.id);
    form.set("metadata[business_id]", businessId);
    form.set("metadata[plan_key]", planKey);
    form.set("metadata[billing_interval]", interval);
    form.set("subscription_data[metadata][owner_id]", user.id);
    form.set("subscription_data[metadata][business_id]", businessId);
    form.set("subscription_data[metadata][plan_key]", planKey);
    form.set("subscription_data[metadata][billing_interval]", interval);

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + stripeKey,
        "Content-Type": "application/x-www-form-urlencoded",
        "Stripe-Version": "2026-12-16.endive",
        "Idempotency-Key": "socialos-checkout-" + user.id + "-" + businessId + "-" + requestId,
      },
      body: form,
    });

    const session = await stripeResponse.json();
    if (!stripeResponse.ok) {
      return json({ error: session.error?.message || "Stripe Checkout creation failed." }, 502);
    }
    if (session.livemode !== false || !session.url || !session.id) {
      return json({ error: "Stripe returned an unexpected checkout mode or incomplete session. No live checkout is permitted." }, 502);
    }

    const { error: updateError } = await admin
      .from("socialos_checkout_sessions")
      .update({
        stripe_checkout_session_id: session.id,
        stripe_customer_id: session.customer || null,
        checkout_url: session.url,
        status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", checkoutRow.id);

    if (updateError) {
      return json({ error: "Test checkout was created but its audit record could not be updated. Retry using the same request ID." }, 500);
    }

    return json({ checkout_url: session.url, session_id: session.id, mode: "test" });
  } catch (error) {
    return json({ error: String((error as Error)?.message || error) }, 500);
  }
});
