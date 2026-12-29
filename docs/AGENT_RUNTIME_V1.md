# SocialOS Agent Runtime v1 — Implementation Notes

## What this change adds

- `socialos-agent-enqueue`: authenticated tenant-scoped endpoint that accepts only three allow-listed task types and enforces a small per-workspace queue cap.
- `socialos-agent-worker`: private worker endpoint that claims jobs through the existing atomic `claim_agent_tasks` RPC, executes bounded read-only department summaries, and completes/retries tasks under its own lease.
- Contract tests and a GitHub Actions workflow.

## Included task handlers

| Task type | Department | Work performed |
|---|---|---|
| `executive.department_manifest` | Executive | Returns the configured department manifest |
| `sales.pipeline_snapshot` | Sales | Aggregates lead stages and estimated pipeline value from a bounded sample |
| `marketing.campaign_snapshot` | Marketing | Aggregates campaign statuses and channels from a bounded sample |

The v1 worker makes **zero AI-provider calls**. It is a deterministic, no-new-provider-cost foundation, not yet a generative autonomous agent. Customer Success, Product, Finance and Security are represented in the department model but do not yet have task handlers.

## Required preconditions

1. Confirm the existing `agent_tasks` migration is applied in the target Supabase project. Do not assume a source migration is deployed merely because it exists in Git.
2. Deploy both Edge Functions with JWT verification enabled.
3. Configure `SOCIALOS_AGENT_WORKER_SECRET` as a high-entropy server-side Edge Function secret for the worker. Never place it in browser code or Git.
4. Ensure `SUPABASE_SERVICE_ROLE_KEY` is available only in Edge Function runtime secrets. Never expose it to the client.
5. Invoke the worker only from a trusted scheduler or operator that supplies both a valid Supabase service-role JWT and the private `x-socialos-worker-secret` header.
6. Configure a schedule only after monitoring, budget and operational ownership are agreed. This PR does not create a scheduler or enable autonomous execution.

## Current limits

- Enqueue requires an authenticated user and the relevant business permission.
- Maximum 10 queued/running tasks per business; enqueue batch is one task.
- Worker batch maximum is five, with 120-second leases and bounded queue retries.
- Reads are tenant-filtered by `business_id`; no customer messages, publishing, billing, spend, deletion or production configuration changes are performed.
- Results contain aggregate snapshots, not full customer records.
- Unsupported task types fail closed.
- No provider API key, paid model, external action or scheduler is configured by this change.

## Verification

Run:

```bash
node tests/agent-runtime-contract.mjs
```

The GitHub Actions workflow runs the same contract test for changes to these files.

## Next engineering gates

- Add worker integration tests against a disposable Supabase project.
- Add execution audit events and task result retention policy.
- Add a safe UI for task submission and run history.
- Add per-business usage metering and budget enforcement before any model-backed handler.
- Add approval records and immutable payload binding before any external side-effect tool.
