# SEARCH SOCIAL OS — Implementation Roadmap

**Repository:** `abhijitbathe1989-svg/socialos`  
**Delivery branch:** `feature/search-social-os-foundation`  
**Status:** Foundation audit complete; first Universal Search entry-point integration and contract documentation committed. Persistence, provider orchestration, and live connectors remain pending.  
**Product strategy:** Extend the existing SocialOS business operating system. Do not replace working CRM, marketplace, property, billing, team, admin, or Supabase functionality.

## 1. Product definition

SEARCH SOCIAL OS is the discovery and intelligence layer of SocialOS. It combines:
- Universal search across connected and permitted sources.
- Social listening, topic/hashtag discovery, public-profile and organization discovery.
- AI research answers with source citations, timestamps, and confidence/coverage indicators.
- Trends, saved searches, alerts, and a personalized discovery feed.
- Research workspaces with collections, notes, exports, and collaboration.
- A native community/social layer only after moderation, privacy, abuse, and data-retention controls are implemented.
- Existing business workflows: CRM, marketing, sales, customer success, marketplace, and analytics.

The product must distinguish first-party content, public web results, connected-provider results, and generated analysis. It must never imply access to private social content or unsupported provider APIs.

## 2. Audited starting point

### GitHub
- Existing production repository: `abhijitbathe1989-svg/socialos`.
- Static frontend in `web/`; current pages include dashboard, discovery/catalogue, marketplace, admin, billing, marketing studio, website builder, property pages, and command centre.
- Supabase Edge Function source and SQL migrations are versioned in `supabase/`.
- Existing automated checks: `tests/static-smoke.mjs` and `tests/integration-contracts.mjs`.
- GitHub Pages deploy workflow is configured for the existing static frontend.

### Supabase
- Existing production project: `socialos-production` in `ap-south-1`.
- PostgreSQL 17; the current schema includes business tenancy, CRM, campaigns, content drafts, agent queue foundations, approvals, audit events, marketplace and geographic catalogues.
- Existing Edge Functions include `socialos-api`, sales, checkout/webhook, OAuth foundation, content generation, global catalogue and website publishing.
- The inspected business tables have RLS enabled. This is a starting observation, not a complete security certification.

### Known implementation gaps
- Agent queue has no worker consuming jobs.
- Approval records do not execute external actions.
- Social publishing/provider OAuth are not fully connected and verified.
- Live billing is disabled; existing checkout is test-mode.
- No verified universal-search provider federation, public social listening ingestion, vector research retrieval, or complete native social network has been established by this audit.
- A production restore drill and full cross-tenant negative-test suite remain release gates.

## 3. Target architecture

Keep the current static GitHub Pages frontend and Supabase backend for the initial delivery. Avoid a costly framework migration until there is a demonstrated requirement.

### Frontend
- Add a dedicated SEARCH SOCIAL OS experience under `web/search/` or a self-contained `web/search.html` entry point.
- Shared navigation back to the existing SocialOS business modules.
- Responsive search interface with source/type filters, sort, time range, location, and saved-search controls.
- Results grouped by source with source URL, author/publisher, publication time, retrieval time, and attribution.
- Research workspace for collections, notes, and citations.
- Accessible keyboard navigation, semantic markup, loading/empty/error states, and reduced-motion support.

### Backend
- Add versioned Supabase Edge Functions for search orchestration, source connectors, saved searches, alerts, research jobs, and AI synthesis.
- Provider adapters must be isolated behind a common interface and enforce each provider's terms, quotas, scopes, and rate limits.
- Use server-side secrets only. Browser code may contain only the Supabase publishable key and public configuration.
- Search results should retain provenance and retrieval metadata. AI-generated text must link claims to retrieved sources.
- Queue long-running ingestion/research tasks with idempotency, retries, leases, cancellation, and audit events.

