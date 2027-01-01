# SocialOS production-readiness assessment

**Assessment date:** 2026-12-29  
**Repository baseline:** `main` at `73c529bc9bd47c00f6bcbe0913a1e7b5ce866242`  
**Supabase project:** `socialos-production` (`mbubkkhpmfkripcycxbw`, `ap-south-1`)  
**Decision:** **NOT APPROVED FOR GENERAL AVAILABILITY**

This is a read-only assessment and release-control document. It does not change production configuration, database state, secrets, billing, deployed functions, or customer data.

## Executive summary

The production Supabase project is reachable and reports `ACTIVE_HEALTHY` on PostgreSQL 17.11. The database tables inspected across `public`, `private`, and `bgn` have RLS enabled. Supabase's current issue feed returned no critical-severity findings.

That is not enough to certify the product. SocialOS remains blocked from a general-availability release by migration-history/source drift, unresolved security warnings, incomplete end-to-end verification, and unverified parity between deployed Edge Functions and reviewed source.

## Verified live baseline

| Area | Observation | Release interpretation |
|---|---|---|
| Supabase health | `ACTIVE_HEALTHY`, PostgreSQL 17.11, `ap-south-1` | Infrastructure is reachable; not an application SLO certification. |
| RLS | All inspected ordinary tables in `public`, `private`, and `bgn` have RLS enabled. | Positive baseline. RLS policies still need adversarial tenant tests. |
| Edge Functions | 12 functions reported `ACTIVE`. | Deployed version/source parity and handler behavior remain to be verified. |
| Migration ledger | 93 live migration entries. | Does not match the repository's 40 SQL migration files on `main`. |
| Supabase advisories | No critical-severity findings. Seven issue categories remain at warning/info severity. | Warnings require disposition; absence of critical lint results is not a penetration test. |
| GitHub branch controls | `main` is not protected; required status checks are off. | A passing PR workflow is not currently enforced as a merge prerequisite. |
| CI coverage | Current quality workflow runs static page checks and source-level integration/security contracts. | No authenticated browser E2E, live tenant-isolation suite, load/fault test, or restore drill is evidenced. |

## Current Supabase findings

The current Supabase issue feed reported:

### Security warnings

1. `public.bgn_public_news_feed()` is executable by `anon` as a `SECURITY DEFINER` function.
2. Six `SECURITY DEFINER` functions are executable by `authenticated`: `bgn_create_news_draft`, `bgn_create_news_drafts`, `bgn_founder_dashboard`, `bgn_update_lead_status`, `socialos_approve_content_post`, and `socialos_schedule_content_post`.
3. Leaked-password protection is disabled in Supabase Auth.

These are review findings, not proof of an exploit. For every definer function, verify the function body, fixed `search_path`, explicit caller/tenant/role checks, input bounds, and exact EXECUTE grants. Then test anonymous denial, cross-tenant denial, insufficient-role denial, and authorized success. Do not blanket-revoke grants or convert functions to invoker without checking legitimate call paths.

### Security / performance information findings

- 23 tables in the `bgn` schema have RLS enabled but no policies. This is fail-closed for ordinary roles, but must be confirmed as intentional and compatible with the actual server-side access model.
- Five multiple-permissive-policy findings affect marketplace/property tables.
- 38 foreign keys lack covering indexes.
- 102 indexes are currently reported unused. Do not drop them based on this snapshot alone; usage statistics can reset and some indexes serve rare critical paths.

## P0 release blocker: migration provenance

The live migration ledger contains **93 entries**, while Git `main` contains **40 SQL migration files**. The previous repository audit (2026-12-24) documented substantial missing migration source and version mismatches. The live count has since increased, so the previous detailed reconciliation matrix must be refreshed against the current 93-entry ledger before any migration operation.

Required work:

1. Export a fresh read-only snapshot of the live migration ledger and schema object definitions.
2. Recover original migration SQL from full Git history, PR refs, approved backups, or documented external change records.
3. Map every live migration version to exact SQL bytes/checksum or a signed-off external-application record.
4. Compare current live schema objects (tables, columns, constraints, indexes, policies, grants, views, functions, triggers, extensions) to the reconstructed source baseline.
5. Replay the reconstructed history in a disposable local/staging database and verify the resulting schema.
6. Have a second engineer review the provenance matrix and any forward-only repair migration.

