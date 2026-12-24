# Supabase Edge Function deployment inventory

**Project:** socialos-production (mbubkkhpmfkripcycxbw)  
**Snapshot date:** 2026-12-23  
**Purpose:** make deployed code reviewable and reproducible from Git.

The source in this directory was retrieved from the currently deployed Supabase Edge Functions. The version numbers below describe the deployed snapshot at retrieval time, not a promise that the source has been rebuilt or redeployed by this commit.

| Function | Deployed version at snapshot | JWT gateway verification | Source |
|---|---:|---|---|
| socialos-api | 10 | Required | supabase/functions/socialos-api/index.ts |
| socialos-sales | 10 | Required | supabase/functions/socialos-sales/index.ts |
| socialos-sales-console | 11 | Disabled; function must implement its own authentication | supabase/functions/socialos-sales-console/index.ts |
| socialos-site | 3 | Disabled; public website handler | supabase/functions/socialos-site/index.ts |
| socialos-oauth | 1 | Disabled; OAuth state/provider validation required in handler | supabase/functions/socialos-oauth/index.ts |
| socialos-geo-import | 4 | Required | supabase/functions/socialos-geo-import/index.ts |
| socialos-global-catalog-import | 3 | Required | supabase/functions/socialos-global-catalog-import/index.ts |
| socialos-create-checkout | 4 | Required | supabase/functions/socialos-create-checkout/index.ts |
| socialos-create-portal | 1 | Required | supabase/functions/socialos-create-portal/index.ts |
| socialos-stripe-webhook | 4 | Disabled; Stripe signature verification is required in handler | supabase/functions/socialos-stripe-webhook/index.ts |

## Release controls

1. Treat Git as the source of truth. No dashboard-only code edits.
2. Review every function diff, dependency, authorization boundary, CORS origin, input schema, rate limit and error path before deployment.
3. Keep secrets exclusively in Supabase Function Secrets. Never commit environment files, service-role keys, OAuth client secrets, Stripe keys or webhook signing secrets.
4. Keep JWT gateway verification enabled except for public handlers, OAuth callback handlers that perform their own state/token validation, and Stripe webhooks that verify the raw request signature.
5. Add function-level authorization even when gateway JWT verification is enabled. A valid user session is not automatically a platform-admin or tenant-owner permission.
6. Add unit/integration tests for authenticated, unauthorized, malformed, replayed, duplicate and rate-limited requests.
7. Deploy only reviewed commits. Record deployed version, commit SHA, environment, migration prerequisites and rollback procedure.
8. Run smoke tests after deployment and inspect Edge Function logs for unexpected 4xx/5xx responses.

## Important caveat

Version control is the first source-of-truth step, not proof of production readiness. In particular, the agent task queue still needs a worker with bounded execution, leases, retries, idempotency, observability, tenant policy checks and human approval gates before queued jobs can be described as running. OAuth providers need registered client credentials, callback URLs, scopes, token storage and revocation controls. Billing still requires a complete test-mode checkout/webhook/portal exercise before any live-mode decision.

## socialos-api CORS configuration

The hardened source on the CORS review branch removes wildcard browser access. Configure `APP_ORIGINS` as a comma-separated list of exact HTTPS frontend origins before deploying that source. `APP_ORIGIN` is supported for a single origin. If neither is set, the handler allows only the current GitHub Pages origin, `https://abhijitbathe1989-svg.github.io`. Do not include URL paths or trailing slashes in origin values. Browser preflights from other origins receive HTTP 403; requests without an Origin header remain suitable for non-browser callers. This configuration has not been applied to production.
