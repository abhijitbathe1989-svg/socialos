# SocialOS subscription billing lifecycle

## Current scope

SocialOS has an India-first INR subscription catalogue with test-only Starter, Growth and Pro prices. The public billing page uses authenticated Supabase sessions and Stripe-hosted Checkout. The Stripe secret and webhook signing secret belong only in Supabase Edge Function secrets.

**This is a test-mode integration.** The checkout Edge Function rejects non-test Stripe secret keys and rejects a Checkout Session returned with `livemode=true`. The webhook handler rejects live-mode events. No live subscriptions, customer charges, advertising spend or payouts are enabled by this release.

## Data model

- `socialos_plan_catalog`: the three proposed subscription tiers and their monthly/annual Stripe test Price IDs.
- `socialos_checkout_sessions`: business-scoped Checkout attempt records, including a unique client request idempotency key.
- `billing_subscriptions`: one row per Stripe Subscription. Stripe Customer IDs are indexed but not unique because one customer may hold subscriptions for more than one SocialOS business.
- `socialos_stripe_events`: signature-verified event log, processed timestamp and retry error.

The database functions `apply_billing_subscription_event` and `apply_billing_subscription_status` apply event snapshots atomically and ignore stale event timestamps.

## Edge Functions

### `socialos-create-checkout`

- Requires a valid Supabase user JWT.
- Confirms the caller owns the selected business.
- Reads plan and price IDs from the active test-only catalogue; never trusts a client-supplied amount or Stripe Price ID.
- Rejects live Stripe secret keys.
- Blocks a second Checkout subscription when the business already has an active, trialing, past-due or unpaid subscription.
- Requires a UUID request ID and persists it before contacting Stripe.
- Sends a matching Stripe `Idempotency-Key` and returns a previously created pending Checkout URL for the same request.
- Verifies that the resulting Checkout Session is not live mode.

The browser creates one request ID per button attempt and keeps it on retry. Reloading the page creates a new attempt.

### `socialos-create-portal`

- Requires a valid Supabase user JWT and verifies business ownership.
- Uses a test-mode Stripe key only and looks up the Stripe Customer ID from the business subscription record.
- Creates a Stripe Customer Portal session and returns to the SocialOS billing page.
- Requires the Stripe test-mode Customer Portal configuration to allow the desired cancellation/payment-method actions.

### `socialos-stripe-webhook`

- Verifies the Stripe signature with HMAC-SHA256 and a five-minute timestamp tolerance.
- Rejects live-mode events.
- Persists each event once. A duplicate that was already processed receives a successful duplicate response; a duplicate whose earlier processing failed is retried rather than silently acknowledged.
- Handles:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `checkout.session.expired`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
- Uses database functions to prevent stale subscription events from overwriting newer state.

## Stripe Dashboard webhook configuration

The Stripe test-mode webhook endpoint must point to the Supabase function URL:

`https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-stripe-webhook`

Subscribe only to the event types listed above. Copy the endpoint's signing secret into the Supabase Edge Function secret named `STRIPE_WEBHOOK_SECRET`. Keep `STRIPE_SECRET_KEY` as a test-mode key (prefer a restricted key with only the required Checkout and Billing permissions). Do not paste secrets into GitHub or the browser.

## Required verification before any live-mode launch

1. Run the full test checkout flow with Stripe test payment methods.
2. Verify Checkout completion and all subscription lifecycle events.
3. Verify failed payment, cancellation, expiry and retry behaviour.
4. Verify duplicate delivery and out-of-order event behaviour.
5. Verify Customer Portal access, payment-method update, cancellation and return navigation.
6. Reconcile Stripe test invoices and events against the Supabase records.
7. Confirm Customer Portal configuration supports the desired plan changes, payment methods and cancellation policy.
8. Add customer invoice/receipt history and platform admin reconciliation.
9. Complete GST, invoice, refund, dispute, fraud and privacy review for the operating entity and customer jurisdictions.
10. Review Stripe Tax settings and active registrations before enabling tax calculation. Enabling automatic tax without an active registration does not make tax collection operational.
11. Complete a production-readiness review and receive explicit approval before switching any key, product, price or webhook to live mode.

## Known limitations

- The test-mode Customer Portal Edge Function is included; deployment and Stripe Dashboard portal configuration still require verification.
- No live billing or tax collection is enabled.
- No managed advertising budget, campaign media delivery, marketplace commission deduction or provider payout is implemented by this subscription flow.
- The current checkout blocks a second active subscription rather than implementing plan upgrades/downgrades; that should be handled through the Customer Portal or a separately tested admin workflow.
- The static contract checks validate source invariants; they are not a substitute for end-to-end Stripe test-mode events.
