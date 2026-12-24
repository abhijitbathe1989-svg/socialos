# SOCIAL OS — Migration Provenance Reconciliation

**Snapshot date:** 2026-12-24  
**Repository:** `abhijitbathe1989-svg/socialos`  
**Production Supabase project:** `socialos-production`  
**Scope:** Live migration ledger compared with Git `main`, plus a basename scan of all repository branches available during this audit. This is a provenance inventory, not permission to deploy migrations.

## Executive result

| Inventory | Count |
|---|---:|
| Live Supabase migration ledger entries | 74 |
| SQL migration files on Git `main` | 40 |
| Live entries whose migration name exists on `main` | 38 |
| Live entries whose version identifier exactly matches a `main` filename | 21 |
| Live entries with matching basename but a different version identifier | 17 |
| Live migration names absent from `main` | 36 |
| Git `main` files with no same-named live ledger entry | 2 |

The 36 live names absent from `main` were also absent by basename from the other repository branches inspected (including the rebuild branch). The migration history is therefore not recoverable merely by checking out another current branch.

## Live migrations missing from repository branches

- `20261104085051` — `socialos_multi_tenant_business_core`
- `20261104085115` — `socialos_lock_down_anon_and_index_relations`
- `20261104085213` — `socialos_profit_intelligence_and_event_automation`
- `20261104085230` — `socialos_us_market_targeting`
- `20261104085907` — `socialos_enforce_business_tenant_ownership`
- `20261104085927` — `socialos_private_tenant_guard`
- `20261104091325` — `socialos_stripe_billing_foundation`
- `20261104091342` — `socialos_billing_webhook_lockdown`
- `20261104114055` — `socialos_ai_sales_department`
- `20261104163659` — `socialos_customer_acquisition_engine`
- `20261104173123` — `socialos_nationwide_geography_catalog`
- `20261104173246` — `socialos_geo_import_log_deny_client_access`
- `20261105011326` — `socialos_audit_events_owner_index`
- `20261106073120` — `socialos_team_management_foundation`
- `20261106073249` — `socialos_team_member_foreign_key_indexes`
- `20261106073447` — `socialos_secure_team_invitations_and_role_access`
- `20261106073615` — `socialos_enforce_owner_consistency_for_team_rls`
- `20261106073658` — `socialos_allow_admin_team_management`
- `20261106073706` — `socialos_persist_accepted_team_memberships`
- `20261106073746` — `socialos_harden_rpc_security_definer_boundaries`
- `20261106073754` — `socialos_optimize_team_member_rls_policy`
- `20261106085911` — `socialos_correct_bulgaria_euro_currency_2026`
- `20261106090418` — `socialos_index_property_enquiry_references`
- `20261106093513` — `global_marketplace_services_and_city_metadata`
- `20261106093809` — `global_provider_directory_and_enquiries`
- `20261106094659` — `socialos_global_admin_revenue_centre`
- `20261106094709` — `socialos_admin_rls_role_helpers`
- `20261106094832` — `socialos_admin_security_definer_hardening`
- `20261106095338` — `socialos_test_mode_billing_catalog_and_webhook_events`
- `20261106095526` — `socialos_stripe_event_log_explicit_deny_policy`
- `20261223040717` — `tighten_ad_marketplace_client_grants`
- `20261223040812` — `restrict_advertiser_bid_mutations`
- `20261223040846` — `enforce_ad_bid_inventory_rules`
- `20261223045453` — `optimize_advertiser_and_checkout_rls_initplans`
- `20261223131034` — `fix_business_profile_owner_select_on_create`
- `20261223131051` — `automate_lead_followup_tasks`

## Live migrations with matching name but version mismatch

These are not safe to treat as reconciled. Supabase migration identity is version-based; matching only the descriptive suffix is insufficient.

