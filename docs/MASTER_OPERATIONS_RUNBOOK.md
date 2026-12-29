# Master Operations Runbook

This document defines the control plane for SocialOS delivery and operational automation.

## Execution lifecycle

`DISCOVER → PLAN → DISPATCH → EXECUTE → VERIFY → REPAIR → VERIFY → REPORT`

A release may proceed only through a separate, human-approved release gate.

## Autopilot loop

1. Refresh GitHub, CI, repository, Supabase and integration inventories.
2. Normalize findings into work items with unique IDs and explicit dependencies.
3. Run independent audits and tests in parallel.
4. Assign code changes to isolated branches and file ownership domains.
5. Run validation automatically on pull requests and main-branch pushes.
6. Re-run affected checks after safe repairs.
7. Publish a status report with evidence, unresolved blockers and approvals required.

## Parallelism policy

- Parallel: static checks, independent contract tests, frontend review, per-function security review, docs consistency and isolated code changes.
- Bounded parallel: agent tasks, provider requests and tenant-scoped background jobs; enforce queue caps, timeouts and rate limits.
- Serial: DDL against one database, migration ledger repair, production deployment, secret rotation, live billing activation and external side-effect release.
- Never run two migrations concurrently against the same database or allow concurrent workers to complete a task after lease loss.

## CI implementation

The `.github/workflows/master-operations.yml` workflow runs frontend/static, integration/security, and optional agent-runtime and AI-departments contract tests as independent jobs. The master gate fails if any executed workstream fails. Missing optional test files are marked skipped; they are not treated as proof of coverage.

## Approval-required actions

- Any production database DDL or migration.
- Any production deployment or configuration/secret change.
- Paid AI/provider usage or new recurring infrastructure.
- Live billing, payments, refunds or payouts.
- External social publishing, email/SMS/WhatsApp or customer outreach.
- Deletion, irreversible changes or bulk customer-data operations.

## Evidence and status

Every work item must record: ID, objective, environment, tenant scope, branch/commit, dependencies, state, start/end time, attempts, test commands/results, logs/links, approval record, rollback and next action.

Allowed states: `queued`, `running`, `succeeded`, `retry_scheduled`, `failed`, `blocked_approval`, `cancelled`.

## Non-goal

This workflow does not itself deploy or schedule the Supabase worker. It is the repository-level orchestration and validation layer. Live autonomous execution requires a separately reviewed scheduler, worker deployment, tenant quotas, audit trail, monitoring and staging proof.
