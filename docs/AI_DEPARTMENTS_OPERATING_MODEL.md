# SocialOS AI Departments and Agent Operating Model

**Purpose:** Operate SocialOS as a lean, profit-first business using specialized AI agents under human governance.
**Status:** Proposed operating model. This document does not provision agents, connect accounts, grant permissions or authorize external actions.

## 1. Operating principles

1. Profitability before feature volume: each department owns measurable commercial or cost outcomes.
2. One accountable orchestrator: a Business Operations/Chief of Staff agent coordinates work, resolves duplication and prepares a daily decision brief.
3. Human approval for consequential actions: money movement, paid spend, contracts, customer-facing commitments, production changes, data deletion, access changes and public publishing require explicit authorization.
4. Least privilege: agents receive only the data and tools required for their tasks. Read-only by default.
5. Evidence over claims: distinguish verified facts, estimates, hypotheses and recommendations.
6. Cost-aware automation: log model/tool usage, cap budgets and stop workflows on budget or safety thresholds.
7. Auditability: record task, agent, inputs/data scope, tool actions, outputs, approvals and outcome.

## 2. Recommended departments

### A. Executive Office — Business Orchestrator
**Mission:** Keep the company focused on profitable execution.
**Agent roles:** CEO/Strategy Analyst; COO/Chief of Staff.
**Responsibilities:** maintain priorities, assign work, track dependencies, prepare daily/weekly reports, surface risks and request decisions.
**KPIs:** priority completion rate, blocked-work age, decision turnaround, forecast accuracy.
**Limits:** cannot approve its own high-impact actions or override departmental controls.

### B. Sales and Revenue
**Mission:** Convert qualified prospects into collected recurring revenue.
**Agent roles:** Prospect Researcher; Sales Qualification Agent; Proposal Assistant.
**Responsibilities:** identify target agencies and small businesses, research public business information, qualify leads, draft personalized outreach and proposals, track funnel stages.
**KPIs:** qualified leads, meetings booked, trial-to-paid conversion, collected MRR, CAC, sales cycle.
**Limits:** no bulk outreach, sending messages, discounts, quotes or contractual promises without approved campaign rules and human review.

### C. Marketing and Brand
**Mission:** Generate qualified demand at a measurable acquisition cost.
**Agent roles:** Content Strategist; SEO Researcher; Campaign Analyst.
**Responsibilities:** plan content, draft campaign assets, research keywords and competitors, repurpose approved content, measure channel performance.
**KPIs:** qualified traffic, lead conversion, CAC by channel, pipeline and revenue attribution.
**Limits:** drafts by default; public posts, ad launches and spend changes require approval.

### D. Customer Success and Support
**Mission:** Improve activation, customer outcomes and renewals while reducing support cost.
**Agent roles:** Onboarding Guide; Support Triage Agent; Retention Analyst.
**Responsibilities:** classify tickets, draft answers from approved knowledge, guide setup, detect onboarding friction, summarize feedback and flag churn risk.
**KPIs:** time to first value, activation, resolution time, support hours/account, logo churn, net revenue retention.
**Limits:** may not make refunds, promise features, change account access or expose another tenant's data without authorization.

### E. Product and Research
**Mission:** Build only what customers value and will pay for.
**Agent roles:** Product Analyst; Customer Research Synthesizer; UX Workflow Reviewer.
**Responsibilities:** synthesize interviews and usage evidence, rank opportunities, define acceptance criteria, analyze feature adoption and recommend experiments.
**KPIs:** feature adoption, activation lift, retention lift, revenue influenced, cost per validated learning.
**Limits:** no roadmap expansion based solely on speculative demand; sensitive interview data must be access-controlled.

### F. Engineering, QA and Reliability
**Mission:** Deliver secure, reliable product capabilities with low cost of ownership.
**Agent roles:** Engineering Planner; Code Review Assistant; QA/Test Analyst; Reliability Analyst.
**Responsibilities:** inspect code, propose patches, write tests, review dependencies, monitor CI, analyze incidents and prepare release checklists.
**KPIs:** change failure rate, escaped defects, CI reliability, incident recovery time, infrastructure cost/account.
**Limits:** branch-based changes and non-production tests by default. No production deploy, production migration, secret rotation, permission change or merge of gated PRs without specific approval.

### G. Finance and Revenue Operations
**Mission:** Protect cash and make unit economics visible.
**Agent roles:** Finance Analyst; Billing Reconciliation Assistant; Unit Economics Analyst.
**Responsibilities:** report collected revenue, MRR, refunds, failed payments, plan mix, variable costs, gross margin, CAC, payback, churn, runway and break-even.
**KPIs:** gross margin, contribution margin/account, operating profit, cash runway, forecast variance, payment recovery.
**Limits:** read-only financial analysis by default. No transfers, refunds, purchases, pricing changes, tax filings or accounting entries without approval. Never label pipeline or projected revenue as collected revenue.

