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
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const response = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const CAPABILITIES = [
  "text.generate", "text.summarize", "text.classify", "text.extract",
  "reasoning.plan", "vision.analyze", "image.generate", "image.edit",
  "audio.transcribe", "audio.synthesize", "audio.realtime",
  "video.analyze", "video.generate", "embeddings.create", "retrieval.rerank",
  "document.ocr", "forecast.generate", "content.moderate",
] as const;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: origin && !allowedOrigins.has(origin) ? 403 : 204,
      headers: cors,
    });
  }
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405, origin);

  const authorization = req.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization?.startsWith("Bearer ") || !supabaseUrl || !anonKey) {
    return response({ error: "Authentication required", code: "AUTH_REQUIRED" }, 401, origin);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return response({ error: "Invalid or expired session", code: "INVALID_SESSION" }, 401, origin);
  }

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > 16_384) {
    return response({ error: "Request body exceeds 16 KB", code: "PAYLOAD_TOO_LARGE" }, 413, origin);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 16_384) {
      return response({ error: "Request body exceeds 16 KB", code: "PAYLOAD_TOO_LARGE" }, 413, origin);
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return response({ error: "Expected a JSON object", code: "INVALID_BODY" }, 400, origin);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return response({ error: "Invalid JSON", code: "INVALID_JSON" }, 400, origin);
  }

  const allowedKeys = new Set(["action", "business_id"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    return response({ error: "Unknown request field", code: "UNKNOWN_FIELD" }, 400, origin);
  }
  if (body.action !== "capabilities" && body.action !== "status") {
    return response({ error: "Unsupported action", code: "UNSUPPORTED_ACTION" }, 400, origin);
  }
  if (typeof body.business_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.business_id)) {
    return response({ error: "Valid business_id required", code: "INVALID_BUSINESS" }, 400, origin);
  }

  // Owner-only access is deliberate until SocialOS team-role authorization is wired here.
  const { data: business, error: businessError } = await supabase
    .from("business_profiles")
    .select("id")
    .eq("id", body.business_id)
    .eq("owner_id", authData.user.id)
    .maybeSingle();

  if (businessError || !business) {
    return response({ error: "Business not found or access denied", code: "BUSINESS_ACCESS_DENIED" }, 404, origin);
  }

  // Provider invocation is intentionally unavailable. No API key is read and no paid
  // provider request can occur until a separately reviewed, budgeted adapter is added.
  return response({
    status: "disabled",
    provider_configured: false,
    inference_enabled: false,
    business_id: business.id,
    capabilities: CAPABILITIES.map((capability) => ({ capability, status: "planned" })),
    message: "AI inference is not enabled. No provider request or billable operation was performed.",
  }, 200, origin);
});
