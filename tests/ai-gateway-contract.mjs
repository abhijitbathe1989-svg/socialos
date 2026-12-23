import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("supabase/functions/socialos-ai-gateway/index.ts", "utf8");
assert.ok(source.includes('req.method !== "POST"'), "only POST requests are allowed");
assert.ok(source.includes("supabase.auth.getUser()"), "must validate JWT with Auth");
assert.ok(source.includes('.eq("owner_id", authData.user.id)'), "must enforce business ownership");
assert.ok(source.includes("16_384"), "must cap request size");
assert.ok(source.includes("UNKNOWN_FIELD"), "must reject unknown request fields");
assert.ok(source.includes("inference_enabled: false"), "inference must remain disabled by default");
assert.ok(source.includes("No provider request or billable operation was performed"), "must disclose no inference");
assert.ok(source.includes("CAPABILITIES.map"), "must expose a capability registry");
assert.ok(!/OPENAI_API_KEY|GEMINI_API_KEY|ANTHROPIC_API_KEY/.test(source), "no provider key should be used in this disabled scaffold");
assert.ok(!/fetch\s*\(/.test(source), "disabled scaffold must not make outbound provider calls");
console.log("AI gateway contract checks passed: auth, owner isolation, payload limits, strict schema, capability registry and no-provider-call guarantee.");
