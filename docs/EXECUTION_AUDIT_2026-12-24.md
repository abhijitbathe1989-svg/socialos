# SOCIAL OS — Autonomous Execution Baseline

**Audit date:** 2026-12-24  
**Repository:** https://github.com/abhijitbathe1989-svg/socialos  
**Audited branch:** `main`  
**Audited HEAD:** `73c529bc9bd47c00f6bcbe0913a1e7b5ce866242`  
**Supabase project:** `socialos-production` (`mbubkkhpmfkripcycxbw`), region `ap-south-1`  
**Method:** read-only GitHub and Supabase inspection. No production data, schema, secrets, billing mode, or deployed functions were changed.

## Executive assessment

SocialOS has a functioning product foundation and an active production Supabase project, but it is not yet certified as a secure, autonomous, revenue-ready business operating system. The current product is a static multi-page web application backed by Supabase. Several roadmap capabilities are still scaffolds or manual workflows.

The most important newly verified engineering issue is **migration provenance drift**: the live Supabase migration inventory contains 74 entries, while the Git `main` migration directory contains 40 files. Thirty-eight migration names appear in both inventories, but only 21 have matching version identifiers; 36 live migration names have no same-named file in Git, and two Git migration files have no same-named live ledger entry. This must be reconciled before any migration replay, reset, schema refactor, or production DDL.

## Verified repository and deployment baseline

- GitHub repository is public; default branch is `main`; current HEAD at audit time is `73c529bc9bd47c00f6bcbe0913a1e7b5ce866242`.
- Git tree contains 40 SQL migration files, 11 Supabase Edge Function source directories, two test scripts, and two GitHub Actions workflows.
- Latest observed `main` quality and Pages deployment workflow runs on 2026-12-23 completed successfully. This is CI evidence for the configured checks, not production acceptance evidence.
- Current production Supabase status is `ACTIVE_HEALTHY`, PostgreSQL 17.11, region `ap-south-1`.
- Live Supabase Edge Function inventory contains 12 active functions. Several deployed versions have advanced beyond the checked-in deployment inventory snapshot; source/version parity must be verified before redeploying.
- Four open PRs were observed: #22 agency content/publishing MVP, #17 responsive navigation/accessibility, #16 disabled-by-default AI gateway scaffold, and #7 business operating model.

## Findings and priorities

### P0 — Migration provenance and drift (release blocker)

Live migration inventory: 74 entries. Git `main`: 40 files. Only 21 version identifiers match exactly. Thirty-eight migration names match across the two inventories, but 17 of those have different version identifiers. Thirty-six live migration names have no same-named Git file; two Git files have no same-named live ledger entry.

**Required action:** reconstruct the canonical migration history from Git history, deployed schema, and the live migration ledger. Determine whether discrepancies are timestamp renames, dashboard-applied SQL, branch-only migrations, or missing source files. Preserve all deployed behavior. Create a signed-off provenance matrix and forward-only repair migrations only after a schema diff. Never replay, reset, or delete production migrations to make counts match.

### P0 — Private audit table RLS disabled (defense-in-depth blocker)

Supabase's live security check flags `private.platform_admin_audit` as having RLS disabled. The live ACL inspection found only the `postgres` role with direct table privileges; no direct `anon` or `authenticated` table grants were found. This reduces evidence of direct Data API exposure but does not remove the RLS defense-in-depth finding.

**Required action:** inspect all callers, triggers, schema usage grants, and service-role access. Define the intended append-only audit access model, then enable RLS with policies appropriate to that model and test the owner/service/admin paths. Do not apply the generic one-line remediation without confirming policies and write paths.

### P1 — Leaked-password protection disabled

Supabase Auth reports leaked-password protection disabled.

**Required action:** enable it in Auth security settings after confirming password policy and testing signup, sign-in, password reset, and recovery flows. This is a dashboard setting, not a repository code fix.

### P1 — Security-definer content workflow RPCs

The live linter flags `public.socialos_approve_content_post(uuid)` and `public.socialos_schedule_content_post(uuid,timestamptz)` because authenticated users can execute SECURITY DEFINER functions. Source inspection shows explicit business-role checks (owner/admin/manager), content-state checks, and a constrained search_path. The warning is therefore not proof of an authorization bypass, but these public RPC boundaries require focused adversarial tests and review of every helper they call.

**Required action:** test anonymous denial, cross-tenant denial, insufficient-role denial, invalid-state denial, and authorized success. Keep SECURITY DEFINER only if required; otherwise prefer SECURITY INVOKER or restrict execution grants.

### P1 — Public property view

The live `public.published_property_listings` view currently has `security_invoker=true` and `security_barrier=true`; `anon` and `authenticated` have SELECT, while the base table has RLS policies limiting public rows to published and verified listings. This indicates the previously documented view-security blocker has been addressed in the live database. Validate the public query and private-column exclusion with anonymous and authenticated test roles before closing the finding.

### P1 — AI content generation controls

