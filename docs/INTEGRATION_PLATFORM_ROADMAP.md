# SocialOS External Integration Platform

## Purpose

Connect each tenant's website and business catalogue to authorized commerce, inventory, property, search, advertising, and analytics providers. The integration layer is provider-neutral: provider adapters translate external schemas into SocialOS canonical records and never let one tenant read another tenant's credentials or inventory.

## Current production foundation (audited 2026-12-23)

- Supabase project already has tenant-owned `integration_connections`.
- OAuth credentials and short-lived OAuth state are held in the private schema; tokens are referenced through Vault secret IDs rather than exposed to browser code.
- The deployed `socialos-oauth` flow currently has OAuth adapters for Meta, Google Ads, Google Business Profile, YouTube, LinkedIn, and TikTok. Successful authorization stores credentials, but that alone does not implement catalogue, campaign or analytics synchronization.
- Existing `products` records include SKU, price, stock quantity, active state and image URL.
- Existing `property_listings` records include listing source, source URL, verification state, status and availability date.
- `socialos-global-catalog-import` exists as a deployed function; its existence is not evidence that any external source is connected or that a live sync is running.
- The inspected production tables showed no business profiles or integration connection records at audit time. No external accounts were verified as connected.
- The current OAuth UI also lists some providers for which a provider-specific adapter is still required. A catalogue entry is not a working integration.

## Provider catalogue

### Commerce, product and inventory sources

| Provider | Intended data | Integration path | Gate |
|---|---|---|---|
| Google Merchant Center | Product data, prices, regional/local inventory, feed diagnostics | Merchant API | Google Cloud project, Merchant Center developer registration, OAuth and merchant consent |
| Amazon Seller Central | Seller-authorized listings, inventory, orders | Selling Partner API | SP-API developer registration, seller authorization, role/region scopes |
| Shopify | Products, variants, inventory by location, orders | Admin GraphQL API | Shopify app review/distribution, store OAuth and scopes |
| WooCommerce | Products, stock, orders | REST API v3 + webhooks | Store URL and per-store credentials |
| Adobe Commerce / Magento | Catalogue, stock sources, orders | REST / GraphQL APIs | Store integration and least-privilege token |
| Microsoft Merchant Center | Product catalog and shopping campaigns | Microsoft Advertising Content API | Microsoft Advertising account and developer access |
| ERP / POS / WMS | Canonical inventory and order events | API, signed webhook, CSV/SFTP adapters | Customer-authorized credentials and data contract |

### Property listing and availability sources

| Provider | Intended data | Integration path | Gate |
|---|---|---|---|
| Housing.com | Developer projects and lead routing | Partner/developer onboarding | Commercial account and approved feed/lead contract |
| 99acres | Listings and leads | Portal-approved feed, push URL or partner workflow | Written portal/account-manager approval |
| Magicbricks | Listings and leads | Portal-approved feed or push workflow | Written portal/account-manager approval |
| Other property networks | Listing syndication and lead routing | Per-provider adapter | Data licence, listing authority and regional compliance |

Do not scrape portals or copy their listings/photos without a licence. A portal lead integration is not necessarily permission to republish its inventory.

### Search, discovery and business presence

| Provider | Intended data/action | Integration path | Gate |
|---|---|---|---|
| Google Search Console | Search queries, impressions, clicks, indexing and sitemap workflows | Search Console API | Verified site ownership and OAuth |
| Bing Webmaster Tools | Bing crawl, query and indexing data; sitemap/URL submission | REST API | Verified site and OAuth/API key |
| Yandex Webmaster | Indexing and search performance | Webmaster API | Registered application, approved API client and verified site |
| Baidu Search Resource Platform | Site verification and sitemap submission | Platform tools / available APIs | Account, site verification and China-market requirements |
| Apple Business Connect | Business place cards, locations and approved actions | Business Connect portal / partner API | Partner eligibility or owner-managed setup |
| Google Business Profile | Business locations and profile management | Business Profile APIs | Eligible verified profile and approved project |

Search engines do not offer a universal API that guarantees ranking or indexing. SocialOS can submit sitemaps, verify ownership, and collect provider-reported diagnostics where APIs permit; it cannot promise search placement.

### Advertising and measurement

