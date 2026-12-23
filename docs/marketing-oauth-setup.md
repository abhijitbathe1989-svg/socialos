# SocialOS marketing OAuth setup

The OAuth callback endpoint is:
`https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth`

Register the exact HTTPS callback URLs below in each provider's developer console:

- Meta Ads: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=meta`
- Google Ads: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=google_ads`
- Google Business Profile: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=google_business`
- YouTube: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=youtube`
- LinkedIn Ads: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=linkedin`
- TikTok For Business: `https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-oauth?provider=tiktok`

## Supabase Edge Function secrets

Configure these in Supabase Dashboard → Edge Functions → Secrets. Never put secret values in GitHub, browser code, SQL migrations, or chat.

| Secret | Provider |
|---|---|
| `META_APP_ID` | Meta |
| `META_APP_SECRET` | Meta |
| `META_GRAPH_VERSION` | Meta Graph API version approved for the app (optional; code default is v21.0) |
| `GOOGLE_CLIENT_ID` | Google Ads, Business Profile and YouTube |
| `GOOGLE_CLIENT_SECRET` | Google Ads, Business Profile and YouTube |
| `LINKEDIN_CLIENT_ID` | LinkedIn |
| `LINKEDIN_CLIENT_SECRET` | LinkedIn |
| `TIKTOK_APP_ID` | TikTok For Business |
| `TIKTOK_APP_SECRET` | TikTok For Business |
| `SOCIALOS_APP_URL` | OAuth completion return URL (optional; defaults to the GitHub Pages Marketing Studio) |

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not duplicate or expose the service-role key.

## Required provider setup / permissions

- **Meta Ads:** Create a Meta developer app, configure Facebook Login / Marketing API products, add the callback URL, request only the permissions needed, and complete Meta app review/business verification where required.
- **Google Ads:** Create a Google Cloud OAuth web application, enable Google Ads API, add the callback URL, configure consent screen and test/published users. Google Ads API calls also require an approved Google Ads developer token; OAuth alone does not grant API access.
- **Google Business Profile:** Enable Business Profile APIs for the Google Cloud project and request the `business.manage` scope. Google may restrict access until the project is approved.
- **YouTube:** Enable YouTube Data API v3, configure the OAuth consent screen and request the channel scopes. Public production use may require Google's OAuth verification.
- **LinkedIn Ads:** Create a LinkedIn developer app, add the callback URL and request Advertising API access. Marketing scopes such as `r_ads`, `r_ads_reporting` and `rw_ads` require the relevant LinkedIn product approval.
- **TikTok For Business:** Create an approved TikTok developer app for Marketing API, register its redirect URL and obtain the app credentials. TikTok may require advertiser/API access approval.

## Security model

- The browser starts OAuth only with the user's authenticated SocialOS session and a business owner/admin role.
- OAuth state is random, hashed at rest, single-use and expires after 10 minutes.
- Provider tokens are stored as a JSON secret in Supabase Vault. The browser never receives access or refresh tokens.
- Token/state storage RPCs are executable only by `service_role`.
- The OAuth Edge Function must be deployed with JWT verification disabled because provider callbacks do not carry a SocialOS JWT; the function manually authenticates the start request and validates one-time state on callbacks.
- The OAuth callback is not a general unauthenticated token endpoint. Do not add arbitrary redirect URLs or client-supplied token storage.
- Token refresh, revocation, provider account discovery, publishing, ad management and reporting API calls are separate follow-up work; a saved OAuth grant alone does not mean those workflows are implemented.

## Current adapter boundary

OAuth adapters are implemented in this branch for Meta, Google Ads, Google Business Profile, YouTube, LinkedIn Ads and TikTok For Business. WhatsApp Business Embedded Signup, Mailchimp/other ESPs, SMS gateways, Shopify, WooCommerce and WordPress need their own provider-specific flows and are not falsely marked as OAuth-connected.

Do not deploy the Edge Function until all required secrets for the provider(s) being enabled are configured. Do not mark a connection connected until the callback successfully exchanges and stores a token in Vault.