The deployed content-generation function authenticates the user and checks business campaign permission before calling OpenAI. However, the reviewed implementation does not show per-tenant rate limits, hard spend budgets, idempotency, usage metering enforcement, or a bounded provider timeout. It is a single-purpose content generation endpoint, not the full provider-neutral AI gateway and agent runtime described in the architecture.

**Required action:** keep inference disabled or tightly gated until quotas, spend caps, request limits, provider timeout/cancellation, schema validation, usage ledger, prompt-injection tests, output safety evaluation, and tenant isolation tests are in place. Do not add paid provider spend without explicit budget approval.

### P1 — OAuth and publishing release gates

OAuth and website publishing functions are active with gateway JWT verification disabled by design for callback/public-read paths. The handlers must enforce their own authentication/state/signature checks. Review exact redirect URI allow-lists, state expiry and single-use semantics, provider scopes, PKCE where supported, encrypted token storage, revocation, origin restrictions, and provider-specific approval requirements. Social content approval/scheduling records do not establish that real provider publishing is operational.

### P1 — Worker and automation runtime

The durable agent queue is present and locked down for client access, but the repository's own architecture and README state that no production worker is consuming jobs. Approval records and automation rules are not proof of external action execution.

**Required action:** design a bounded worker with atomic claims, expiring leases, idempotency, retry ceilings, dead-letter handling, per-tenant budgets, tool allow-lists, approval-bound payload hashes, observability, and recovery tests. Start with read-only/draft-only tasks.

### P2 — Test coverage and release certification

The current CI runs static navigation/page checks and source-level integration/security contract assertions. It does not provide authenticated browser E2E, live RLS allow/deny tests, cross-tenant tests, provider contract tests, load/fault injection, backup restoration evidence, or a full WCAG audit.

**Required action:** add disposable staging environments and synthetic users; add Playwright E2E, database/RLS tests, Edge Function tests, dependency/SAST/secret scanning, accessibility, load, fault-recovery, and backup-restore drills. Never run load tests or paid provider calls against production without explicit approval.

### P2 — Frontend architecture and product focus

The product remains a static multi-page HTML/CSS/JavaScript frontend. A React/TypeScript migration may improve maintainability, but should be incremental and only after migration provenance and core workflows are stabilized. Preserve existing URLs and feature parity. The immediate business focus should be one reliable service-business workflow rather than treating every marketplace and global catalog surface as production-ready.

## Current product capability boundaries

- CRM, leads, follow-up tasks, campaigns, business profiles, analytics, marketplace, properties, admin, website builder, and billing surfaces have code/schema foundations.
- Campaign publishing to social networks is not certified as operational.
- AI task queue consumption is not certified as operational.
- Stripe is test-mode only; no live billing activation is authorized by this audit.
- Pricing remains a hypothesis until validated through paying pilot customers.
- Marketplace provider verification, disputes, commissions/payouts, and regulated-sector checks require operational and legal processes.

## Execution plan

1. **Contain and baseline:** preserve main; export backups and verify restore capability; snapshot live schema, grants, RLS, functions, secrets inventory metadata, deployment versions, and logs without exposing secret values.
2. **Reconcile migrations:** build the migration provenance matrix; compare Git SQL to live definitions; recover missing migration source from Git history or approved database exports; document irrecoverable gaps.
3. **Close security findings:** private audit RLS design; leaked-password protection; security-definer review; public view tests; OAuth and function authorization tests.
4. **Establish staging:** isolated Supabase staging project/branch only after cost and isolation are understood; synthetic users and data; no production customer records.
5. **Automate verification:** browser E2E, tenant-isolation tests, Edge Function contracts, migration replay tests, SAST/dependency/secret scans, accessibility, performance and reliability.
6. **Complete core operations:** AI quotas/metering, queue worker, approvals, publishing adapters, integration token lifecycle, billing entitlements and customer self-service.
7. **Commercial pilot:** one narrow customer segment, onboarding, measurable activation/retention/conversion, validated pricing, support and compliance operations.
8. **Release certification:** restore drill, rollback plan, monitoring/alerts, incident runbooks, security sign-off, legal/tax review, and explicit production release approval.

## Actions not taken

- No production SQL or schema change.
- No migration replay, reset, or deletion.
- No RLS policy change or Auth setting change.
- No secret retrieval or modification.
- No live Stripe or social publishing action.
- No Edge Function redeployment.
- No PR merged.
- No claim that browser E2E, penetration testing, load testing, or restore drills have passed.

## Acceptance criteria

SocialOS should not be described as production-certified until migration provenance is reconciled, all critical security findings have a tested disposition, two-tenant RLS negative tests pass, critical user journeys pass in a browser, all deployed functions match reviewed source, worker/approval behavior is verified, billing remains safely test-mode until explicitly approved, and rollback/restore evidence is recorded.


## Migration provenance follow-up
A separate branch-wide reconciliation inventory is recorded in [MIGRATION_PROVENANCE_RECONCILIATION.md](MIGRATION_PROVENANCE_RECONCILIATION.md). The scan checked all current repository branches, not only `main`: the same 36 live migration names remain absent by basename. The report also enumerates all 17 matching-name/version mismatches and the two Git-only migration files. Full historical Git object recovery and schema comparison are still required.
