# SocialOS Profit-First Business Plan

**Status:** Proposed operating strategy; commercial assumptions require validation with paying customers.
**Primary objective:** Build a sustainably profitable SaaS business, not maximize feature count or vanity metrics.

## 1. Decision rule

Every feature or expense must support at least one measurable outcome:
- acquire paying customers at a sustainable customer acquisition cost (CAC);
- increase monthly recurring revenue (MRR) or average revenue per account (ARPA);
- improve activation, renewal, retention or expansion;
- reduce support, delivery, infrastructure or payment costs.

Defer features without a clear customer, willingness-to-pay hypothesis and measurable success criterion.

## 2. Initial customer and positioning

Start with a narrow India-first segment: small social-media agencies and service businesses managing multiple client accounts. Validate this segment before expanding to global self-serve customers or enterprise buyers.

Core paid promise: manage multiple brands, plan and approve content, collaborate with clients, and measure campaign activity from one workspace. Do not promise automatic publishing to a platform until that provider integration has passed end-to-end tests and required app approvals.

## 3. Proposed pricing hypotheses

These are test prices, not validated market prices:
- Starter: ₹999/month
- Professional: ₹2,499/month
- Agency: ₹5,999/month

Charge annually only after renewal and value are demonstrated. Consider paid onboarding and managed services only where delivery margins are measured. Meter AI usage and apply per-account quotas and hard spend limits before enabling paid inference.

## 4. Unit economics and break-even

Track monthly:
- MRR and collected revenue (exclude trials, failed payments and taxes collected on behalf of authorities);
- active paying accounts, plan mix, ARPA and expansion revenue;
- gross margin after AI inference, storage, messaging, payment fees and other variable service costs;
- CAC by channel and payback period;
- logo churn, revenue churn, retention and cohort renewal;
- support and onboarding hours per account;
- contribution margin and operating profit.

Formulae:
- MRR = sum of active paid recurring subscription value, normalized monthly.
- Gross profit = net revenue minus direct variable cost of service.
- Contribution after acquisition = gross profit minus variable sales/onboarding costs and CAC amortization policy.
- Operating profit = gross profit minus payroll, marketing, software, support, legal, accounting and other operating expenses.
- Break-even accounts = monthly fixed operating cost / contribution per paying account.

Do not report bookings, pipeline, free users, GMV or annualized run-rate as collected revenue or profit.

## 5. Profit gates

### Gate A — Validate willingness to pay
- Interview at least 20 target agencies/businesses.
- Obtain at least 10 paying pilot accounts before expanding the feature surface.
- Record why each buyer paid, what they use weekly and what would cause cancellation.

### Gate B — Prove delivery economics
- Measure per-account AI and infrastructure costs.
- Set per-plan quotas, rate limits, alerts and hard spend caps.
- Keep inference disabled until usage metering and budget enforcement are tested.
- Ensure each plan has positive contribution margin at realistic usage.

### Gate C — Prove retention
- Track 30/60/90-day activation and renewal cohorts.
- Prioritize onboarding, reliability and core workflows over low-usage features.
- Do not scale paid acquisition until retention and support load are understood.

### Gate D — Scale acquisition
- Test one acquisition channel at a time.
- Require CAC payback within a management-set target (initial hypothesis: 6 months or less).
- Increase spend only when cohort retention, gross margin and payback support it.

### Gate E — Scale operations
- Add international plans, white-label expansion and enterprise controls only after repeatable sales and support processes exist.
- Review profitability by plan, channel and customer segment monthly.

## 6. Product priority order

1. Reliable sign-in, tenant isolation, business workspace and billing.
2. Multi-brand/agency workspace, content calendar, drafts, approval and client collaboration.
3. AI content assistance with usage accounting and strict budget controls.
4. OAuth and publishing for the first two customer-demanded providers; add others based on paid demand and verified API approval.
5. Scheduling, durable workers, retries, idempotency and observability.
6. CRM and lead automation only where it improves conversion or retention.
7. Analytics, white-label and enterprise capabilities based on validated willingness to pay.

## 7. Launch criteria

Do not call the product commercially ready until:
- critical security and tenant-isolation tests pass;
- migrations are reviewed, backed up and explicitly approved before production execution;
- billing, webhook signatures, plan entitlements and cancellation flows pass test-mode end-to-end checks;
- each advertised social integration passes provider-specific end-to-end tests;
- monitoring, alerting, backups, incident ownership and rollback procedures are documented;
- at least 10 paying pilot accounts complete real workflows and provide renewal/retention evidence;
- per-plan contribution margin is positive at observed usage.

## 8. Financial reporting discipline

Publish a monthly management dashboard showing actual collected revenue, MRR, gross margin, operating expenses, operating profit/loss, cash runway, CAC, payback, churn and cohort retention. Separate actuals from forecasts. Reforecast using observed data; do not treat aspirational 10-year scenarios as forecasts.

## 9. Guardrails

- No production deployment, production migration, paid acquisition spend, provider subscription purchase or irreversible operation without specific approval.
- No API keys or credentials in source control.
- No unbounded AI usage or hidden variable-cost features.
- No claims of integrations, automation or revenue outcomes that have not been tested.
- Prefer a smaller product customers renew over a large feature set customers do not pay for.

**Operating principle:** Revenue validates demand; retention validates value; contribution margin validates economics; operating profit validates the business.
