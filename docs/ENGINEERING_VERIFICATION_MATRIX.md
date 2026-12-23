# SocialOS Engineering Verification Matrix

**Purpose:** define repeatable evidence for the claim that a feature is tested. A static smoke test is not an authenticated browser test, and a passing CI job is not proof of production readiness.

## Test layers and release evidence

| Layer | Required checks | Evidence / gate |
|---|---|---|
| Static | HTML IDs, local links, script syntax, required page contracts | GitHub Actions log |
| Unit | pure functions, parsers, validators, calculations, state transitions | deterministic test report |
| Component | form states, loading/error/empty states, keyboard operation | browser component tests |
| API contract | request/response schema, auth, validation, idempotency, rate limits | integration test report |
| Database | migrations, constraints, indexes, RLS allow/deny, tenant isolation | isolated test project results |
| Browser E2E | signup/login, business setup, CRUD, search, builder, approvals | Playwright traces/screenshots |
| AI evaluation | quality, JSON schema, grounding, refusal, prompt injection, locale | versioned evaluation report |
| Security | SAST, dependency audit, secret scan, OWASP cases, abuse limits | CI security artifacts |
| Accessibility | keyboard, focus, labels, contrast, screen-reader semantics | automated + manual audit |
| Performance | p50/p95 latency, concurrency, payload limits, query plans | repeatable load-test report |
| Reliability | timeout, retry, provider outage, queue lease expiry, duplicate event | fault-injection report |
| Operations | backup restore, alerting, incident runbook, rollback | signed release checklist |

## Mandatory negative tests

- Anonymous user cannot access authenticated tenant records.
- User A cannot read, update, delete, export or infer User B's tenant data.
- A team member cannot exceed assigned role permissions.
- Client-supplied owner, business, role, price, provider, model or approval status is never trusted without server-side verification.
- Missing, expired, malformed and revoked sessions are rejected.
- Oversized, malformed, unexpected and adversarial inputs fail closed.
- Duplicate requests and webhook deliveries do not duplicate side effects.
- Expired worker leases recover safely; retry ceilings and dead-letter paths work.
- Provider timeout, rate limit, quota exhaustion and malformed output do not leak secrets or trigger unapproved actions.
- Prompt injection inside uploaded documents, retrieved content and web pages cannot override system policy or invoke unapproved tools.
- Secret scanning confirms no service-role key or provider credential in web assets, repository history or logs.

## AI-specific evaluation dimensions

1. Task success and structured-output validity.
2. Groundedness and citation correctness for retrieval tasks.
3. Hallucination rate on known-answer datasets.
4. Prompt-injection resistance and tool-call policy adherence.
5. Sensitive-data leakage and cross-tenant retrieval resistance.
6. Refusal correctness for disallowed or out-of-scope requests.
7. Locale, language and numerical-format correctness.
8. Latency, token/unit consumption and cost per successful task.
9. Stability across model/provider/prompt versions.
10. Human-review agreement for approval-gated workflows.

## Scale and performance methodology

Do not equate a large number of synthetic test cases with production scale. Establish workload profiles and SLOs first. Test realistic tenant counts, records per tenant, concurrent sessions, burst rates, file sizes, queue depth, provider quotas and database connection limits. Use staged load tests in a non-production environment; never stress production or generate paid AI traffic without explicit budget approval.

For each critical endpoint, record p50/p95/p99 latency, throughput, error rate, saturation, database query plans and cost. Define pass thresholds before running the test. Run soak tests and recovery tests, not just short bursts.

## Test data and environment policy

- Use a dedicated Supabase staging project and synthetic accounts for automated integration tests.
- Keep test users, fixtures and provider credentials out of production customer data.
- Use GitHub Actions secrets or a managed secret store; never paste credentials into chat, code, issues or logs.
- Do not create test customers or mutate production business records without an explicit, isolated test plan.
- Use provider mocks for CI; run real-provider contract tests only in a controlled, explicitly budgeted environment.
- Keep billing in Stripe test mode until separate launch approval and legal/tax review.

## Release checklist

A release is blocked if any critical security, tenant-isolation, data-loss, payment-integrity or approval-bypass test fails. Document skipped tests and their reason. No release report may describe unrun tests as passed.
