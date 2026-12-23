# SocialOS Rebuild — Repository Audit

**Audit date:** 2026-12-23  
**Repository:** `abhijitbathe1989-svg/socialos`  
**Audited baseline:** `main` at `d6e457c3a0c6ad3e2cd176029fe7e9e59225bee0`  
**Working branch:** `rebuild/audit-and-foundation-2026-12-23`  
**Architecture direction:** React + TypeScript frontend, retain Supabase initially  
**Release strategy:** staged; no production data changes during audit

## Executive assessment

SocialOS has meaningful product foundations: a static multi-page business workspace, Supabase-backed CRM and tenant-aware business workflows, marketplace and property-search surfaces, an admin centre, test-mode Stripe functions, and an initial durable task-queue schema.

It is **not yet a production-ready, fully rebuildable codebase**. The checked-in repository is a static HTML/CSS/JavaScript site, not a React/TypeScript application. Its Supabase Edge Function source is not present in the Git repository, and the migration history in Git does not establish the complete provenance of the current production schema. The connected Supabase project was initially reported as `INACTIVE`. Following explicit user approval, a restore request was accepted; the latest status remains `COMING_UP`, so database introspection and advisor checks are still unavailable pending `ACTIVE_HEALTHY`.

No production database, customer records, credentials, billing settings, or deployed functions were modified during this audit.

## Repository inventory

The recursive Git tree contains 49 entries:
- 8 HTML pages under `web/`: index, marketplace, provider dashboard, admin, command centre, properties, billing, and presentation.
- 22 SQL migration files under `supabase/migrations/`.
- 1 Node static smoke-check script: `tests/static-smoke.mjs`.
- 2 GitHub Actions workflows: Pages deployment and pull-request/main quality checks.
- 7 product, launch, and operating documents under `docs/`.
- No root `package.json`, package lock, TypeScript configuration, React application, Supabase CLI configuration, checked-in Edge Function source, or local environment template was found in the recursive tree.

The frontend loads Supabase JS from jsDelivr using the floating `@2` version and contains a publishable key. The inspected frontend uses the publishable key rather than a service-role key. A publishable key is expected to be public; it is not an authorization boundary and must be paired with RLS.

## Current capability boundary

Implemented foundations visible in the repository and product documentation:
- Supabase email authentication and business workspaces.
- Lead/CRM, follow-up tasks, campaigns as drafts, services/pricing, and revenue/collection reporting.
- Team invitations, role-aware workspace access, audit events, and approval records.
- Global services/provider marketplace and property search surfaces.
- Admin and provider dashboards.
- Test-mode Stripe checkout and webhook functions deployed in Supabase.
- Agent queue table and service-role-only claim function.

Documented or observed gaps:
- No deployed worker consumes the agent queue.
- Automation and approval records do not yet execute scheduled or external actions.
- Provider OAuth, encrypted third-party credentials, social publishing, and transactional email are not configured.
- External outreach is not enabled.
- Stripe is test mode; live billing, tax, refunds, disputes, marketplace payouts, and verified entitlement enforcement are not production-enabled.
- Browser-level and live database workflows have not been verified in this audit.

## High-priority findings

### P0 — Production database unavailable for safe schema audit
Supabase project `mbubkkhpmfkripcycxbw` (`socialos-production`, region `ap-south-1`) was initially `INACTIVE`. The restore request was accepted after user approval, but the latest status is `COMING_UP`; table listing, migration listing, and advisor checks have not yet been completed. Do not interpret unavailable checks as passing.

**Action/status:** user approved restoration. The organization reports the Free plan; a restore-specific price estimate is not exposed by the connected tools, so usage beyond included limits cannot be ruled out. Restore was requested and accepted; latest status `COMING_UP`. Once `ACTIVE_HEALTHY`, perform read-only schema, migration, RLS, grants, function, and advisor audits before any DDL.

### P0 — Privileged Edge Function source is outside Git
Eight deployed Edge Functions were enumerated: `socialos-api`, `socialos-create-checkout`, `socialos-stripe-webhook`, `socialos-sales`, `socialos-sales-console`, `socialos-geo-import`, `socialos-global-catalog-import`, and `socialos-site`. Their source is deployed in Supabase but is absent from the repository tree. This creates source-of-truth drift and makes a clean rebuild, code review, reproducible deployment, and rollback difficult.

**Action:** export and review the deployed source, remove any embedded secrets if present, version it under `supabase/functions/`, pin dependencies, and deploy only from reviewed commits.

### P0 — Import functions use service-role credentials without application-level caller authorization
The deployed `socialos-global-catalog-import` and `socialos-geo-import` functions use `SUPABASE_SERVICE_ROLE_KEY` for database writes and have platform JWT verification enabled, but the inspected handlers do not validate the caller with `auth.getUser()` or check an explicit admin/owner authorization claim before performing privileged imports. Platform JWT verification alone is not a tenant/role authorization policy.

**Action:** make these admin-only operations, validate a real authenticated caller and a server-controlled admin/owner role (not user-editable metadata), add concurrency/idempotency controls and rate limits, and test unauthorized callers. Keep service-role credentials server-side only.

### P1 — Core schema provenance is incomplete in the repository
The 22 checked-in migrations cover audit events, property/marketplace additions, search, and the agent queue. They do not show the complete initial CRM/business schema described by the application. The live migration history has not yet been read because the restored project is still starting, so it is not yet possible to determine whether foundational schema was applied manually, through an untracked migration history, or from another source.

