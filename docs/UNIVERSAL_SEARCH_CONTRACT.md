# Universal Search — Query and Result Contract

**Status:** Initial contract for the SocialOS search foundation. The current browser page is a synthetic-data prototype, not a live search service.

## Trust boundary

The browser may submit a bounded query and display normalized results. It must not call search providers directly, hold provider credentials, fetch arbitrary user-supplied URLs from privileged infrastructure, or claim provider coverage that has not been verified. Provider adapters run server-side and are enabled individually after credentials, scopes, terms, retention, and cost are approved.

## TypeScript contract

```ts
export type SearchDomain =
  | "web" | "news" | "social" | "people" | "businesses"
  | "media" | "research" | "products" | "places";

export interface SearchQuery {
  query: string;
  domains: SearchDomain[];
  locale?: string;
  region?: string;
  timeRange?: "day" | "week" | "month" | "year" | "any";
  pageSize: number;
  cursor?: string;
  safeSearch: "strict" | "moderate";
}

export interface SearchAttribution {
  provider: string;
  displayName: string;
  sourceUrl?: string;
  termsUrl?: string;
  usageNote?: string;
}

export interface SearchResult {
  id: string;
  sourceId: string;
  sourceType: SearchDomain;
  resultType: string;
  title: string;
  snippet: string;
  canonicalUrl: string;
  authorOrPublisher?: string;
  publishedAt?: string;
  retrievedAt: string;
  language?: string;
  region?: string;
  thumbnailUrl?: string;
  attribution: SearchAttribution;
  score?: number;
  scoreExplanation?: string;
  dedupeKey: string;
}

export interface SearchCoverage {
  requested: SearchDomain[];
  completed: SearchDomain[];
  unavailable: Array<{ domain: SearchDomain; reason: string }>;
  partial: boolean;
}

export interface SearchResponse {
  queryId: string;
  normalizedQuery: string;
  results: SearchResult[];
  nextCursor?: string;
  coverage: SearchCoverage;
  generatedAt: string;
  mode: "live" | "mixed" | "demo";
}
```

## Adapter boundary

Each provider adapter implements a server-only interface:

```ts
export interface SearchProviderAdapter {
  readonly id: string;
  readonly domains: SearchDomain[];
  search(input: {
    query: SearchQuery;
    requestId: string;
    signal: AbortSignal;
  }): Promise<{
    results: SearchResult[];
    nextCursor?: string;
    warnings?: string[];
  }>;
}
```

The orchestrator is responsible for:
1. Validating and normalizing query length, domains, locale, time range, page size, and cursor.
2. Resolving only enabled adapters for requested domains.
3. Applying per-provider timeouts, concurrency limits, rate limits, and bounded retries.
4. Normalizing provider output and rejecting malformed URLs, timestamps, or missing provenance.
5. Deduplicating by canonical URL and provider identity without discarding attribution.
6. Returning explicit coverage and provider failure information; never silently treating a failed provider as zero results.
7. Logging request IDs and aggregate metrics without logging access tokens or unnecessary personal query data.

## Validation and limits

- Query: trim whitespace; require 1–240 Unicode characters; reject control characters.
- Domains: allow-list only; de-duplicate; require at least one.
- Page size: integer 1–50; enforce a server-side maximum regardless of client input.
- Locale/region: validate against configured allow-lists; do not infer sensitive traits.
- Cursor: opaque, signed, provider-bound, and short-lived; never trust a client-supplied provider URL.
- URL: accept HTTPS canonical URLs only unless a provider explicitly documents another safe scheme.
- Result snippet/title: treat as untrusted text; escape at rendering time.
- Thumbnail: allow only HTTPS URLs from approved providers or a controlled media proxy.

## Provenance and AI grounding

Every result must preserve provider identity, canonical URL, retrieval time, publication time when known, and usage/attribution notes. AI synthesis must reference result IDs and URLs at claim level. If a domain failed, disclose the missing coverage. A generated answer is not itself a source.

## Current prototype behavior

`web/universal-search.html` uses a deterministic synthetic corpus to exercise the filter and rendering contract. All records are labeled as samples and use `example.com` links. The page is intentionally not connected to a provider or to private user data. Production persistence, orchestration, and provider adapters are separate milestones.
