import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://abhijitbathe1989-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const bucket = "socialos-published-sites";
const siteOrigin = "https://mbubkkhpmfkripcycxbw.supabase.co/functions/v1/socialos-publish-website";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (value: unknown, max = 1200) => typeof value === "string" ? value.trim().slice(0, max) : "";
const escXml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!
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
function renderPublicSite(doc: Record<string, any>, canonical: string): string {
  const cfg = doc.page_config || {}, business = doc.business || {}, seo = doc.seo || {};
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );
  const palettes: Record<string, string[]> = {
    midnight: ["#0b1220", "#f5f7fb", "#82e7c3", "#142239", "#2a3d58"],
    light: ["#f6f8fb", "#152033", "#176b54", "#fff", "#e5e9f2"],
    forest: ["#10231d", "#f1fff8", "#a5e6c1", "#18372b", "#365b48"],
    royal: ["#17152e", "#faf8ff", "#b7a6ff", "#282448", "#514b78"],
  };
  const [bg, fg, accent, panel, line] = palettes[cfg.theme] || palettes.light;
  const title = clean(seo.title || cfg.title || business.name || "Business website", 70);
  const description = clean(seo.description || cfg.intro || business.description, 160);
  const email = clean(cfg.email, 254), phone = clean(cfg.phone, 40).replace(/[^+0-9]/g, "");
  const whatsapp = clean(cfg.whatsapp || cfg.phone, 40).replace(/\D/g, "");
  const links = [
    email ? '<a class="button" href="mailto:' + encodeURIComponent(email) + '">' + esc(cfg.cta || "Email us") + '</a>' : "",
    phone ? '<a class="button secondary" href="tel:' + esc(phone) + '">Call us</a>' : "",
    whatsapp.length >= 8 ? '<a class="button secondary" href="https://wa.me/' + esc(whatsapp) + '" rel="noopener noreferrer">WhatsApp</a>' : "",
  ].filter(Boolean).join("");
  const sections = (Array.isArray(cfg.sections) ? cfg.sections : []).slice(0, 30).map((s: any) => {
    const heading = esc(clean(s?.title, 100)), body = esc(clean(s?.body, 1200));
    return heading || body ? '<section class="section"><h2>' + heading + '</h2><p>' + body + '</p></section>' : "";
  }).join("");
  const schema = JSON.stringify({
    "@context": "https://schema.org", "@type": "Organization",
    name: clean(business.name, 160), url: canonical, description,
    email: email || undefined, telephone: phone || undefined,
    address: clean(cfg.location, 300) || undefined,
  }).replace(/</g, "\\u003c");
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="' + esc(canonical) + '"><meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '"><meta name="twitter:card" content="summary"><script type="application/ld+json">' + schema + '</script><style>*{box-sizing:border-box}body{margin:0;background:' + bg + ';color:' + fg + ';font:16px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.wrap{max-width:1080px;margin:auto;padding:26px 22px}.brand{font-size:14px;font-weight:850}.hero{padding:76px 0 55px}.eyebrow{color:' + accent + ';font-size:12px;font-weight:850;letter-spacing:2px;text-transform:uppercase}h1{font-size:clamp(38px,7vw,72px);line-height:1.05;letter-spacing:-2px;max-width:850px;margin:15px 0}h2{font-size:27px}.lead{font-size:19px;max-width:760px;opacity:.84;white-space:pre-line}.actions{display:flex;gap:10px;flex-wrap:wrap}.button{display:inline-block;margin:18px 8px 0 0;padding:12px 18px;border-radius:10px;background:' + accent + ';color:' + bg + ';font-weight:800;text-decoration:none}.button.secondary{background:transparent;color:' + fg + ';border:1px solid ' + line + '}.sections{display:grid;gap:14px}.section{padding:28px;margin:14px 0;border:1px solid ' + line + ';border-radius:16px;background:' + panel + '}.section p{white-space:pre-line;opacity:.86}.footer{padding:35px 0;border-top:1px solid ' + line + ';margin-top:30px;color:' + fg + ';opacity:.7;font-size:13px}@media(max-width:600px){.hero{padding:52px 0 36px}.wrap{padding:20px 16px}}</style></head><body><main class="wrap"><header class="brand">' + esc(business.name) + '</header><section class="hero"><div class="eyebrow">' + esc(business.industry || "Business") + '</div><h1>' + esc(cfg.headline || business.name || title) + '</h1><p class="lead">' + esc(cfg.intro || business.description || description) + '</p><div class="actions">' + links + '</div>' + (cfg.location ? '<p class="lead">' + esc(cfg.location) + '</p>' : '') + '</section><div class="sections">' + sections + '</div><footer class="footer">' + esc(business.name) + (email ? ' · ' + esc(email) : '') + (phone ? ' · ' + esc(phone) : '') + ' · Published with SocialOS</footer></main></body></html>';
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL") || "";
  const secret = keyFromEnv("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (req.method === "GET") {
    if (!url || !secret) return new Response("Service unavailable", { status: 503 });
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const params = new URL(req.url).searchParams;
    if (params.get("sitemap") === "1") {
      const { data: published, error } = await admin.from("website_projects").select("slug,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(50000);
      if (error) return new Response("Sitemap temporarily unavailable", { status: 503 });
      const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        (published || []).map((site: any) => '<url><loc>' + escXml(siteOrigin + "?slug=" + encodeURIComponent(site.slug)) + '</loc>' +
          (site.published_at ? '<lastmod>' + new Date(site.published_at).toISOString() + '</lastmod>' : '') + '</url>').join("") + '</urlset>';
      return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
    }
    const slug = params.get("slug") || "";
    if (!slugOk(slug)) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex" } });
    const { data: file, error } = await admin.storage.from(bucket).download(slug + "/site.json");
    if (error || !file) return new Response("Website not found", { status: 404, headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex" } });
    let doc: Record<string, any>;
    try { doc = JSON.parse(await file.text()); } catch { return new Response("Website content is invalid", { status: 500 }); }
    if (doc.version !== 1 || doc.slug !== slug || !doc.page_config || !doc.business) return new Response("Website content is invalid", { status: 500 });
    const canonical = siteOrigin + "?slug=" + encodeURIComponent(slug);
    return new Response(renderPublicSite(doc, canonical), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" } });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const publishable = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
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
    .select("business_name,industry,description")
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
    .eq("status", "published").eq("slug", project.slug).neq("id", project.id).maybeSingle();
  if (collision) return json({ error: "That public website address is already in use. Change the website slug and try again." }, 409);

  const publishedAt = new Date().toISOString();
  const publicUrl = siteOrigin + "/site.html?slug=" + encodeURIComponent(project.slug);
  const publicDocument = {
    version: 1,
    slug: project.slug,
    site_type: project.site_type,
    business: {
      name: clean(business.business_name, 160),
      industry: clean(business.industry, 80),
      description: clean(business.description, 1000),
    },
    page_config: {
      title: clean(cfg.title || project.name, 100),
      headline: clean(cfg.headline || project.name, 160),
      intro: clean(cfg.intro, 1000),
      cta: clean(cfg.cta || "Contact us", 60),
      email,
      phone,
      whatsapp,
      location: clean(cfg.location, 300),
      theme: ["midnight", "light", "forest", "royal"].includes(cfg.theme) ? cfg.theme : "light",
      sections: (Array.isArray(cfg.sections) ? cfg.sections : []).slice(0, 30).map((section: any) => ({
        type: clean(section?.type, 30),
        title: clean(section?.title, 100),
        body: clean(section?.body, 1200),
      })),
    },
    seo: {
      title: clean(project.seo?.title || cfg.title || project.name, 70),
      description: clean(project.seo?.description || cfg.intro || business.description, 160),
    },
    published_at: publishedAt,
    public_url: publicUrl,
  };
  const objectPath = project.slug + "/site.json";
  const { error: uploadError } = await admin.storage.from(bucket).upload(objectPath, new Blob([JSON.stringify(publicDocument)], { type: "application/json" }), {
    contentType: "application/json", cacheControl: "300", upsert: true,
  });
  if (uploadError) return json({ error: "Website publishing failed while saving public site content.", detail: uploadError.message }, 502);

  const { error: updateError } = await userDb.from("website_projects").update({ status: "published", published_at: publishedAt })
    .eq("id", project.id).eq("owner_id", authData.user.id);
  if (updateError) {
    await admin.storage.from(bucket).remove([objectPath]);
    return json({ error: "The page data was uploaded but the publication record could not be saved.", detail: updateError.message }, 502);
  }

  const { data: published } = await admin.from("website_projects").select("slug,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(500);
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (published || []).map((site: any) => {
      const loc = siteOrigin + "/site.html?slug=" + encodeURIComponent(site.slug);
      return "<url><loc>" + escXml(loc) + "</loc>" + (site.published_at ? "<lastmod>" + new Date(site.published_at).toISOString() + "</lastmod>" : "") + "</url>";
    }).join("") + "</urlset>";
  const { error: sitemapError } = await admin.storage.from(bucket).upload("sitemap.xml", new Blob([sitemap], { type: "application/xml" }), { contentType: "application/xml", cacheControl: "600", upsert: true });

  return json({
    published: true,
    url: publicUrl,
    sitemap_url: url.replace(/\/$/, "") + "/storage/v1/object/public/" + bucket + "/sitemap.xml",
    indexing_files_ready: !sitemapError,
    indexing_warning: sitemapError?.message || null,
    notice: "Your business website is live on SocialOS Pages. The page includes a crawlable URL, dynamic title and description, canonical metadata and Organization structured data. Submit the sitemap to Google Search Console and Bing Webmaster Tools; indexing and rankings are not guaranteed.",
  });
});