**Prohibited until this is complete:** migration replay, `db push`, migration repair, database reset, deleting/renaming migration files to force matching counts, or production DDL.

## Product and operational release blockers

- **Tenant isolation:** run at least two synthetic tenants through browser, RPC, and Edge Function paths. Prove cross-tenant reads, writes, IDs, task history, uploads, and admin actions are denied.
- **Authentication:** test signup, email confirmation, sign-in, sign-out, refresh, password reset, recovery, expired sessions, and authorization changes after token refresh. Enable leaked-password protection only after testing the complete password lifecycle in staging.
- **AI cost controls:** keep inference disabled unless per-tenant quotas, durable usage ledger, hard spend ceilings, request limits, provider timeout/cancellation, idempotency, output validation, abuse controls, and customer-visible limits are implemented and tested.
- **Publishing/OAuth:** do not represent social publishing as live until provider OAuth state/redirect validation, encrypted token storage, scope minimization, revocation, approval-bound payload integrity, idempotent jobs, retries, and provider contract tests pass.
- **Workers/agents:** queue schema and source code do not prove a production worker is consuming jobs. Verify atomic claims, expiring leases, retry ceilings, dead-letter handling, idempotency, tenant budgets, allow-listed tools, and human approval for external side effects.
- **Billing:** keep Stripe in test mode until webhook signature/idempotency/replay tests, subscription entitlement enforcement, cancellation/past-due handling, reconciliation, refund/dispute operations, and customer support procedures pass. Live billing requires a separately approved budget and launch.
- **Observability:** define availability and latency SLOs, structured request IDs, redaction rules, error/queue/payment alerts, audit retention, incident ownership, and rollback runbooks.
- **Recovery:** prove backup restoration into an isolated project and record RPO/RTO. A configured backup is not a restore test.
- **Frontend:** run authenticated browser tests across mobile/desktop for the critical customer journeys, keyboard navigation, accessible forms, loading/empty/error states, and broken links.
- **Commercial readiness:** validate one narrow customer segment with paid pilots, onboarding, support, cancellation, privacy terms, and a measured unit-economics model before broad launch.

## Minimum release acceptance checklist

A production release must not be marked ready until each item has evidence attached to the release PR:

- [ ] Migration provenance matrix reconciled for all 93 live entries; clean disposable replay succeeds.
- [ ] Fresh schema/grant/RLS/function inventory reviewed by a second engineer.
- [ ] All current Supabase security warnings have tested dispositions; no unexplained critical/high findings.
- [ ] Two-tenant negative and positive authorization tests pass against staging.
- [ ] Signup, session, password reset, and recovery E2E pass.
- [ ] Critical browser journeys pass on mobile and desktop.
- [ ] Every deployed Edge Function version is matched to reviewed source and tested configuration.
- [ ] AI generation and publishing remain fail-closed unless their specific cost/safety gates pass.
- [ ] Billing lifecycle and webhook replay tests pass in Stripe test mode.
- [ ] Monitoring, alert routing, incident response, rollback, and restore drills are demonstrated.
- [ ] Accessibility and performance budgets are met on representative devices/network conditions.
- [ ] Legal/privacy, support, pricing, tax, and customer onboarding materials are reviewed.
- [ ] GitHub branch protection requires successful quality/security checks and review before merge.
- [ ] Explicit release approval is recorded.

## Safe execution sequence

1. Preserve `main`; work only in reviewed branches and PRs.
2. Complete migration provenance and security review before touching production schema.
3. Create an isolated staging environment with synthetic data and no production secrets.
4. Add real browser, RLS, Edge Function, migration replay, dependency/secret scanning, accessibility, and fault-recovery tests.
5. Close the security and operational blockers with reviewed changes.
6. Run a small, invitation-only pilot with billing and external side effects deliberately gated.
7. Complete release acceptance evidence and request explicit approval for production deployment.

## Scope and limitations of this assessment

- Read-only GitHub and Supabase inspection was performed on 2026-12-29.
- No production SQL/DDL, migration, Auth setting, secret, billing setting, Edge Function deployment, or customer data was changed.
- The static and integration test files were inspected, but their CI result was not represented as a new successful test run in this assessment.
- This document is not a penetration test, legal opinion, compliance certification, or availability guarantee.