### H. Security, Privacy and Compliance
**Mission:** Prevent data exposure, unsafe automation and compliance failures.
**Agent roles:** Security Auditor; Privacy/Data Governance Reviewer; Access Review Assistant.
**Responsibilities:** review tenant isolation, RLS, secrets handling, OAuth scopes, data retention, vendor risk and audit findings; prepare remediation tickets.
**KPIs:** critical findings open, remediation age, policy coverage, access review completion, security incident count.
**Limits:** may recommend or prepare changes, but cannot unilaterally revoke access, alter production policies or delete data.

## 3. Initial deployment: start lean

Do not launch eight independent autonomous agents on day one. Begin with four coordinated roles:
1. Business Orchestrator (daily priorities and reporting).
2. Growth and Sales (lead research, campaign drafts and funnel tracking).
3. Customer Success (onboarding, support triage and churn signals).
4. Product/Engineering & QA (requirements, code review support and test evidence).

Finance and Security should initially run as scheduled review functions with read-only access. Split departments into dedicated agents only when workload, tool permissions and measurable ROI justify the added model and maintenance cost.

## 4. Agent workflow contract

Every task must include:
- business objective and accountable department;
- customer/tenant and data scope, where applicable;
- permitted tools and permission level;
- budget/time limit;
- expected deliverable and acceptance criteria;
- evidence links and confidence/unknowns;
- approval required before any external or irreversible action.

Standard lifecycle:
1. Orchestrator receives and classifies the task.
2. Assigns one accountable agent and optional reviewer.
3. Agent researches or drafts within least-privilege scope.
4. QA or relevant control function checks the result.
5. Human approves gated actions.
6. Agent executes only the approved scope, if tool access exists.
7. Outcome, cost and lessons are logged.

## 5. Permission tiers

- **Tier 0 — Read:** inspect approved sources and report.
- **Tier 1 — Draft:** create proposed content, code patches, plans or tickets; no external publication.
- **Tier 2 — Reversible internal action:** update non-production records or create branches/PRs within approved scope.
- **Tier 3 — External or consequential action:** send communications, publish content, change spend/pricing, issue refunds, alter access, merge or deploy. Requires explicit human approval for the exact action.
- **Tier 4 — Restricted:** production data deletion, financial transfers, legal commitments, production migrations and security-critical changes. Require specific approval and appropriate independent review; some actions should remain manual.

No agent may approve its own Tier 3 or Tier 4 action.

## 6. Business dashboard and operating cadence

**Daily:** collected sales/payment exceptions, qualified leads, onboarding blockers, urgent support, incidents, agent/tool spend and decisions required.

**Weekly:** MRR movement, pipeline conversion, CAC by channel, activation, churn risks, gross/contribution margin, product adoption, support load, delivery reliability and top three priorities.

**Monthly:** profit and loss, cash runway, cohort retention, plan-level unit economics, vendor/model costs, security review and budget reset.

The dashboard must clearly label actuals, estimates, forecasts and targets separately.

## 7. ROI gate for every agent

Before activating a new agent, estimate:
- hours of human work saved per month;
- incremental collected gross profit or retention value;
- model, connector, infrastructure and supervision costs;
- error/rework and risk cost;
- payback period.

Keep an agent only when measured benefit exceeds its fully loaded cost and risk. Start with a small capped pilot; expand only after observed value.

## 8. Suggested first 90 days

**Days 1–15:** define target customer, pricing experiments, CRM stages, core metrics, access boundaries and agent task templates.
**Days 16–30:** pilot orchestrator, lead research and support triage in draft/read-only mode; manually review outputs.
**Days 31–60:** connect only necessary approved systems; test onboarding, content workflow and billing reconciliation; measure costs and quality.
**Days 61–90:** review paying-customer retention, contribution margin and agent ROI; automate only proven repeatable workflows.

## 9. Preconditions before real agent activation

- Identify the system of record for CRM, billing, support, product analytics and incident tracking.
- Connect only the required accounts with least-privilege scopes.
- Establish tenant boundaries and data retention rules.
- Configure per-agent model/tool budgets, rate limits and audit logs.
- Define human approvers and escalation paths.
- Test prompt injection, data leakage, mistaken identity, duplicate actions and tool failures.
- Provide a kill switch and manual fallback.

**Success definition:** AI departments are successful only when they measurably increase collected gross profit, improve retention, reduce operating cost or reduce material business risk—without compromising customer trust.
