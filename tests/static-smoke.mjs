import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve("web");
const pages = [
  "index.html",
  "for-businesses.html",
  "marketing-studio.html",
  "agency-publishing.html",
  "marketplace.html",
  "provider-dashboard.html",
  "admin.html",
  "command-center.html",
  "properties.html",
  "billing.html",
  "presentation.html",
  "website-builder.html",
  "site.html",
  "discover.html",
  "universal-search.html",
];
let failures = 0;
const fail = (page, message) => { failures++; console.error("FAIL", page, message); };
for (const page of pages) {
  const file = path.join(root, page);
  if (!fs.existsSync(file)) { fail(page, "page file is missing"); continue; }
  const html = fs.readFileSync(file, "utf8");
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) fail(page, `duplicate id: ${id}`);
    seen.add(id);
  }
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let inlineIndex = 0;
  for (const [, attrs, source] of scripts) {
    if (!source.trim()) continue;
    inlineIndex++;
    try { new vm.Script(source, { filename: `${page}#inline-${inlineIndex}` }); }
    catch (error) { fail(page, `inline JavaScript syntax: ${error.message}`); }
  }
  const localTargets = new Set();
  for (const [, raw] of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const value = raw.trim();
    if (!value || /^(?:https?:|mailto:|tel:|data:|javascript:|#|\/)/i.test(value) || value.includes("${")) continue;
    const target = value.split(/[?#]/)[0];
    if (target) localTargets.add(path.resolve(root, path.dirname(page), target));
  }
  for (const target of localTargets) {
    if (!fs.existsSync(target)) fail(page, `broken local link or asset: ${path.relative(root, target)}`);
  }

  // Guard the link-checking expressions with fixtures so escaping regressions are caught.
  const linkFixture = '<a href="#missing" target="_blank"></a>';
  const fixtureLink = [...linkFixture.matchAll(/<a\b([^>]*?)\bhref=["']([^"']+)["']([^>]*)>/gi)][0];
  if (!fixtureLink || !/\btarget=["']_blank["']/i.test(fixtureLink[0]) || /\brel=["'][^"']*noopener/i.test(fixtureLink[0])) {
    throw new Error("Link validation regex fixture failed");
  }

  // Validate same-page and local-page fragment navigation targets.
  const links = [...html.matchAll(/<a\b([^>]*?)\bhref=["']([^"']+)["']([^>]*)>/gi)];
  for (const [, before, href, after] of links) {
    const targetBlank = /\btarget=["']_blank["']/i.test(before + after);
    if (targetBlank && !/\brel=["'][^"']*noopener/i.test(before + after)) {
      fail(page, `external/new-tab link lacks rel="noopener": ${href}`);
    }
    if (!href.includes("#") || /^(?:https?:|mailto:|tel:|javascript:)/i.test(href)) continue;
    const [rawPath, rawFragment] = href.split("#");
    if (!rawFragment) continue;
    const targetPath = rawPath ? path.resolve(root, path.dirname(page), rawPath.split("?")[0]) : file;
    if (!fs.existsSync(targetPath) || !targetPath.endsWith(".html")) continue;
    const targetHtml = fs.readFileSync(targetPath, "utf8");
    const targetIds = new Set([...targetHtml.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
    let fragment = rawFragment;
    try { fragment = decodeURIComponent(rawFragment); } catch {}
    if (!targetIds.has(fragment)) fail(page, `broken navigation fragment: ${href}`);
  }
  const refs = new Set([
    ...[...html.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map(m => m[1]),
    ...[...html.matchAll(/\$\(["']([^"']+)["']\)/g)].map(m => m[1]),
  ]);
  for (const id of refs) if (!seen.has(id)) fail(page, `script references missing DOM id: ${id}`);
  console.log(`CHECKED ${page}: ${ids.length} ids, ${inlineIndex} inline scripts, ${refs.size} static DOM references`);
}
// Marketing Studio must expose key external catalogue, search and inventory providers.
const marketingHtml = fs.readFileSync(path.join(root, "marketing-studio.html"), "utf8");
for (const provider of [
  "Google Merchant Center", "Google Search Console", "Bing Webmaster Tools",
  "Yandex Webmaster", "Baidu Search Resource Platform", "Microsoft Advertising",
  "Amazon Selling Partner API", "Amazon Ads API", "Apple Business Connect",
  "WooCommerce", "Adobe Commerce / Magento", "Housing.com Developer",
  "99acres Partner Feed", "Magicbricks Partner Feed", "ERP / POS / Inventory Feed",
]) {
  if (!marketingHtml.includes(provider)) fail("marketing-studio.html", `missing integration catalogue entry: ${provider}`);
}
const integrationDoc = fs.readFileSync(path.resolve("docs/INTEGRATION_PLATFORM_ROADMAP.md"), "utf8").toLowerCase();
for (const contract of ["source_updated_at", "synced_at", "dead-letter", "tenant isolation", "check availability", "portal-approved feed"]) {
  if (!integrationDoc.includes(contract)) fail("docs/INTEGRATION_PLATFORM_ROADMAP.md", `missing integration architecture contract: ${contract}`);
}
// Universal Search foundation must be discoverable and clearly label synthetic data.
const universalSearchHtml = fs.readFileSync(path.join(root, "universal-search.html"), "utf8");
for (const token of ["Prototype data mode", "Sample source", "data-kind=\"social\"", "data-domain=\"research\"", "function escapeHtml", "canonical URL", "not live results"]) {
  if (!universalSearchHtml.includes(token)) fail("universal-search.html", `search foundation contract missing: ${token}`);
}
if (!fs.readFileSync(path.join(root, "index.html"), "utf8").includes('href="universal-search.html"')) fail("index.html", "Universal Search navigation link is missing");
// Public search surfaces must use the live, server-side search RPCs.
const searchContracts = {
  "marketplace.html": ["search_marketplace_providers", "search_global_services", "search_global_cities"],
  "properties.html": ["search_published_property_listings_v2", "search_published_property_service_providers", "search_global_cities"],
};
for (const [page, requiredFunctions] of Object.entries(searchContracts)) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  for (const functionName of requiredFunctions) {
    if (!html.includes(`.rpc("${functionName}"`) && !html.includes(`.rpc('${functionName}'`)) {
      fail(page, `live search RPC is not wired: ${functionName}`);
    }
  }
}
const workspaceHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [inputId, listId] of [["leadSearch", "leadList"], ["campaignSearch", "campaignList"], ["productSearch", "productList"], ["taskSearch", "taskList"]]) {
  if (!workspaceHtml.includes(`id="${inputId}"`)) fail("index.html", `workspace search input is missing: ${inputId}`);
  if (!workspaceHtml.includes(`bindListSearch("${inputId}","${listId}")`)) fail("index.html", `workspace search is not wired to ${listId}`);
}
const marketplaceHtml = fs.readFileSync(path.join(root, "marketplace.html"), "utf8");
if (marketplaceHtml.includes(".limit(500)")) fail("marketplace.html", "legacy capped client-side provider search remains");
const propertyHtml = fs.readFileSync(path.join(root, "properties.html"), "utf8");
if (propertyHtml.includes('from("published_property_service_providers")')) {
  fail("properties.html", "legacy direct property-provider query remains");
}
// Subscription billing safety contracts: test-mode only, idempotent checkout, retryable webhooks.
const repoRoot = path.resolve(root, "..");
// Website builder contracts: tenant-scoped persistence, safe preview rendering and export.
const websiteBuilderHtml = fs.readFileSync(path.join(root, "website-builder.html"), "utf8");
for (const token of ["website_projects", "business_profiles", 'sandbox=""', "function htmlDoc()", "URL.createObjectURL"]) {
  if (!websiteBuilderHtml.includes(token)) fail("website-builder.html", `website builder contract missing: ${token}`);
}
if (!workspaceHtml.includes('href="website-builder.html"')) fail("index.html", "Website Builder navigation link is missing");
const websiteMigration = fs.readFileSync(path.join(repoRoot, "supabase/migrations/20261223070000_socialos_website_builder_foundation.sql"), "utf8");
for (const token of ["enable row level security", "website_projects_owner_select", "website_projects_owner_insert", "website_projects_owner_update", "website_projects_owner_delete", "octet_length(page_config::text) <= 524288"]) {
  if (!websiteMigration.toLowerCase().includes(token.toLowerCase())) fail("website builder migration", `tenant/security contract missing: ${token}`);
}
const checkoutSource = fs.readFileSync(path.join(repoRoot, "supabase/functions/socialos-create-checkout/index.ts"), "utf8");
const webhookSource = fs.readFileSync(path.join(repoRoot, "supabase/functions/socialos-stripe-webhook/index.ts"), "utf8");
const portalSource = fs.readFileSync(path.join(repoRoot, "supabase/functions/socialos-create-portal/index.ts"), "utf8");
const billingMigration = fs.readFileSync(path.join(repoRoot, "supabase/migrations/20261223044405_harden_subscription_billing_lifecycle.sql"), "utf8");
for (const [label, source, required] of [
  ["checkout", checkoutSource, ['startsWith("sk_test_")', 'startsWith("rk_test_")', "session.livemode !== false", "Idempotency-Key", "idempotency_key", "billing_subscriptions"]],
  ["webhook", webhookSource, ["crypto.subtle.verify", "event.livemode !== false", "priorEvent?.processed_at", "apply_billing_subscription_event", "apply_billing_subscription_status", "checkout.session.async_payment_failed", "checkout.session.expired"]],
  ["customer portal", portalSource, ['startsWith("sk_test_")', 'startsWith("rk_test_")', "billing_portal/sessions", "portal.livemode !== false"]],
  ["billing migration", billingMigration, ["drop constraint if exists billing_subscriptions_stripe_customer_id_key", "socialos_checkout_sessions_idempotency_key_uidx", "apply_billing_subscription_event", "apply_billing_subscription_status", "to service_role"]],
]) {
  for (const token of required) if (!source.includes(token)) fail(label, `required billing safety contract missing: ${token}`);
}
const billingPage = fs.readFileSync(path.join(root, "billing.html"), "utf8");
if (!billingPage.includes("request_id:btn.dataset.requestId")) fail("billing.html", "checkout request idempotency key is not sent by the client");
if (!billingPage.includes("socialos-create-portal") || !billingPage.includes("resumeCheckout")) fail("billing.html", "subscription management or pending-checkout recovery UI is missing");
const discoveryHtml = fs.readFileSync(path.join(root, "discover.html"), "utf8");
for (const token of ["search_published_products", "search_marketplace_providers", "search_published_property_listings_v2", "Check availability", "Confirm with agent", "aria-pressed"]) {
  if (!discoveryHtml.includes(token)) fail("discover.html", `unified discovery contract missing: ${token}`);
}
const websiteStudio = fs.readFileSync(path.resolve(repoRoot, "web/website-builder.html"), "utf8");
for (const token of ["id=" + '"siteBrief"', "id=" + '"generateStarter"', "function generateStarter()", "function makeStarterSections(", 'sandbox=""', "prefers-reduced-motion", "A live generative AI provider is not connected yet"]) {
  if (!websiteStudio.includes(token)) fail("website-builder.html", "website studio feature or safety contract missing: " + token);
}
const productSearchHardening = fs.readFileSync(path.resolve(repoRoot, "supabase/migrations/20261223081000_isolate_public_product_search.sql"), "utf8").toLowerCase();
for (const token of ["create or replace function private.search_published_products", "security definer", "create or replace function public.search_published_products", "security invoker", "revoke all on function public.search_published_products", "grant execute on function private.search_published_products"]) {
  if (!productSearchHardening.includes(token)) fail("product search isolation migration", "function isolation contract missing: " + token);
}
const productMigration = fs.readFileSync(path.resolve(repoRoot, "supabase/migrations/20261223080000_unified_public_product_catalogue.sql"), "utf8");
for (const token of ["is_published boolean not null default false", "security_invoker = true", "products_public_catalog_read", "availability_updated_at", "revoke all on function public.search_published_products"]) {
  if (!productMigration.toLowerCase().includes(token.toLowerCase())) fail("product catalogue migration", `public catalogue security contract missing: ${token}`);
}
if (!workspaceHtml.includes('href="discover.html"')) fail("index.html", "Unified public catalogue navigation link is missing");
const apiSource = fs.readFileSync(path.resolve(repoRoot, "supabase/functions/socialos-api/index.ts"), "utf8");
for (const token of ["catalogueType", "catalogue_type", "is_published:publish", "image_url"]) {
  if (!apiSource.includes(token)) fail("socialos-api", "product publishing API contract missing: " + token);
}
const hardenedProductSearch = fs.readFileSync(path.resolve(repoRoot, "supabase/migrations/20261223080500_harden_public_product_search.sql"), "utf8").toLowerCase();
for (const token of ["security definer", "set search_path = ''", "revoke all on function public.search_published_products", "grant execute on function public.search_published_products", "p.catalogue_type = 'product'", "p.is_published = true", "p.is_active = true"]) {
  if (!hardenedProductSearch.includes(token)) fail("public product search migration", "public RPC hardening contract missing: " + token);
}
// Public website publishing must be owner-authorized, static, crawlable and read-only to anonymous visitors.
const publishMigration = fs.readFileSync(path.resolve(repoRoot, "supabase/migrations/20261223090000_publish_business_websites.sql"), "utf8").toLowerCase();
for (const token of ["status in ('draft','review','published')", "published_at", "website_projects_published_slug_uidx", "socialos-published-sites", "public", "file_size_limit"]) {
  if (!publishMigration.includes(token)) fail("website publishing migration", "publishing schema contract missing: " + token);
}
const publishFunction = fs.readFileSync(path.resolve(repoRoot, "supabase/functions/socialos-publish-website/index.ts"), "utf8");
for (const token of ["auth.getUser()", "project.owner_id !== authData.user.id", "business_profiles", "status", "published_at", "storage.from(bucket).upload", "application/json", "?slug=", '"Content-Type": "text/html; charset=utf-8"', "application/xml; charset=utf-8", "application/ld+json", "params.get(\"sitemap\")", "publishedRow", "Add a business email, phone number or WhatsApp number"]) {
  if (!publishFunction.includes(token)) fail("website publisher", "publisher security/SEO contract missing: " + token);
}
for (const token of ['id="publish"', 'id="phone"', 'id="whatsapp"', 'id="location"', 'id="publishedLink"', 'sb.functions.invoke("socialos-publish-website"', 'function showPublishedLink(p)']) {
  if (!websiteBuilderHtml.includes(token)) fail("website-builder.html", "business publishing UI missing: " + token);
}
const crawlerRules = fs.readFileSync(path.resolve(repoRoot, "web/robots.txt"), "utf8");
if (!crawlerRules.includes("socialos-publish-website?sitemap=1")) fail("robots.txt", "crawler sitemap endpoint missing");
if (failures) { console.error("\\n" + failures + " smoke-check failure(s)"); process.exit(1); }
console.log("\\nSocialOS static smoke checks passed for " + pages.length + " pages.");
