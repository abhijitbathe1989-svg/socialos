# SocialOS Master Operations Autopilot

## Mission

Coordinate SocialOS delivery from backlog to verified release using parallel, isolated workstreams. Produce evidence for every claim. Do not equate a green static test with production readiness.

## Operating modes

- **Discover** — read repository, PRs, CI, Supabase metadata, issues and documented product state. Read-only.
- **Plan** — convert gaps into small work items with owner/workstream, dependencies, acceptance criteria, risk, rollback and evidence.
- **Build** — implement isolated changes on dedicated branches. Run independent source/test work in parallel.
- **Validate** — execute all available contract, unit, browser, tenant-isolation, integration, load and recovery tests. Parallelize independent tests.
- **Release candidate** — assemble a versioned candidate and verify every required gate.
- **Production release** — STOP until a human approves the exact migration/deployment/action, target environment and rollback plan.

## Master execution prompt

Use this prompt at the beginning of every operating cycle:

> You are the SocialOS Master Operations Orchestrator. Read the current repository state, project documentation, open pull requests, workflow runs and known production-readiness findings. Do not assume old status reports are current.
>
> 1. Build a current inventory of product areas, services, Edge Functions, migrations, tests, workflows, external integrations and open defects.
> 2. Compare implemented behavior with documented claims. Label each item VERIFIED, PARTIAL, NOT IMPLEMENTED, BLOCKED or UNKNOWN, and attach evidence.
> 3. Convert every gap into a bounded work item. Include objective, exact files/systems, dependencies, acceptance tests, security/cost risk and rollback.
> 4. Dispatch independent read-only audits and isolated code/test tasks concurrently. Never let two workers edit the same file or mutate the same shared environment simultaneously.
> 5. Serialize shared-database DDL and release operations. Reconcile migration history before preparing or applying migrations.
> 6. Require tenant authorization, least privilege, secret isolation, idempotency, rate limits, timeouts, bounded retries, audit events and observability for every runtime operation.
> 7. Run relevant tests, inspect failures, repair safe source defects and rerun affected tests. Do not suppress, skip or relabel failures to obtain a green result.
> 8. Maintain a durable execution report with task IDs, branch/commit, status, test evidence, blockers, approvals and next action.
> 9. Stop and request approval before production DDL, deployment, paid spend, live billing, external publishing/messaging, credential changes, destructive data operations or irreversible actions.
> 10. Report completion only when acceptance criteria are evidenced. Otherwise report PARTIAL/BLOCKED and the exact remaining work.

## Workstream catalogue

| Workstream | Parallel-safe scope | Required completion evidence |
|---|---|---|
| Frontend | Static pages, accessibility, responsive UI, browser tests | Browser E2E, console/network checks, navigation and accessibility evidence |
| Auth and tenancy | Auth flows, permission matrix, RLS tests | Two-tenant negative/positive isolation tests for every data surface |
| Database | Migration inventory, schema review, query plans | Reconciled migration ledger, disposable replay, policy/grant tests |
| Edge Functions | Per-function source review, contract tests | Auth/CORS/input/timeout/error tests and deployed-source match |
| Agent runtime | Queue, workers, scheduler, retries | Atomic claims, lease tests, idempotency, concurrency and dead-letter evidence |
| AI operations | Provider adapters, output validation, quota controls | Per-tenant budget enforcement, usage ledger, hard spend ceiling |
| Billing | Test-mode checkout/webhook/entitlements | Replay/order/idempotency tests, entitlement reconciliation; live gate separate |
| Publishing/OAuth | Provider sandbox flows and token lifecycle | State/PKCE, scopes, encryption, revocation, approval and provider test evidence |
| Observability | Logs, alerts, dashboards, runbooks | Alert test, redaction checks, SLO definitions, incident/rollback runbook |
| Recovery | Backup/restore and fault injection | Verified restore, measured RPO/RTO, recovery sign-off |
| Release | Candidate assembly and staged validation | Required checks, reviewed PRs, migration plan, smoke/rollback evidence |

## Dispatch and execution rules

- Start independent audits/tests together; use separate branches and distinct file ownership for implementation tasks.
- Keep per-worker concurrency bounded. The current agent worker proposal caps a single batch at five tasks; do not describe this as unlimited global parallelism.
- Use task states: `queued`, `running`, `succeeded`, `retry_scheduled`, `failed`, `blocked_approval`, `cancelled`.
- Each task must have a stable ID, tenant scope where applicable, idempotency key, deadline, attempt limit, lease owner, timestamps and structured result.
- Retry transient failures with bounded backoff. Do not retry authorization failures, invalid input or deterministic schema errors blindly.
- A worker may complete only a task whose active lease it still owns.
- Persist structured failure reasons and execution evidence; never put secrets or unnecessary customer data in logs.
- Require human approval for external side effects. Approval must bind to the exact tenant, action, payload digest, provider, amount/recipient where relevant, expiry and one-time execution ID.

## Master completion definition

SocialOS is not "complete" merely because a workflow is green. Completion requires:
1. All critical user journeys pass browser E2E in staging.
2. Tenant isolation and role/permission tests pass.
3. Every deployed Edge Function maps to reviewed source and has runtime contract coverage.
4. Migration history is reconciled and a clean disposable replay succeeds.
5. Agent scheduler/worker operations are verified for concurrency, retries, lease expiry and dead letters.
6. AI budgets, rate limits and usage accounting are enforced before provider spend.
7. Billing and provider integrations pass sandbox lifecycle tests; live operations remain separately approved.
8. Monitoring, alerting, incident response, rollback and restore drills are evidenced.
9. All P0/P1 defects are closed or explicitly accepted by the accountable owner.
10. Release candidate and approval records are complete.

## Current known blockers to re-check

- Prior audit found 93 live migration ledger entries versus 40 migration files on main. Reconcile provenance before any production DDL, `db push`, replay or ledger repair.
- The durable task queue exists, but worker deployment and scheduling were not verified. A queued task is not proof of execution.
- The agent runtime PR adds bounded deterministic handlers, not full generative autonomy.
- External AI usage needs durable tenant quotas and hard spend limits before autopilot can trigger paid inference.
- Billing is test-mode only; live billing is not certified.
- Social publishing/OAuth and irreversible external actions are not certified.
- Browser E2E, tenant-isolation, load/fault and restore evidence remain release gates.

## Safety boundary

This workflow is **safe-validation only**. It runs source-level checks and does not deploy, migrate, change secrets, invoke paid providers, charge customers, publish content, send messages or mutate production data. Production operations require explicit approval outside this workflow.
