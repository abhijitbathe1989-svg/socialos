import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const enqueue = await readFile(new URL("../supabase/functions/socialos-agent-enqueue/index.ts", import.meta.url), "utf8");
const worker = await readFile(new URL("../supabase/functions/socialos-agent-worker/index.ts", import.meta.url), "utf8");

assert.match(enqueue, /auth\.getUser\(\)/, "enqueue must authenticate the caller");
assert.match(enqueue, /get_business_access/, "enqueue must verify tenant membership");
assert.match(enqueue, /SUPABASE_SERVICE_ROLE_KEY/, "queue writes must remain server-side");
assert.match(enqueue, /sales\.pipeline_snapshot/);
assert.match(enqueue, /marketing\.campaign_snapshot/);
assert.match(enqueue, /executive\.department_manifest/);
assert.match(enqueue, /\.in\("status", \["queued", "running"\]\)/, "enqueue must enforce a workspace queue cap");
assert.match(worker, /SOCIALOS_AGENT_WORKER_SECRET/, "worker must require a private worker secret");
assert.match(worker, /claim_agent_tasks/, "worker must use the atomic queue claim function");
assert.match(worker, /eq\("locked_by", workerId\)/, "worker must only complete its own lease");
assert.match(worker, /unsupported_task_type/, "unknown task types must fail closed");
assert.match(worker, /ai_provider_calls: 0/, "v1 must not invoke paid AI providers");
assert.doesNotMatch(worker, /https:\/\/api\.openai\.com/, "v1 must not call external AI APIs");

console.log("SocialOS agent runtime contract passed.");
