import fs from "node:fs";
import assert from "node:assert/strict";

const path = "supabase/migrations/20261224100000_harden_private_platform_admin_audit_rls.sql";
const sql = fs.readFileSync(path, "utf8");
const statements = sql
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .split(";")
  .map((statement) => statement.trim().replace(/\s+/g, " ").toLowerCase())
  .filter(Boolean);

assert.deepEqual(
  statements,
  ["alter table private.platform_admin_audit enable row level security"],
  "audit-table hardening must only enable RLS; do not add client policies, grants, or FORCE RLS"
);
assert.match(sql, /fully-qualified object references/i);
assert.match(sql, /do not add broad client policies/i);
console.log("Private platform-admin audit RLS migration contract passed.");
