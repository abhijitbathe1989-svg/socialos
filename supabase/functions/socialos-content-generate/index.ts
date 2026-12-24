import { createClient } from "npm:@supabase/supabase-js@2";

const defaultOrigins = ["https://abhijitbathe1989-svg.github.io"];
const configuredOrigins = Deno.env.get("APP_ORIGINS") ?? Deno.env.get("APP_ORIGIN");
const allowedOrigins = new Set(
  (configuredOrigins ? configuredOrigins.split(",") : defaultOrigins)
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const corsHeaders = (origin: string | null): Record<string, string> => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const AI_GENERATION_ENABLED = false; // Do not enable until tenant quotas and hard spend limits are enforced.

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: origin && !allowedOrigins.has(origin) ? 403 : 204,
      headers: cors,
    });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Sign in required" }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!supabaseUrl || !anonKey) {
    return json({ error: "Supabase configuration unavailable" }, 503, origin);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return json({ error: "Invalid session" }, 401, origin);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > 16_384) {
    return json({ error: "Request body exceeds 16 KB" }, 413, origin);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 16_384) {
      return json({ error: "Request body exceeds 16 KB" }, 413, origin);
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "Expected a JSON object" }, 400, origin);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON" }, 400, origin);
  }

  const allowedKeys = new Set(["businessId", "platform", "brief", "format", "objective", "tone", "language"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    return json({ error: "Unknown request field" }, 400, origin);
  }

  const businessId = clean(body.businessId, 64);
  const platform = clean(body.platform, 20).toLowerCase();
  const brief = clean(body.brief, 4_000);
  const format = clean(body.format, 40) || "feed_post";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId) ||
      !["instagram", "facebook", "linkedin", "youtube", "tiktok"].includes(platform) ||
      !brief) {
    return json({ error: "Business, supported platform and campaign brief are required" }, 400, origin);
  }

  const { data: access, error: accessError } = await supabase.rpc("get_business_access", {
    p_business_id: businessId,
  });
  const accessRow = Array.isArray(access) ? access[0] : access;
  if (accessError || !accessRow?.owner_id || !accessRow?.permissions?.campaigns) {
    return json({ error: "You do not have campaign access to this business" }, 403, origin);
  }

  // This hard stop prevents provider calls and API spend in the zero-cost rollout.
  // Add tenant-level quotas, a durable usage ledger, and a hard spend ceiling before
  // changing this constant in a separately reviewed release.
  if (!AI_GENERATION_ENABLED) {
    return json({
      error: "AI generation is disabled until per-tenant quotas and hard spend limits are implemented.",
      code: "AI_GENERATION_DISABLED",
      billableOperationPerformed: false,
    }, 503, origin);
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY") ?? "";
  if (!apiKey) return json({ error: "AI provider is not configured" }, 503, origin);
  const { data: brand } = await supabase
    .from("business_profiles")
    .select("business_name,industry,description,target_customer,primary_offer,target_market,currency")
    .eq("id", businessId)
    .maybeSingle();

  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-4.1-mini";
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 1_200,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You are a senior social media strategist. Return only valid JSON with title, body, hashtags (array of strings), and call_to_action. Create one publish-ready draft but do not claim it has been published. Never invent prices, offers, testimonials, product facts, guarantees, health outcomes or legal claims. Respect platform norms, brand voice, audience, language and the brief.",
          },
          {
            role: "user",
            content: JSON.stringify({
              brand: brand ?? {},
              platform,
              format,
              objective: clean(body.objective, 80),
              tone: clean(body.tone, 100),
              language: clean(body.language, 50),
              brief,
            }),
          },
        ],
      }),
    });
    if (!response.ok) {
      console.error("AI provider status", response.status);
      return json({ error: "AI provider request failed", providerStatus: response.status }, 502, origin);
    }
    const payload = await response.json();
    const raw = payload.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return json({ error: "AI returned an empty response" }, 502, origin);
    const output = JSON.parse(raw);
    if (typeof output.title !== "string" || typeof output.body !== "string") {
      return json({ error: "AI response format was invalid" }, 502, origin);
    }
    return json({
      title: output.title.slice(0, 180),
      body: output.body.slice(0, 8_000),
      hashtags: Array.isArray(output.hashtags)
        ? output.hashtags.filter((item: unknown) => typeof item === "string").slice(0, 20)
        : [],
      call_to_action: typeof output.call_to_action === "string" ? output.call_to_action.slice(0, 500) : "",
      model,
      usage: payload.usage ?? null,
    }, 200, origin);
  } catch (error) {
    console.error("Generation failed", error);
    return json({ error: "Content generation failed" }, 502, origin);
  }
});