**Action:** once the project reaches `ACTIVE_HEALTHY`, reconcile checked-in migrations against the live migration ledger and schema. Do not replay migrations blindly or reset the database. Create a baseline/provenance record and forward-only migrations only after drift is understood.

### P1 — Static smoke test has fragile over-escaped link/fragment regular expressions
The test script validates page existence, duplicate IDs, inline JavaScript syntax, local assets, DOM ID references, and required search RPC names. The link/fragment checks appear to use over-escaped word-boundary patterns (for example `\\b` in regex literals), which can match a literal backslash rather than a word boundary. As a result, some new-tab and fragment checks may not execute as intended.

**Action:** correct the regular expressions and add test fixtures that prove broken fragments and unsafe new-tab links fail. Keep static smoke tests, but add real browser and backend integration tests.

### P1 — Frontend is not yet the selected target architecture
The deployed application is 8 static HTML pages with large inline scripts and duplicated styles/client setup. There is no React/TypeScript build system, typed API layer, shared design system, or automated dependency management.

**Action:** migrate incrementally to React + TypeScript, shared routing/layout/components, generated Supabase database types, and pinned dependencies. Preserve existing URLs and workflows during migration; do not replace working pages wholesale before feature parity.

### P1 — CORS policy is broad on authenticated APIs
The inspected `socialos-api` and `socialos-sales` handlers use wildcard `Access-Control-Allow-Origin: *`. They do validate bearer sessions with `auth.getUser()`, so wildcard CORS is not itself an authentication bypass, but it unnecessarily allows browser origins outside the intended SocialOS domains to call the API.

**Action:** define an explicit production origin allow-list, retain non-browser server access where needed, and test preflight/error paths.

### P2 — CI currently checks static structure, not business correctness
The quality workflow runs the static smoke script. The Pages workflow also runs it before deployment. No automated tests currently exercise authentication, tenant isolation, RLS, CRM CRUD, provider enquiry flow, property search, Stripe webhook lifecycle, queue retry/lease behavior, or browser accessibility/responsiveness.

**Action:** add unit, integration, RLS-negative, browser end-to-end, and security regression tests with seeded disposable test data.

### P2 — External dependencies are not pinned end-to-end
The browser references Supabase JS via a floating major-version CDN URL. The repo has no lockfile or dependency audit workflow. Edge Function dependencies include some pinned packages, but source is not version-controlled.

**Action:** pin frontend and server dependencies, add lockfiles and automated dependency/security scanning, and use reproducible builds.

## Deployment and pull request status

- GitHub Pages is configured to deploy the `web/` directory on pushes to `main`.
- The Pages workflow uses GitHub Actions; live deployment success was not verified as part of this audit.
- The repository's main commit status returned `pending` with zero reported status contexts at audit time.
- PR #3 (`Improve property and marketplace search controls`) remains open and unmerged. It should be reviewed and either merged after its checks pass or its changes selectively carried into this rebuild branch. Do not silently discard it.

## Production data preservation controls

Until a reviewed migration plan is approved:
1. Do not reset, pause, delete, seed, truncate, or recreate the production database.
2. Do not replay existing migrations against production.
3. Do not change production RLS policies, secrets, OAuth connections, Stripe mode, or webhook configuration.
4. Do not send customer messages, publish campaigns, charge cards, or issue refunds.
5. Build against a separate Git branch and use a disposable Supabase development branch/project only after its cost and isolation are confirmed.
6. Back up and verify restore capability before any production schema change.

## Phased implementation plan

### Phase 0 — Audit and environment readiness
- Complete the read-only production schema/RLS/function inventory when Supabase is available.
- Export and version deployed Edge Function source.
- Reconcile migration history and document production data/backup boundaries.
- Fix and extend static smoke tests.
- Establish a disposable development environment and CI baseline.

### Phase 1 — Frontend foundation
- Introduce React + TypeScript, Vite, pinned dependencies, and a lockfile.
- Build shared application shell, routing, responsive design system, auth/session handling, typed data access, error/loading/empty states.
- Port existing pages incrementally, preserving URL compatibility and behavior.
- Add component, unit, and browser smoke tests.

### Phase 2 — Core revenue workspace
- Complete tenant-scoped business setup, CRM/contact identity, lead capture, follow-up tasks, pipeline, services, orders, payments, cash collection, and analytics.
- Verify RLS and cross-tenant negative tests for every data path.
- Keep external messaging disabled by default.

### Phase 3 — Marketplace and property workflows
- Complete provider onboarding, verification/review, public search, enquiry consent, owner inbox, listing lifecycle, and search relevance.
- Add abuse controls, moderation/audit events, and data-retention rules.

### Phase 4 — Automation and AI execution
- Version agent contracts and Edge Functions.
- Add a worker with bounded retries, idempotency, lease recovery, observability, quotas, and dead-letter handling.
- Require explicit approvals for outbound messages, publishing, spending, refunds, and sensitive changes.

### Phase 5 — Monetisation and production release
- Validate pricing with customers before treating plan prices as real.
- Complete subscription entitlements, billing portal, tax/refund/dispute operations, and financial reconciliation before live Stripe.
- Run security, performance, accessibility, restore, incident-response, and production acceptance tests.
- Release gradually with rollback and monitoring.

## Immediate blocker / next required authorization

The production Supabase restore request has been accepted with user approval, but the project remains `COMING_UP`; a complete live schema and RLS audit cannot yet be certified. The organization reports the Free plan, but a restore-specific cost estimate was unavailable. No SQL, migrations, data writes, or production configuration changes have been performed. Wait for `ACTIVE_HEALTHY` before read-only database inspection.
