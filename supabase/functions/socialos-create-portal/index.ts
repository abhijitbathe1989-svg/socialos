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
      return json({ error: "Subscription management is restricted to Stripe test mode." }, 503);
    }

    const authorization = req.headers.get("Authorization") || "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: "Sign in required." }, 401);

    const body = await req.json();
    const businessId = String(body.business_id || "");
    if (!businessId) return json({ error: "Business ID is required." }, 400);

    const admin = createClient(url, service);
    const { data: business, error: businessError } = await admin.from("business_profiles")
      .select("id").eq("id", businessId).eq("owner_id", user.id).maybeSingle();
    if (businessError || !business) return json({ error: "Business not found or access denied." }, 403);

    const { data: subscription, error: subscriptionError } = await admin.from("billing_subscriptions")
      .select("stripe_customer_id,status")
      .eq("business_id", businessId)
      .in("status", ["active", "trialing", "past_due", "unpaid", "paused"])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subscriptionError) return json({ error: "Could not load the business subscription." }, 500);
    if (!subscription?.stripe_customer_id) return json({ error: "No manageable subscription was found for this business." }, 404);

    const form = new URLSearchParams();
    form.set("customer", subscription.stripe_customer_id);
    form.set("return_url", "https://abhijitbathe1989-svg.github.io/socialos/billing.html");
    const configuration = Deno.env.get("STRIPE_BILLING_PORTAL_CONFIGURATION_ID");
    if (configuration) form.set("configuration", configuration);

    const stripeResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + stripeKey,
        "Content-Type": "application/x-www-form-urlencoded",
        "Stripe-Version": "2026-12-16.endive",
        "Idempotency-Key": "socialos-portal-" + crypto.randomUUID(),
      },
      body: form,
    });
    const portal = await stripeResponse.json();
    if (!stripeResponse.ok) {
      return json({ error: portal.error?.message || "Stripe Customer Portal is not configured." }, 502);
    }
    if (portal.livemode !== false || !portal.url) return json({ error: "Unexpected portal mode or URL; live management is disabled." }, 502);
    return json({ portal_url: portal.url, mode: "test" });
  } catch (error) {
    return json({ error: String((error as Error)?.message || error) }, 500);
  }
});
