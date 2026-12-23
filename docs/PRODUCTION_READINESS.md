# SocialOS production readiness snapshot

Audit date: 2026-12-23

## Verified infrastructure

- Supabase project `socialos-production` is `ACTIVE_HEALTHY` in `ap-south-1`.
- PostgreSQL reports major version 17.
- All 42 tables in the exposed `public` schema have RLS enabled.
- Supabase health checks returned no health findings.
- GitHub Actions run 17 passed the static navigation/page checks for the landing-page rebuild.
- GitHub Actions run 18 passed the same static checks after the import-function source changes (commit `533f73b91ecda490c7093f0ee6e6fdd084a3227e`).

## Production security changes made

Two service-role-backed import functions were updated and deployed:

- `socialos-global-catalog-import`, deployed version 3
- `socialos-geo-import`, deployed version 4

Both now:
1. Require the platform's valid JWT verification (`verify_jwt=true`).
2. Validate the bearer session using Supabase Auth `getUser()`.
3. Call `is_socialos_platform_admin()` using the authenticated user's client.
4. Deny the request unless the platform-admin check returns true.
5. Use the service-role key only after these checks pass.

Their source files are now version-controlled under `supabase/functions/` on the rebuild branch.

## Open security findings

- **Critical:** Supabase flags `public.published_property_listings` because it is a SECURITY DEFINER view. A test conversion to `security_invoker=true` failed under the existing base-table grants, so the change was reverted to preserve public listing reads. No table-level SELECT grant was added. A safer public projection or an RLS-compatible permission design is still required.
- **Warning:** Supabase Auth leaked-password protection is disabled. Enable it in Auth security settings after confirming the intended password policy.
- Performance lint reports unindexed foreign keys and multiple permissive policies. These should be prioritized by actual query plans and workload, not blindly bulk-fixed.

## Product and commercial readiness

- The service-business landing page and go-to-market plan are in the rebuild PR, not on the production Pages site.
- The app remains a static multi-page frontend backed by Supabase, not a React/TypeScript rebuild.
- The static checks do not constitute browser, authenticated workflow, tenant-isolation, payment, or end-to-end tests.
- The agent task queue exists, but a production worker/execution loop has not been verified.
- Campaigns are drafts/manual records; automatic social publishing and outbound messaging are not verified.
- Stripe checkout/webhook foundations exist, but live payment activation is intentionally blocked pending full lifecycle and entitlement tests.
- A website deployment alone does not establish active customers, revenue, or product-market fit. Pricing in the go-to-market plan remains experimental.

## Release gates

1. Resolve the public listings view finding without widening access to private listing fields.
2. Enable leaked-password protection and verify signup/login/password-reset flows.
3. Bring every deployed Edge Function source under version control and test authorization paths.
4. Add browser-level tests for signup, workspace creation, lead create/update, follow-up, team permissions, and billing test mode.
5. Verify tenant isolation using at least two separate test users and businesses.
6. Verify Stripe webhook idempotency, subscription state transitions, cancellations, refunds, and entitlements before considering live mode.
7. Recruit and retain pilot service businesses; measure activation, follow-up completion, lead-to-booking conversion, and gross margin.

## Data and deployment safety

No customer records were deleted or modified during this audit. No production payment mode was enabled. The rebuild remains isolated from `main` and is not published by this PR.
