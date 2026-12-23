# SocialOS: commercial launch plan

## Launch decision

Do not launch SocialOS as an all-in-one global operating system yet. Sell one narrow outcome first: **help a local service business capture every enquiry, follow up reliably, and understand the contribution from booked work.**

The first customer profile should be owner-operated service businesses and small teams. Start with one vertical and one geography; expand only after repeated activation and retention are demonstrated.

## First offer

**Lead-to-Booking Workspace**
- Lead register with source, status, contact details and next action.
- Internal follow-up task list.
- Service catalogue and pricing.
- Booked revenue, cash collected and direct-cost visibility.
- Basic campaign planning and manually recorded performance.

### Explicit exclusions at launch
- No promise of automatic lead generation.
- No automatic WhatsApp, email or SMS sending.
- No automatic ad publishing or spend.
- No live card collection until Stripe live mode, webhook handling, entitlement updates, refunds and reconciliation are verified.
- No public provider endorsement before identity, business and regulated-service checks.

## Pricing experiments (hypotheses, not published commitments)

Validate willingness to pay in customer interviews before activating real billing:
- **Free trial:** one business, limited records, manual workflow.
- **Solo:** test ₹499–₹999/month for a single owner/operator.
- **Team:** test ₹1,499–₹2,499/month for multiple users and shared follow-up.
- **Setup service:** test a one-time ₹1,999–₹4,999 onboarding fee for importing a spreadsheet, configuring services and training.

These are price-test ranges, not current live prices or a revenue forecast. Do not enable paid checkout until live billing and subscription entitlements are tested end-to-end.

## 30-day validation plan

### Days 1–7: founder-led pilots
1. Interview 15 local service businesses in one category.
2. Ask how enquiries arrive, how many go unanswered, how follow-up is tracked, average job value and direct job costs.
3. Recruit 3–5 design partners; configure the workspace with them.
4. Observe them entering real leads and completing follow-up tasks. Avoid importing unnecessary sensitive customer data.

### Days 8–14: activation
Track each pilot's first lead added, first follow-up task completed, first quote/service configured and first job outcome recorded. Fix onboarding friction before adding features.

### Days 15–21: retention
Review weekly active businesses, leads captured, follow-up completion, lead-to-booking conversion and customer-reported time saved. Interview inactive users.

### Days 22–30: willingness to pay
Offer a clearly scoped paid pilot only after value is demonstrated. Record objections and conversion. Do not infer product-market fit from sign-ups alone.

## Operating metrics

- Activation: business created and first lead entered within 24 hours.
- Weekly active business: at least one meaningful CRM action in the week.
- Follow-up completion: completed follow-ups / follow-ups due.
- Lead-to-booking conversion: booked leads / qualified leads.
- Contribution per job: collected revenue less direct variable costs.
- Retention: businesses still using the workflow after 4 weeks.
- Gross margin: subscription revenue less direct service and infrastructure costs.

## Release gates

1. Verify production Supabase is healthy and inventory the live schema without changing it.
2. Recover deployed Edge Function source into version control.
3. Fix and test application-level authorization for every service-role function.
4. Verify tenant isolation and RLS for every customer-owned table.
5. Test signup, email confirmation, sign-in, business creation, lead creation, task creation, service creation and analytics using test accounts.
6. Test marketplace enquiry consent, provider verification and abuse controls.
7. Test Stripe in test mode, including webhook signatures, duplicate events, failed payments and entitlement revocation.
8. Run browser tests and deploy from a reviewed, passing branch.

## Immediate owner checklist

- Pick one launch vertical and recruit 3–5 pilot businesses.
- Use synthetic or consented test data until access controls are verified.
- Do not send customer messages or publish ads from the product yet.
- Do not accept live payments until billing gates pass.
- Review weekly metrics with pilot customers and remove features that do not support activation, follow-up, conversion or retention.
