import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://abhijitbathe1989-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const bucket = "socialos-published-sites";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (value: unknown, max = 1200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
);
const slugOk = (value: string) => /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(value);
function keyFromEnv(name: string, legacy: string): string {
  const raw = Deno.env.get(name);
  if (raw) {
    try { const parsed = JSON.parse(raw); if (parsed.default) return parsed.default; } catch { /* legacy plain key */ }
    if (!raw.trim().startsWith("{")) return raw;
  }
  return Deno.env.get(legacy) || "";
}
function renderPage(project: Record<string, any>, business: Record<string, any>, canonical: string): string {
  const cfg = project.page_config || {};
  const seo = project.seo || {};
  const title = clean(seo.title || cfg.title || business.business_name, 70) || business.business_name;
  const description = clean(seo.description || cfg.intro || business.description, 160);
  const palette: Record<string, string[]> = {
    midnight: ["#0b1220", "#f5f7fb", "#82e7c3"],
    light: ["#f6f8fb", "#152033", "#176b54"],
    forest: ["#10231d", "#f1fff8", "#a5e6c1"],
    royal: ["#17152e", "#faf8ff", "#b7a6ff"],
  };
  const [bg, fg, accent] = palette[cfg.theme] || palette.light;
  const phone = clean(cfg.phone, 40);
  const email = clean(cfg.email, 254);
  const whatsapp = clean(cfg.whatsapp || phone, 40).replace(/\D/g, "");
  const location = clean(cfg.location || business.address, 300);
  const cta = clean(cfg.cta || "Contact us", 60);
  const contactLinks = [
    email ? '<a class="button" href="mailto:' + encodeURIComponent(email) + '">' + esc(cta) + '</a>' : "",
    phone ? '<a class="button secondary" href="tel:' + esc(phone.replace(/[^+0-9]/g, "")) + '">Call us</a>' : "",
    whatsapp ? '<a class="button secondary" href="https://wa.me/' + esc(whatsapp) + '" rel="noopener">WhatsApp</a>' : "",
  ].filter(Boolean).join("");
  const sections = (Array.isArray(cfg.sections) ? cfg.sections : []).slice(0, 30).map((section: any) => {
    const heading = esc(clean(section?.title, 100));
    const body = esc(clean(section?.body, 1200)).replace(/\n/g, "<br>");
    return heading || body ? '<section class="section"><h2>' + heading + '</h2><p>' + body + '</p></section>' : "";
  }).join("");
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: clean(business.business_name, 160),
    url: canonical,
    description,
    email: email || undefined,
    telephone: phone || undefined,
    address: location || undefined,
  };
  const schemaText = JSON.stringify(schema).replace(/</g, "\\u003c");
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="' + esc(canonical) + '"><meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '"><meta name="twitter:card" content="summary"><script type="application/ld+json">' + schemaText + '</script><style>*{box-sizing:border-box}body{margin:0;background:' + bg + ';color:' + fg + ';font:16px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.wrap{max-width:1080px;margin:auto;padding:26px 22px}.hero{padding:76px 0 55px}.eyebrow{color:' + accent + ';font-weight:800;letter-spacing:2px;text-transform:uppercase;font-size:12px}h1{font-size:clamp(38px,7vw,72px);line-height:1.05;max-width:850px;letter-spacing:-2px;margin:15px 0}h2{font-size:27px}.lead{font-size:19px;max-width:720px;opacity:.84}.button{display:inline-block;margin:18px 8px 0 0;padding:12px 18px;border-radius:9px;background:' + accent + ';color:' + bg + ';font-weight:800;text-decoration:none}.button.secondary{background:transparent;color:' + fg + ';border:1px solid ' + accent + '}.section{padding:28px;margin:14px 0;border:1px solid ' + accent + '66;border-radius:16px;background:' + fg + '0a}.section p{opacity:.86}.footer{padding:35px 0;opacity:.7;font-size:13px;border-top:1px solid ' + accent + '55;margin-top:30px}@media(max-width:600px){.hero{padding:48px 0 32px}.wrap{padding:20px 16px}}</style></head><body><main class="wrap"><header><strong>' + esc(business.business_name) + '</strong></header><section class="hero"><div class="eyebrow">' + esc(clean(business.industry, 80) || "Welcome") + '</div><h1>' + esc(clean(cfg.headline || business.business_name, 160)) + '</h1><p class="lead">' + esc(clean(cfg.intro || description, 1000)) + '</p>' + contactLinks + (location ? '<p class="lead">' + esc(location) + '</p>' : '') + '</section>' + sections + '<footer class="footer">' + esc(business.business_name) + (email ? ' · ' + esc(email) : '') + (phone ? ' · ' + esc(phone) : '') + '</footer></main></body></html>';
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL") || "";
  const publishable = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const secret = keyFromEnv("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization") || "";
  if (!url || !publishable || !secret || !authorization.startsWith("Bearer ")) return json({ error: "Sign in is required to publish." }, 401);
  if (Number(req.headers.get("content-length") || 0) > 4096) return json({ error: "Request too large." }, 413);
  const userDb = createClient(url, publishable, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userDb.auth.getUser();
  if (authError || !authData.user) return json({ error: "Your session is invalid. Sign in again." }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return json({ error: "A valid website project is required." }, 400);

  const { data: project, error: projectError } = await userDb.from("website_projects")
    .select("id,business_id,owner_id,name,slug,site_type,status,page_config,seo")
    .eq("id", projectId).maybeSingle();
  if (projectError || !project || project.owner_id !== authData.user.id) return json({ error: "Website not found or you do not own it." }, 404);
  if (!slugOk(project.slug)) return json({ error: "The website URL slug is invalid. Rename the website and try again." }, 400);

  const { data: business, error: businessError } = await userDb.from("business_profiles")
    .select("business_name,industry,description,website_url")
    .eq("id", project.business_id).eq("owner_id", authData.user.id).maybeSingle();
  if (businessError || !business) return json({ error: "The business workspace could not be verified." }, 403);
  const cfg = project.page_config || {};
  const email = clean(cfg.email, 254);
  const phone = clean(cfg.phone, 40);
  const whatsapp = clean(cfg.whatsapp, 40);
  if (!email && !phone && !whatsapp) return json({ error: "Add a business email, phone number or WhatsApp number before publishing so customers can contact you." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid business email address." }, 400);
  if (whatsapp && !/^\+?[0-9 ()-]{8,20}$/.test(whatsapp)) return json({ error: "Enter a valid WhatsApp number with country code." }, 400);

  const { data: collision } = await admin.from("website_projects").select("id")
    .eq("status", "published").ilike("slug", project.slug).neq("id", project.id).maybeSingle();
  if (collision) return json({ error: "That public website address is already in use. Change the website slug and try again." }, 409);

  const base = url.replace(/\/$/, "") + "/storage/v1/object/public/" + bucket + "/";
  const canonical = base + encodeURIComponent(project.slug) + "/index.html";
  const html = renderPage(project, business, canonical);
  const objectPath = project.slug + "/index.html";
  const { error: uploadError } = await admin.storage.from(bucket).upload(objectPath, new Blob([html], { type: "text/html" }), {
    contentType: "text/html", cacheControl: "300", upsert: true,
  });
  if (uploadError) return json({ error: "Website publishing failed while uploading the page.", detail: uploadError.message }, 502);

  const { error: updateError } = await userDb.from("website_projects").update({ status: "published", published_at: new Date().toISOString() })
    .eq("id", project.id).eq("owner_id", authData.user.id);
  if (updateError) {
    await admin.storage.from(bucket).remove([objectPath]);
    return json({ error: "The page was uploaded but the publication record could not be saved.", detail: updateError.message }, 502);
  }

  const { data: published } = await admin.from("website_projects").select("slug,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(500);
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (published || []).map((site: any) => '<url><loc>' + esc(base + encodeURIComponent(site.slug) + '/index.html') + '</loc>' +
      (site.published_at ? '<lastmod>' + new Date(site.published_at).toISOString() + '</lastmod>' : '') + '</url>').join("") + '</urlset>';
  const { error: sitemapError } = await admin.storage.from(bucket).upload("sitemap.xml", new Blob([sitemap], { type: "application/xml" }), { contentType: "application/xml", cacheControl: "600", upsert: true });
  const robots = "User-agent: *\\nAllow: /\\nSitemap: " + base + "sitemap.xml\\n";
  const { error: robotsError } = await admin.storage.from(bucket).upload("robots.txt", new Blob([robots], { type: "text/plain" }), { contentType: "text/plain", cacheControl: "600", upsert: true });

  return json({
    published: true,\n    indexing_files_ready: !sitemapError && !robotsError,\n    indexing_warning: sitemapError?.message || robotsError?.message || null,
    url: canonical,
    sitemap_url: base + "sitemap.xml",
    robots_url: base + "robots.txt",
    notice: "Your business website is live. Search engines can crawl its HTML, canonical URL and structured data. Submit the sitemap to Google Search Console and Bing Webmaster Tools to request discovery; indexing and rankings are not guaranteed.",
  });
});