| Live version | Migration name | Git filename | Git version |
|---|---|---|---|
| `20261105011318` | `socialos_append_only_audit_events` | `20261105011500_socialos_append_only_audit_events.sql` | `20261105011500` |
| `20261106085857` | `socialos_seed_global_property_countries_cities_and_services` | `20261106085900_socialos_seed_global_property_countries_cities_and_services.sql` | `20261106085900` |
| `20261106090021` | `socialos_expand_global_markets_to_73_countries` | `20261106090030_socialos_expand_global_markets_to_73_countries.sql` | `20261106090030` |
| `20261106090354` | `socialos_property_viewings_and_offers` | `20261106090500_socialos_property_viewings_and_offers.sql` | `20261106090500` |
| `20261106170658` | `socialos_harden_public_property_search_filters` | `20261106170800_socialos_harden_public_property_search_filters.sql` | `20261106170800` |
| `20261223040047` | `harden_public_schema_api_role_privileges` | `20261223041000_harden_public_schema_api_role_privileges.sql` | `20261223041000` |
| `20261223040121` | `make_published_property_listings_view_security_invoker` | `20261223041100_make_published_property_listings_view_security_invoker.sql` | `20261223041100` |
| `20261223040639` | `advertiser_marketplace` | `20261223042000_advertiser_marketplace.sql` | `20261223042000` |
| `20261223040657` | `campaign_market_targeting` | `20261223042100_campaign_market_targeting.sql` | `20261223042100` |
| `20261223041233` | `global_campaign_country_region_city_targeting` | `20261223040930_global_campaign_country_region_city_targeting.sql` | `20261223040930` |
| `20261223041725` | `secure_marketing_provider_oauth_foundation` | `20261223043000_secure_marketing_provider_oauth_foundation.sql` | `20261223043000` |
| `20261223051505` | `socialos_website_builder_foundation` | `20261223070000_socialos_website_builder_foundation.sql` | `20261223070000` |
| `20261223054906` | `unified_public_product_catalogue` | `20261223080000_unified_public_product_catalogue.sql` | `20261223080000` |
| `20261223054935` | `harden_public_product_search` | `20261223080500_harden_public_product_search.sql` | `20261223080500` |
| `20261223055124` | `isolate_public_product_search` | `20261223081000_isolate_public_product_search.sql` | `20261223081000` |
| `20261223060024` | `publish_business_websites` | `20261223090000_publish_business_websites.sql` | `20261223090000` |
| `20261223060249` | `publish_site_json_assets` | `20261223090010_publish_site_json_assets.sql` | `20261223090010` |

## Git files without a same-named live ledger entry

- `20261106172000_socialos_global_live_search_engine.sql`
- `20261106172500_socialos_search_index_tuning.sql`

## Required reconciliation procedure

1. Freeze production migration deployment; do not run `supabase db push`, `migration repair`, database reset, or migration deletion.
2. Export the live schema and relevant object definitions (tables, views, functions, triggers, policies, grants, extensions, indexes, constraints) using a read-only database connection.
3. Retrieve full Git history for the migration directory, including deleted files, renamed files, all branch commits and PR diffs. Search commit objects for the 36 missing migration names and their SQL contents; do not recreate SQL from filenames alone.
4. Build a three-way map: live version ledger, historical Git migration file, and current live schema object state. Record checksums and source commit for each recovered file.
5. Classify every discrepancy as timestamp rename, migration applied outside Git, deleted/rewritten source, branch-only migration, or unexplained drift.
6. Test a reconstructed baseline against an isolated local PostgreSQL/Supabase stack with disposable synthetic data. Verify that applying only genuinely pending migrations yields the expected schema.
7. Create forward-only corrective migrations only for proven schema differences. Never rewrite the production ledger merely to make counts match.
8. Require a second engineer review and a verified backup/restore path before any production migration.

## Important limitations

- A matching migration name does not prove matching SQL contents.
- The live migration ledger does not itself preserve the original SQL body.
- The current branch scan cannot prove no historical Git commit ever contained the missing SQL; full commit-history recovery remains required.
- No production schema change or migration operation was performed during this audit.

## Release gate

Migration deployment remains **blocked** until every live ledger entry has a traceable source or an explicitly documented external-application record, all current schema differences are understood, and a clean local replay test succeeds.
