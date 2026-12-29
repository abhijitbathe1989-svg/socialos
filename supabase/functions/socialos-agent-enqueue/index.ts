import { createClient } from "npm:@supabase/supabase-js@2";

const origin = "https://abhijitbathe1989-svg.github.io";
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const TASKS = {
  "sales.pipeline_snapshot": { department: "sales", permission: "analytics" },
  "marketing.campaign_snapshot": { department: "marketing", permission: "campaigns" },
  "executive.department_manifest": { department: "executive", permission: "analytics" },
} as const;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (Number(req.headers.get("content-length") || 0) > 4096) return json({ error: "Request too large" }, 413);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = req.headers.get("Authorization") || "";
  if (!url || !anonKey || !serviceKey || !authorization.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const userDb = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userDb.auth.getUser();
  if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

  let body: Record<string, unknown>;
  try {
    const value = await req.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return json({ error: "Expected JSON object" }, 400);
    body = value as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const businessId = body.businessId;
  const taskType = body.taskType;
  if (!uuid(businessId) || typeof taskType !== "string" || !(taskType in TASKS)) return json({ error: "Unsupported task or invalid business" }, 400);
  const definition = TASKS[taskType as keyof typeof TASKS];

  const { data: accessData, error: accessError } = await userDb.rpc("get_business_access", { p_business_id: businessId });
  const access = Array.isArray(accessData) ? accessData[0] : accessData;
  const permissions = access?.permissions || {};
  if (accessError || !access?.owner_id || permissions[definition.permission] !== true) {
    return json({ error: "You do not have permission to run this department task" }, 403);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { count, error: countError } = await admin.from("agent_tasks").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).in("status", ["queued", "running"]);
  if (countError) return json({ error: "Could not check task capacity" }, 503);
  if ((count || 0) >= 10) return json({ error: "Workspace task limit reached; retry after existing tasks finish" }, 429);

  const idempotencyKey = typeof body.idempotencyKey === "string" && /^[a-zA-Z0-9._:-]{8,200}$/.test(body.idempotencyKey)
    ? body.idempotencyKey : crypto.randomUUID();
  const { data: task, error: insertError } = await admin.from("agent_tasks").insert({
    owner_id: access.owner_id,
    business_id: businessId,
    created_by: authData.user.id,
    task_type: taskType,
    payload: { requested_by: authData.user.id, department: definition.department, contract_version: 1 },
    priority: 0,
    max_attempts: 3,
    idempotency_key: idempotencyKey,
  }).select("id,status,task_type,created_at").single();

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: existing } = await admin.from("agent_tasks").select("id,status,task_type,created_at")
        .eq("business_id", businessId).eq("idempotency_key", idempotencyKey).maybeSingle();
      if (existing) return json({ data: existing, reused: true }, 200);
    }
    return json({ error: "Could not queue department task" }, 503);
  }
  return json({ data: task, department: definition.department, notice: "Task queued. A configured worker must process it." }, 202);
});
