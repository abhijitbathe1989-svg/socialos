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

for (const required of [
  "alter table public.agent_tasks enable row level security",
  "revoke all on table public.agent_tasks from public, anon, authenticated",
  "grant all on table public.agent_tasks to service_role",
  "for update skip locked",
  "idempotency_key"
]) assert.ok(queue.toLowerCase().includes(required), `agent queue control missing: ${required}`);

for (const required of ["create policy", "for all", "to authenticated", "using (false)", "with check (false)"]) {
  assert.ok(deny.toLowerCase().includes(required), `deny-all queue policy clause missing: ${required}`);
}
for (const capability of ["Text generation", "Vision and image understanding", "Speech recognition", "Speech generation", "Video understanding", "Embeddings", "Reranking", "OCR/document parsing", "Forecasting/optimisation", "Moderation/safety"]) {
  assert.ok(aiDoc.includes(capability), `AI capability catalogue missing: ${capability}`);
}
assert.ok(aiDoc.toLowerCase().includes("browser must never call a model provider"));
assert.ok(aiDoc.toLowerCase().includes("human control"));
assert.ok(website.includes("sandbox="), "website preview must be sandboxed");
assert.ok(website.includes("website_projects"), "website drafts must use tenant-scoped persistence");
assert.ok(checkout.includes("sk_test_") && checkout.includes("rk_test_"), "checkout must remain test-mode only");
assert.ok(webhook.includes("crypto.subtle.verify"), "Stripe webhook signature verification missing");

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if ([".html", ".js", ".mjs", ".ts"].includes(path.extname(file))) files.push(file);
  }
}
walk(webRoot);
for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  assert.ok(!source.toLowerCase().includes("service_role"), `service-role reference in browser asset: ${path.relative(root, file)}`);
  assert.ok(!/sk_live_[A-Za-z0-9]+/.test(source), `live Stripe secret in browser asset: ${path.relative(root, file)}`);
  assert.ok(!/sk-[A-Za-z0-9_-]{20,}/.test(source), `provider secret-like token in browser asset: ${path.relative(root, file)}`);
}
const contentWorkspaceMigration = read("supabase/migrations/20261223210709_socialos_content_workspace.sql");
const contentWorkspacePage = read("web/agency-publishing.html");
const socialApi = read("supabase/functions/socialos-api/index.ts");
assert.ok(socialApi.includes("APP_ORIGINS"), "SocialOS API must support an explicit CORS origin allow-list");
assert.ok(!socialApi.includes('"Access-Control-Allow-Origin":"*"'), "SocialOS API must not use wildcard CORS");
assert.ok(socialApi.includes("allowedOrigins.has(origin)"), "SocialOS API must validate request origins");
assert.ok(socialApi.includes("origin&&!allowedOrigins.has(origin)?403:204"), "SocialOS API must reject disallowed preflight origins");
assert.ok(socialApi.includes('"Vary":"Origin"'), "SocialOS API CORS responses must vary by Origin");
const contentGenerator = read("supabase/functions/socialos-content-generate/index.ts");
for (const token of ["enable row level security", "private.has_business_permission", "private.business_row_owned_by_business", "socialos_approve_content_post", "socialos_schedule_content_post"]) {
  assert.ok(contentWorkspaceMigration.toLowerCase().includes(token.toLowerCase()), `content workspace migration missing: ${token}`);
}
for (const token of ["social_content_posts", "socialos_approve_content_post", "socialos_schedule_content_post", "socialos-oauth", "socialos-content-generate", "pending_approval"]) {
  assert.ok(contentWorkspacePage.includes(token), `agency content page missing live workflow: ${token}`);
}
assert.ok(contentGenerator.includes("OPENAI_API_KEY"), "content generator must use a server-side provider secret");
assert.ok(contentGenerator.includes("get_business_access"), "content generator must enforce business membership");
console.log(`Integration/security contract checks passed: queue controls, AI architecture, website preview, test-only billing and ${files.length} browser assets scanned.`);
