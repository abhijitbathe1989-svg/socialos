# SocialOS marketplace commission schedule

## Standard proposed platform fees

These are the initial SocialOS platform fee defaults, expressed as a percentage of the eligible transaction base. They are configurable centrally in `public.marketplace_commission_rates`.

| Category | Rate | Payer | Calculation basis |
|---|---:|---|---|
| General professional services | 12% | Provider | Completed paid service |
| Freelancers and consultants | 12% | Provider | Completed paid service |
| Home services and repairs | 12% | Provider | Completed paid service |
| Business services | 10% | Provider | Completed paid service |
| Product sales | 10% | Seller | Completed order GMV |
| Food and delivery | 18% | Provider | Completed paid order |
| Travel and tours | 20% | Provider | Completed booking |
| Property management services | 10% | Provider | Management service fee only |
| Real-estate referrals | 1% | Contractual | Qualified referral; disabled pending legal review |
| B2B and wholesale | 3% | Seller | Completed order GMV |

## Rules

- These are launch defaults, not a claim that one rate is legally or commercially standard in every country.
- Charge only on the defined eligible base after a transaction is completed and paid, with refunds, chargebacks, cancellations, taxes, shipping, and payment-provider costs handled in the applicable seller/provider agreement.
- Display the rate, payer, calculation basis, tax treatment and refund treatment before the provider/seller accepts the commercial terms.
- Do not charge a commission on property sale value, rent, or a property transaction by default. Real-estate referral or brokerage compensation requires country/state-specific licensing and legal review plus written contracts. The seeded 1% referral rate is disabled.
- A platform rate being marked enabled in the configuration table does not itself activate payment collection. No marketplace order settlement, commission deduction, payout, refund or reconciliation flow is implied by this schedule.
- Do not activate collection until a complete order/payment lifecycle is implemented and tested, including idempotent webhooks, settlement ledger, refunds, disputes, tax invoices, provider onboarding/KYC, payout controls and reconciliation.

## Calculation API

Authenticated clients may call `public.calculate_marketplace_commission(category_slug, transaction_amount)`. The function returns the configured rate, calculated fee, indicative net amount, payer, basis, enabled flag and legal-review flag. The result is a quote only; callers must check `is_enabled` and `requires_local_legal_review` and must not treat it as a payment instruction.

Example: a 1,000.00 transaction at 12% yields a 120.00 platform fee and 880.00 indicative provider net, before taxes, payment costs, refunds or other contractual deductions.