### Data
- Tenant-scoped saved searches, collections, research documents, notes, alerts, and connector configuration.
- Public/ingested documents stored with source provenance and retention policy.
- PostgreSQL full-text search first; pgvector only after embedding model/provider and cost are approved.
- RLS on every exposed table; least-privilege grants; tenant ownership enforced in both policies and API handlers.
- Keep private connector tokens in a private schema or secure secret store, never in client-readable rows.

## 3A. Implementation progress (25 December 2026)

- [x] Preserve the existing application and work on `feature/search-social-os-foundation`.
- [x] Add a dedicated Universal Search prototype with category/domain filters and explicit synthetic-data disclosure.
- [x] Add Universal Search to the existing dashboard navigation.
- [x] Include the Universal Search page in static smoke coverage and add prototype-contract assertions.
- [x] Document the normalized query/result, provider adapter, coverage, validation, and provenance contract in `docs/UNIVERSAL_SEARCH_CONTRACT.md`.
- [x] Add GitHub Actions checks for the static frontend and integration/security contracts; both checks passed on the corrected implementation commit.
- [ ] Persist saved searches and research collections with tenant-safe RLS and negative tests.
- [ ] Implement authenticated server-side search orchestration and provider adapters.
- [ ] Add real connectors, AI synthesis, social intelligence, alerts, and community capabilities in gated phases.

The current prototype is deliberately not described as live search. No production database migration, provider credential, paid API, or deployment was changed in this increment.

## 4. Delivery phases and acceptance criteria

### Phase 0 — Baseline and safety
- Preserve main branch; work on this feature branch.
- Record the current frontend/backend contracts and run existing tests in a reproducible environment.
- Review Supabase RLS, grants, views, functions, storage, and Edge Function authorization.
- Confirm current deployment and rollback path.
**Exit:** baseline test report, threat model, data-flow diagram, rollback instructions.

### Phase 1 — Search foundation
- Implement search UI shell and typed query contract.
- Add tenant-safe saved searches and research collections.
- Add search-provider adapter interface and a deterministic demo/local adapter for development.
- Add source attribution and result provenance model.
**Exit:** usable responsive search shell; saved searches persist; no fabricated live-source claims.

### Phase 2 — Real source connectors
- Integrate approved search/news sources one at a time.
- Add public-web and news retrieval, deduplication, normalization, caching, rate limits, and provider error handling.
- Add social connectors only where official APIs and required OAuth scopes permit the requested use.
**Exit:** each connector passes contract tests and documents coverage, restrictions, quotas, and costs.

### Phase 3 — AI research
- Add grounded synthesis, summaries, comparison, extraction, and report generation.
- Store citations with claim-to-source mapping; disclose missing evidence and uncertainty.
- Add model/provider configuration and cost budgets; keep paid AI calls disabled until explicitly approved.
**Exit:** evaluation set passes citation precision, factuality, latency, and cost thresholds.

### Phase 4 — Social intelligence
- Topic/keyword/hashtag monitoring from supported public sources.
- Trend signals with transparent sample size, time window, and coverage caveats.
- Saved alerts, notification preferences, and abuse prevention.
**Exit:** no unsupported claims of complete platform-wide coverage; alert delivery is consent-based.

### Phase 5 — Native social/community
- Profiles, follows, posts, comments, reactions, communities, moderation queue, reporting, blocking, privacy settings, and deletion/export workflows.
- Anti-spam, rate limits, safety escalation, age/region policy review, and admin audit.
**Exit:** security, privacy, moderation, and abuse-response gates pass before public launch.

### Phase 6 — Business intelligence integration
- Connect research insights to CRM, campaigns, leads, opportunities, and analytics through explicit user actions.
- No automated outreach, publishing, ad spend, or purchase without explicit approval.
**Exit:** tenant-safe workflows with full audit trail and user-visible attribution.

### Phase 7 — Launch readiness
- Automated unit, integration, RLS-negative, accessibility, performance, and smoke tests.
- Dependency and secret scanning; backup/restore drill; incident and rollback runbooks.
- Terms, privacy notice, data-source disclosure, retention, and deletion processes.
- Gradual release with feature flags and monitoring.
**Exit:** release checklist signed off; production deployment verified; rollback tested.

