import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(".");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const queue = read("supabase/migrations/20261106092047_socialos_durable_agent_task_queue.sql");
const deny = read("supabase/migrations/20261106092111_socialos_explicitly_deny_client_agent_queue_access.sql");
const aiDoc = read("docs/AI_PLATFORM_ARCHITECTURE.md");
const website = read("web/website-builder.html");
const checkout = read("supabase/functions/socialos-create-checkout/index.ts");
const webhook = read("supabase/functions/socialos-stripe-webhook/index.ts");
const webRoot = path.join(root, "web");

assert.match(queue, /alter table public\.agent_tasks enable row level security/i, "agent task queue must enable RLS");
assert.match(queue, /revoke all on table public\.agent_tasks from public, anon, authenticated/i, "agent queue must deny browser roles");
assert.match(queue, /grant all on table public\.agent_tasks to service_role/i, "agent queue must be worker-only");
assert.match(queue, /for update skip locked/i, "worker claims must be concurrency-safe");
assert.match(queue, /idempotency_key/i, "queue must support idempotency");
assert.match(deny, /revoke all on table public\.agent_tasks from public, anon, authenticated/i, "explicit queue client denial migration missing");

for (const capability of ["Text generation", "Vision and image understanding", "Speech recognition", "Speech generation", "Video understanding", "Embeddings", "Reranking", "OCR/document parsing", "Forecasting/optimisation", "Moderation/safety"]) {
  assert.ok(aiDoc.includes(capability), `AI capability catalogue missing: ${capability}`);
}
assert.match(aiDoc, /browser must never call a model provider/i, "AI provider secrets must remain server-side");
assert.match(aiDoc, /human control/i, "AI architecture must define human control");

assert.match(website, /sandbox=""/, "website preview must remain sandboxed");
assert.match(website, /website_projects/, "website drafts must use tenant-scoped persistence");
assert.match(checkout, /startsWith\("sk_test_"/, "checkout must remain test-mode only");
assert.match(webhook, /crypto\.subtle\.verify/, "Stripe webhook signature verification missing");

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(?:html|js|mjs|ts)$/.test(entry.name)) files.push(file);
  }
}
walk(webRoot);
for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(source, /\bservice_role\b/i, `service-role reference in browser asset: ${path.relative(root, file)}`);
  assert.doesNotMatch(source, /sk_live_[A-Za-z0-9]+/, `live Stripe secret in browser asset: ${path.relative(root, file)}`);
  assert.doesNotMatch(source, /sk-[A-Za-z0-9_-]{20,}/, `provider secret-like token in browser asset: ${path.relative(root, file)}`);
}
console.log(`Integration/security contract checks passed: queue, AI architecture, website preview, test-only billing and ${files.length} browser assets scanned.`);
