# SocialOS parallel execution model

**Status:** execution plan, not a claim that all capabilities are implemented or production-enabled.

## Operating rule
Run independent audits, static tests, frontend checks, API contracts, and isolated code work in parallel. Do not run conflicting database migrations, production configuration changes, or deployments in parallel. Database changes must follow one reviewed order because schema dependencies, locks, and migration provenance make concurrent DDL unsafe.

## Workstreams and acceptance evidence

| Workstream | Parallel activity | Required evidence | Current blocker |
|---|---|---|---|
| Frontend | Navigation, accessibility, responsive/browser journeys | Mobile/desktop E2E, keyboard checks, no broken links | Current CI is static checks, not browser E2E. |
| Auth and tenant isolation | JWT, membership, RLS, cross-tenant negative tests | Two-tenant tests across browser, RPC and Edge Functions | RLS enabled does not prove policies are correct; test in isolated staging. |
| Database | Read-only schema inventory and migration provenance | Reconcile all 93 live migration entries; disposable replay | P0: 93 live ledger entries vs 40 SQL migration files on main. No production DDL/db push/repair/reset until reconciled. |
| Edge Functions | Auth, CORS, input limits, provider calls, timeouts, error handling | Each deployed function mapped to reviewed source and integration tests | 13 functions reported ACTIVE; JWT gateway verification disabled on some, requiring verified in-handler auth/signature/state checks. |
| Automation/agents | Queue, atomic claim, leases, retries, idempotency | Worker tests, scheduler, logs and dead-letter evidence | PR #33 is draft, deterministic, not deployed; no scheduler configured; no AI calls. |
| AI generation/sales | Timeouts, output validation, quotas, usage accounting | Durable per-tenant usage ledger, hard spend ceilings, abuse/load tests | External AI calls exist; durable quota/rate-limit control not verified. Keep paid inference gated. |
| Billing | Checkout, portal, webhook replay/order tests | Test-mode lifecycle reconciliation and entitlement tests | Test mode only; no live billing, payouts or tax collection. |
| Publishing/OAuth | State/PKCE, redirect allow-list, token encryption/revocation | Provider sandbox tests and explicit approval for external side effects | Full provider lifecycle and credentials are not certified. |
| Observability/recovery | Logs, redaction, SLOs, alerts, rollback, restore | Alert test, incident runbook, verified restore with RPO/RTO | No verified SocialOS restore drill or complete alert evidence. |
| Release | CI, branch protection, staged rollout | Required checks/review and approved release record | main currently lacks branch protection and required checks. |

## Dependency order
1. Parallel read-only discovery across frontend, deployed functions, Supabase, migrations, CI, billing and OAuth.
2. Parallel isolated implementation branches for browser tests, Edge Function contracts, queue runtime, AI budget controls and observability.
3. Serialize database work: reconcile migration history, prepare one ordered migration series, replay in disposable staging. Never parallelize DDL on one database.
4. Once staging schema is consistent, run browser, two-tenant authorization, Edge Function, test-billing and load/fault tests concurrently.
5. Serialize release: one release candidate, one migration sequence, one deployment window, smoke tests and rollback decision.

## Parallel CI
The quality workflow splits static-smoke and integration-security into independent GitHub Actions jobs. They can run concurrently. Both are read-only and neither deploys nor changes Supabase.

## Safety invariants
- No production migrations or schema repair until all live migration records are reconciled.
- Never put service-role keys, provider secrets, Stripe keys or OAuth tokens in browser code or Git.
- No external publishing, messaging, payments, payouts or other irreversible side effects without provider-specific safeguards and approval.
- No AI provider spend without tenant quotas, request limits, durable usage accounting and hard spend ceilings.
- Workers require atomic claims, expiring leases, retry ceilings, idempotency and dead-letter handling.
- Static tests do not replace E2E, tenant-isolation, penetration, load, recovery or operational verification.
- Production deployment and live billing remain separate approval gates.

## Current implementation truth
The repository README records that automation scheduling is not enabled, queued agent tasks have no deployed worker consuming them, approval records do not execute external actions, provider OAuth is not fully configured, and Stripe remains test-mode only. Do not represent these capabilities as live until completion evidence exists.