## 5. Search result contract (initial)

Every normalized result should include:
- `id`, `source_id`, `source_type`, `result_type`
- `title`, `snippet`, `canonical_url`
- `author_or_publisher`, `published_at`, `retrieved_at`
- `language`, `region`, `thumbnail_url` (optional)
- `attribution`, `license_or_usage_note` (when applicable)
- `score` and `score_explanation` (optional; never imply objective truth)
- `raw_reference` or provider reference for audit/debugging, with secrets removed

## 6. Security and trust requirements

- RLS is mandatory on exposed tables; test cross-tenant read/write denial.
- Do not authorize using user-editable metadata.
- Do not expose service-role keys, provider secrets, OAuth refresh tokens, or private search history.
- Validate URLs and defend against SSRF; do not fetch arbitrary user-supplied URLs from privileged server networks.
- Respect robots directives, copyright, provider terms, API scopes, rate limits, and retention requirements.
- Provide deletion/export and consent controls for personal data.
- Public profile discovery must not enable sensitive-attribute inference, doxxing, or private-data aggregation.
- Human approval remains required for outbound messages, publishing, paid campaigns, purchases, refunds, and other consequential external actions.

## 7. Cost and dependency policy

Continue the repository's revenue-first policy:
- Prefer existing free-tier infrastructure and deterministic local fixtures during development.
- No new paid search, social, embedding, AI, email, or analytics provider without explicit owner approval and a customer-funded cost case.
- Show quota and estimated usage before enabling paid connectors.
- Keep billing and paid actions disabled until separately reviewed and tested.

## 8. Environment and deployment

Required configuration must be documented by name and purpose, never by committing values:
- Supabase project URL and publishable key for browser use.
- Server-side Supabase credentials for Edge Functions, stored only as platform secrets.
- Optional provider credentials, each connector-specific and server-side.
- Optional AI provider key only after cost approval.

The existing GitHub Pages deployment remains the first target. Edge Functions and database migrations must be deployed separately with explicit release notes and verification. Never apply an unreviewed schema migration directly to production.

## 9. Immediate next implementation tasks

1. Add a dedicated search entry point and shared navigation without modifying the existing dashboard.
2. Define a typed normalized search-result/query contract and deterministic fixture adapter.
3. Add saved-search and research-collection schema in a reviewed migration with RLS and negative tests.
4. Add a search orchestration Edge Function with strict input validation and no arbitrary URL fetching.
5. Add frontend smoke and backend contract tests.
6. Integrate one real search/news provider only after credentials, terms, and any costs are approved.

## 10. Definition of done

The project is complete only when each enabled capability works end-to-end with real persisted data, verified permissions, tests, observable errors, documented provider coverage, and a tested deployment/rollback path. UI placeholders, seeded demo data, or AI-generated summaries without traceable sources do not count as production features.


## 11. Initial security-advisor observations (24 December 2026)

A live Supabase security-advisor scan of `socialos-production` returned:
- **9 informational RLS/no-policy findings:** seven tables in the `bgn` schema and two OAuth credential/state tables in the `private` schema have RLS enabled but no policies. This may be intentional deny-by-default isolation; verify schema exposure and grants before changing any policy.
- **2 warnings for authenticated execution of SECURITY DEFINER RPCs:** `public.socialos_approve_content_post(uuid)` and `public.socialos_schedule_content_post(uuid,timestamptz)`. The current migration revokes PUBLIC/anon execution and grants authenticated execution; each function checks business access and owner/admin/manager role before changing a post. Keep the warning open until negative tests prove cross-tenant and insufficient-role calls are denied. Review search_path and ownership as part of the test.
- **1 Auth warning:** leaked-password protection is disabled. Enable after reviewing the Supabase Auth setting and sign-in impact.

These are audit findings, not permission to weaken isolation or blindly add broad policies. No production database setting, schema, credential, or Edge Function was changed during this audit.
