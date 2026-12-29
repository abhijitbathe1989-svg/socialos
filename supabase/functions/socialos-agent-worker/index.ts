import { createClient } from "npm:@supabase/supabase-js@2";

type Task = {
  id: string;
  business_id: string;
  task_type: string;
  attempt_count: number;
  max_attempts: number;
  locked_by: string | null;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function executeTask(db: ReturnType<typeof createClient>, task: Task) {
  if (task.task_type === "executive.department_manifest") {
    return {
      department: "executive",
      status: "ready",
      departments: ["executive", "sales", "marketing", "customer_success", "product", "engineering", "finance", "security"],
      execution_mode: "deterministic_v1",
      ai_provider_calls: 0,
    };
  }

  if (task.task_type === "sales.pipeline_snapshot") {
    const { data, error } = await db.from("leads").select("id,stage,estimated_value")
      .eq("business_id", task.business_id).limit(1000);
    if (error) throw new Error("sales_snapshot_query_failed");
    const stages: Record<string, number> = {};
    let estimatedPipelineValue = 0;
    for (const lead of data || []) {
      const stage = typeof lead.stage === "string" ? lead.stage : "unknown";
      stages[stage] = (stages[stage] || 0) + 1;
      if (typeof lead.estimated_value === "number" && Number.isFinite(lead.estimated_value)) estimatedPipelineValue += lead.estimated_value;
    }
    return { department: "sales", metric: "pipeline_snapshot", lead_count_sampled: (data || []).length, stages, estimated_pipeline_value_sampled: estimatedPipelineValue, sample_limit: 1000 };
  }

  if (task.task_type === "marketing.campaign_snapshot") {
    const { data, error } = await db.from("campaigns").select("id,status,channel")
      .eq("business_id", task.business_id).limit(1000);
    if (error) throw new Error("marketing_snapshot_query_failed");
    const statuses: Record<string, number> = {};
    const channels: Record<string, number> = {};
    for (const campaign of data || []) {
      const status = typeof campaign.status === "string" ? campaign.status : "unknown";
      const channel = typeof campaign.channel === "string" ? campaign.channel : "unknown";
      statuses[status] = (statuses[status] || 0) + 1;
      channels[channel] = (channels[channel] || 0) + 1;
    }
    return { department: "marketing", metric: "campaign_snapshot", campaign_count_sampled: (data || []).length, statuses, channels, sample_limit: 1000 };
  }

  throw new Error("unsupported_task_type");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const workerSecret = Deno.env.get("SOCIALOS_AGENT_WORKER_SECRET") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const url = Deno.env.get("SUPABASE_URL") || "";
  const supplied = req.headers.get("x-socialos-worker-secret") || "";
  const authorization = req.headers.get("Authorization") || "";
  if (!workerSecret || !serviceKey || !url || authorization !== "Bearer " + serviceKey || !safeEqual(supplied, workerSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }

  let batchSize = 3;
  try {
    if (Number(req.headers.get("content-length") || 0) > 1024) return json({ error: "Request too large" }, 413);
    const body = await req.json();
    if (typeof body?.batchSize === "number" && Number.isInteger(body.batchSize)) batchSize = Math.min(Math.max(body.batchSize, 1), 5);
  } catch {
    // Empty body uses the conservative default batch.
  }

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const workerId = "socialos-edge-" + crypto.randomUUID();
  const { data: tasks, error: claimError } = await db.rpc("claim_agent_tasks", {
    p_worker_id: workerId,
    p_batch_size: batchSize,
    p_lease_seconds: 120,
  });
  if (claimError) return json({ error: "Could not claim agent tasks" }, 503);

  // The claim RPC caps the batch at five. Independent tasks execute concurrently,
  // while each task can only complete/retry its own still-valid worker lease.
  const results = await Promise.all((tasks || []).map(async (task: Task) => {
    try {
      const result = await executeTask(db, task);
      const { data: completed, error } = await db.from("agent_tasks").update({
        status: "succeeded",
        result_json: result,
        last_error: null,
        locked_by: null,
        lease_expires_at: null,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", task.id).eq("status", "running").eq("locked_by", workerId).gt("lease_expires_at", new Date().toISOString()).select("id").maybeSingle();
      if (error) throw new Error("task_result_persist_failed");
      if (!completed) return { id: task.id, status: "lease_lost" };
      return { id: task.id, status: "succeeded" };
    } catch (error) {
      const retry = task.attempt_count < task.max_attempts;
      const message = error instanceof Error ? error.message.slice(0, 240) : "task_failed";
      const { data: updated, error: updateError } = await db.from("agent_tasks").update({
        status: retry ? "queued" : "failed",
        available_at: new Date(Date.now() + Math.min(300, 15 * task.attempt_count) * 1000).toISOString(),
        last_error: message,
        locked_by: null,
        lease_expires_at: null,
        completed_at: retry ? null : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", task.id).eq("status", "running").eq("locked_by", workerId).gt("lease_expires_at", new Date().toISOString()).select("id").maybeSingle();
      if (updateError || !updated) return { id: task.id, status: "lease_lost" };
      return { id: task.id, status: retry ? "retry_scheduled" : "failed" };
    }
  }));

  return json({ worker_id: workerId, claimed: (tasks || []).length, results, ai_provider_calls: 0, max_parallel_tasks: batchSize });
});
