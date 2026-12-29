import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://abhijitbathe1989-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (Number(req.headers.get("content-length") || 0) > 2048) return json({ error: "Request too large" }, 413);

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
  } catch { return json({ error: "Invalid JSON" }, 400); }

  if (!uuid(body.businessId)) return json({ error: "Invalid business" }, 400);
  const { data: accessData, error: accessError } = await userDb.rpc("get_business_access", { p_business_id: body.businessId });
  const access = Array.isArray(accessData) ? accessData[0] : accessData;
  const permissions = access?.permissions || {};
  if (accessError || !access?.owner_id || (permissions.analytics !== true && permissions.campaigns !== true)) {
    return json({ error: "Business access denied" }, 403);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.from("agent_tasks")
    .select("id,task_type,status,attempt_count,max_attempts,created_at,started_at,completed_at,last_error,result_json")
    .eq("business_id", body.businessId)
    .eq("created_by", authData.user.id)
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) return json({ error: "Could not load department task history" }, 503);
  return json({ tasks: (data || []).map(task => ({
    ...task,
    last_error: task.last_error ? "Task processing failed. Contact your workspace administrator for details." : null,
  })) });
});