| Provider | Intended data/action | Integration path | Gate |
|---|---|---|---|
| Meta (Facebook / Instagram) | Catalogs, campaigns, insights, conversion events | Marketing, Catalog and Conversions APIs | Meta app review, business permissions and asset authorization |
| Google Ads | Campaigns, reporting, conversion measurement | Google Ads API | Developer token approval, OAuth and customer account access |
| Microsoft Advertising | Search/shopping campaigns and reporting | Microsoft Advertising API | Developer token, OAuth and account access |
| Amazon Ads | Sponsored ads, campaign management and reports | Amazon Ads API | Developer registration and advertiser authorization |
| LinkedIn Ads | B2B campaigns and reporting | Marketing APIs | Approved application and scopes |
| TikTok Ads | Campaigns and reporting | TikTok Business APIs | App review and advertiser authorization |

### Analytics and measurement

Google Analytics 4, Meta Pixel + Conversions API, Microsoft Clarity, and provider-native reporting should be integrated through explicit consent, event minimization, deduplication and retention controls. Do not send raw customer records or sensitive data to advertising networks by default.

## Canonical data contract

Every external object must retain:

- `tenant_id` / `business_id`
- `provider` and external account/object identifiers
- `source_updated_at`, `synced_at`, `sync_status`
- `source_url` and attribution/provenance
- normalized currency, locale, units and timezone
- payload/schema version and a stable idempotency key

Inventory availability is not a simple boolean. Store location/warehouse, sellable quantity, reserved quantity, incoming quantity, stock state, last-confirmed timestamp and source. Public website labels should be:
- **In stock / Available** only when a fresh authoritative source confirms it.
- **Out of stock / Unavailable** only when a fresh authoritative source confirms it.
- **Check availability** when stale, missing, conflicted or unverified.

For property listings, use active/under-offer/let/sold/withdrawn states, source and authority evidence, last owner/agent reconfirmation, expiry and portal-specific syndication status. Never present an expired or unverified property as available.

## Reference architecture

1. Provider registry and per-provider capability/permission manifests.
2. OAuth / API-key / signed webhook onboarding with server-side secret storage.
3. Provider adapters with strict schemas, rate-limit handling and API-version pinning.
4. Durable sync jobs with leases, bounded retries, dead-letter handling and idempotency.
5. Canonical product, inventory, property and event models.
6. Reconciliation and conflict policy; source-of-truth is configurable per field and business.
7. Public website read model that exposes only approved, publishable fields.
8. Audit log, sync health dashboard, consent and disconnect/revocation workflows.

## Non-negotiable engineering controls

- All tokens and client secrets stay server-side; never return them to browser code.
- Tenant isolation is enforced on every connection, sync job and canonical record.
- Verify webhook signatures and replay windows; reject unsigned callbacks.
- OAuth state is single-use, short-lived and bound to user, business and provider.
- Least-privilege scopes, token rotation/revocation and provider deletion requests.
- Respect provider terms, quotas, rate limits, attribution, data retention and content licences.
- Retry only transient failures; use exponential backoff with jitter and dead-letter queues.
- Do not publish external data until validation and ownership/licence checks pass.
- Never auto-spend ad budget or publish campaigns without explicit tenant approval.
- No paid provider traffic or live campaigns without explicit approval and verified credentials.

## Delivery sequence

1. **Inventory truth layer:** source metadata, per-location stock snapshots, property freshness/verification, conflict rules and public availability labels.
2. **Search foundation:** sitemap/robots/canonical/schema metadata, Search Console and Bing Webmaster onboarding; Yandex/Baidu as opt-in market adapters.
3. **Commerce adapters:** Google Merchant, Shopify and WooCommerce first; then Amazon SP-API, Adobe Commerce and Microsoft Content API.
4. **Property syndication:** implement only after portal-specific contracts and approved feed formats are obtained.
5. **Ads and measurement:** Meta, Google, Microsoft, Amazon, LinkedIn and TikTok; begin with read-only reporting and conversion measurement before campaign writes.
6. **Scale and operations:** load tests, replay tests, quota dashboards, alerting, disaster recovery and connector conformance suite.

## Acceptance criteria for each connector

A connector is not "connected" merely because OAuth succeeded. It must pass authorization and revocation tests, tenant-isolation tests, initial import, incremental sync, pagination, rate-limit handling, webhook signature/replay tests, retry/idempotency tests, stale-data handling, data deletion, reconciliation and browser-to-public-site end-to-end tests.
