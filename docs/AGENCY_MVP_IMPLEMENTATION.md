# SocialOS Agency MVP

## Added in this branch
- `web/agency-studio.html`: responsive agency workspace preview with Overview, AI Content Studio, Calendar, Clients, Social Accounts, Approvals, Reports and Settings.
- `supabase/migrations/20261224090000_socialos_agency_content_publishing.sql`: additive brand, account, post, platform-variant, job and attempt schema.
- `supabase/functions/socialos-content-generate`: authenticated server-side AI generation function.
- `supabase/functions/socialos-publishing-worker`: secret-protected queue worker scaffold that fails closed until provider adapters are implemented.

## Preview
Open `web/agency-studio.html` in a browser. It uses sample brands and browser local storage. Drafts can be exported as JSON. It does not need secrets and does not publish anything.

To connect the UI to the Edge Function, inject configuration at runtime through the existing authenticated application session:
```js
window.SOCIALOS_CONFIG = {
  contentEndpoint: "https://YOUR_PROJECT.supabase.co/functions/v1/socialos-content-generate",
  accessToken: "SHORT_LIVED_USER_ACCESS_TOKEN",
  businessIds: {
    "Northstar Coffee": "YOUR_AUTHORIZED_BUSINESS_UUID"
  }
};
```
Never place a service-role key or OpenAI key in browser code.

## Deployment checklist
1. Keep this branch as a reviewable proposal; do not apply its migration to production while migration provenance is unresolved.
2. Validate the SQL against a disposable local PostgreSQL/Supabase environment when available.
3. Do not add `OPENAI_API_KEY`, provider OAuth tokens or a worker secret for this preview. The AI endpoint is hard-disabled and the worker cannot claim jobs.
4. Do not schedule the publishing worker. No social provider adapter is implemented.
5. Deploy only after the migration, RLS policies, approval flow and tenant isolation tests pass in a staging environment.

## Production blockers / safety
- The migration starts with owner-only `owner_id = auth.uid()` RLS. Integrate this with the existing agency tenant membership model before enabling team/client access.
- OAuth tokens must remain server-side in Vault or an audited encrypted token store.
- Provider-specific publishing adapters still need implementation and contract tests for permissions, media constraints, token refresh, rate limits, retries, idempotency and response verification.
- The worker deliberately does not publish or claim jobs. It returns 503 until adapters and contract tests are ready; never treat OAuth scaffolding as evidence that app review or publishing permission is granted.
- Require approval of the exact content variant and destination before enqueueing.
- Add RLS tests, Edge Function tests, tenant-isolation tests and provider sandbox tests before production.

## Rollout
1. Preview UI and validate workflows.
2. Deploy schema to staging.
3. Validate business membership and approval RPCs with synthetic test users. AI generation remains hard-disabled; do not add an OpenAI secret or enable provider calls until tenant quotas, a durable usage ledger and hard spend ceilings are implemented.
4. Do not schedule the publishing worker. It deliberately returns 503 before claiming jobs until provider adapters and contract tests exist.
5. Connect a test Facebook Page and Instagram Professional account only after approved permissions and secure token storage are available.
6. Implement and test the Meta publishing adapter.
7. Add YouTube, LinkedIn and TikTok adapters one at a time.
8. Enable scheduling only after approval-bound payload integrity, idempotency, retry/lease recovery, provider contract tests and operational monitoring pass.

## Security and zero-cost hardening
- Parent/child foreign keys include `owner_id`, preventing rows from one owner from being attached to another owner's brand, post, variant, social account or publishing job.
- Post approval is performed through `socialos_approve_content_post`; browser clients cannot set approval metadata or directly change a post to `approved`.
- Enqueueing is a server-side, idempotent RPC and verifies the post, variant, connected account, owner and brand all match.
- The publishing worker authenticates its shared secret and then returns `503 PUBLISHING_ADAPTERS_NOT_READY` before reading the service-role key or claiming jobs. It cannot consume queued jobs or publish content.
- AI content generation authenticates the user and checks campaign permission for the requested business, but a hard-coded feature gate keeps provider calls disabled. Do not enable it until per-tenant quotas, a durable usage ledger and hard spend ceilings are implemented and tested.
- The preview passes a real business UUID and normalized platform identifier only when configured with a short-lived authenticated user token and a business-ID mapping. Otherwise it remains a local-only demo.
- These controls intentionally keep live AI spend and social publishing at zero in this release.
