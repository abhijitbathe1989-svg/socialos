import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://abhijitbathe1989-svg.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const bucket = "socialos-published-sites";
const siteOrigin = "https://abhijitbathe1989-svg.github.io/socialos";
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
    .select("business_name,industry,description")
    .eq("id", project.business_id).eq("owner_id", authData.user.id).maybeSingle();
  if (businessError || !business) return json({ error: "The business workspace could not be verified." }, 403);
  const cfg = project.page_config || {};
  const email = clean(cfg.email, 254);
  const phone = clean(cfg.phone, 40);
  const whatsapp = clean(cfg.whatsapp, 40);
  if (!email && !phone && !whatsapp) return json({ error: "Add a business email, phone number or WhatsApp number before publishing so customers can contact you." }, 400);
  if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return json({ error: "Enter a valid business email address." }, 400);
  if (whatsapp && !/^\\+?[0-9 ()-]{8,20}$/.test(whatsapp)) return json({ error: "Enter a valid WhatsApp number with country code." }, 400);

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
    sitemap_url: url.replace(/\\/$/, "") + "/storage/v1/object/public/" + bucket + "/sitemap.xml",
    indexing_files_ready: !sitemapError,
    indexing_warning: sitemapError?.message || null,
    notice: "Your business website is live on SocialOS Pages. The page includes a crawlable URL, dynamic title and description, canonical metadata and Organization structured data. Submit the sitemap to Google Search Console and Bing Webmaster Tools; indexing and rankings are not guaranteed.",
  });
});
