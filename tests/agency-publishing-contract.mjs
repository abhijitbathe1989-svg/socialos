import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const migration = fs.readFileSync("supabase/migrations/20261224090000_socialos_agency_content_publishing.sql", "utf8").toLowerCase();
const generator = fs.readFileSync("supabase/functions/socialos-content-generate/index.ts", "utf8");
const worker = fs.readFileSync("supabase/functions/socialos-publishing-worker/index.ts", "utf8");
const studio = fs.readFileSync("web/agency-studio.html", "utf8");

for (const token of [
  "foreign key(brand_id,owner_id)",
  "foreign key(post_id,owner_id)",
  "foreign key(variant_id,owner_id)",
  "foreign key(social_account_id,owner_id)",
  "foreign key(job_id,owner_id)",
  "socialos_approve_content_post",
  "socialos_enqueue_approved_post",
  "security definer",
  "set search_path=''",
  "unique(owner_id,idempotency_key)",
  "a.brand_id=p.brand_id",
]) {
  assert.ok(migration.includes(token), `tenant/approval/scheduling contract missing: ${token}`);
}
assert.ok(migration.includes("owner edits unapproved content posts"), "clients may edit only unapproved posts");
assert.ok(migration.includes("owner creates unapproved content posts"), "clients may create only unapproved posts");
assert.ok(!migration.includes('for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid()) on public.socialos_content_posts'), "posts must not use unrestricted owner-manage policy");

assert.ok(generator.includes("AI_GENERATION_ENABLED = false"), "AI provider use must remain disabled by default");
assert.ok(generator.includes('rpc("get_business_access"'), "AI generation must verify business campaign access");
assert.ok(generator.includes("businessId"), "AI generation must be business-scoped");
assert.ok(generator.includes("16_384"), "AI generation request body must be bounded");
assert.ok(generator.indexOf("if (!AI_GENERATION_ENABLED)") < generator.indexOf('Deno.env.get("OPENAI_API_KEY")'), "hard stop must run before provider key access");
assert.ok(generator.indexOf("if (!AI_GENERATION_ENABLED)") < generator.indexOf('fetch("https://api.openai.com'), "hard stop must run before provider invocation");

assert.ok(worker.includes("SOCIALOS_WORKER_SECRET"), "worker must authenticate its caller");
assert.ok(worker.includes("PUBLISHING_ADAPTERS_NOT_READY"), "worker must fail closed until adapters exist");
assert.ok(worker.includes("}, 503)"), "worker must return service unavailable while disabled");
assert.ok(!worker.includes("SUPABASE_SERVICE_ROLE_KEY"), "disabled worker must not load service-role credentials");
assert.ok(!worker.includes("socialos_claim_publishing_jobs"), "disabled worker must not claim jobs");

assert.ok(studio.includes("businessIds?.[p.brand]"), "preview must map the selected brand to a real business ID");
assert.ok(studio.includes("platform:p.platform.toLowerCase()"), "preview must normalize platform identifiers");
assert.ok(studio.includes("call_to_action||out.cta"), "preview must support the API response shape");

const scripts = [...studio.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
assert.ok(scripts.length > 0, "agency preview must include its application script");
for (const [index, match] of scripts.entries()) {
  if (match[1].trim()) new vm.Script(match[1], { filename: `agency-studio.html#script-${index + 1}` });
}
console.log("Agency publishing contracts passed: tenant-safe relationships, owner approval, idempotent enqueue, zero-cost AI gate, fail-closed worker, API mapping and inline JavaScript syntax.");
