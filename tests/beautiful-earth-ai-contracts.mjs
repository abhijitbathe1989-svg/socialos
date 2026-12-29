import fs from "node:fs";
import assert from "node:assert/strict";

const registry = JSON.parse(fs.readFileSync("config/beautiful-earth-ai/agent-registry.json", "utf8"));
const migration = fs.readFileSync("supabase/migrations/20261225090000_beautiful_earth_ai_production_foundation.sql", "utf8").toLowerCase();
const docs = fs.readFileSync("docs/BEAUTIFUL_EARTH_AI_IMPLEMENTATION.md", "utf8");
assert.doesNotMatch(migration, /(?<!\')\[[^\]\n]*\]::jsonb/, "JSON array literals cast to jsonb must be quoted SQL strings");

const agents = registry.teams.flatMap((team) => team.agents);
assert.equal(agents.length, 49, "expected all registered specialist roles");
assert.equal(new Set(agents.map((agent) => agent[0])).size, agents.length, "agent keys must be unique");
for (const agent of agents) {
  assert.match(agent[0], /^[a-z][a-z0-9_]{1,79}$/);
  assert.ok(Array.isArray(agent[3]) && Array.isArray(agent[4]));
  assert.ok(agent[2].length > 10 && agent[5].length > 2);
}
for (const table of ["beautiful_earth_agent_registry", "beautiful_earth_projects", "beautiful_earth_scenes", "beautiful_earth_assets", "beautiful_earth_approvals"]) {
  assert.ok(migration.includes(`create table if not exists public.${table}`), `missing table: ${table}`);
  assert.ok(migration.includes(`alter table public.${table} enable row level security`), `RLS missing: ${table}`);
}
for (const control of [
  "public.agent_tasks",
  "beautiful_earth_enqueue_agent_task",
  "get_business_access",
  "beautiful_earth.agent.execute",
  "p_idempotency_key",
  "auth.uid()",
  "video_sha256",
  "metadata_sha256",
  "rights_review_status",
  "is_synthetic"
]) assert.ok(migration.includes(control), `missing security/workflow control: ${control}`);
assert.ok(docs.includes("declarative registry"));
assert.ok(docs.includes("worker implementation"));
console.log(`Beautiful Earth AI contract checks passed: ${agents.length} registry entries, tenant-scoped tables, RLS and queue-enqueue guardrails.`);
