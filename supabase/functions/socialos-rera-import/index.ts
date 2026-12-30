import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: cors });
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return Response.json({ error: "Sign-in required" }, { status: 401, headers: cors });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await supabase.auth.getUser(auth.slice(7));
  if (userError || !userData.user) return Response.json({ error: "Valid user session required" }, { status: 401, headers: cors });
  try {
    const body = await req.json();
    const state = String(body.state || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(state)) return Response.json({ error: "Provide a two-letter RERA state code" }, { status: 400, headers: cors });
    const page = Math.max(1, Math.min(25, Number(body.page || 1)));
    const url = new URL("https://reale.in/api/v1/projects");
    url.searchParams.set("state", state); url.searchParams.set("sort", "newest"); url.searchParams.set("page", String(page));
    const upstream = await fetch(url, { headers: { "User-Agent": "SocialOS/1.0 (+https://abhijitbathe1989-svg.github.io/socialos/)", "Accept": "application/json" }, signal: AbortSignal.timeout(20000) });
    if (!upstream.ok) return Response.json({ error: "RERA source returned HTTP " + upstream.status, source: "reale.in" }, { status: 502, headers: cors });
    const payload = await upstream.json();
    const projects = Array.isArray(payload.projects) ? payload.projects : [];
    const rows = projects.filter((p: any) => p.reg_no && p.name).map((p: any) => ({
      state_code: String(p.state_code || state).toUpperCase(), registration_number: String(p.reg_no), project_name: String(p.name),
      promoter_name: p.promoter_name || null, project_type: p.project_type || null, project_status: p.status || "unknown",
      district: p.district || null, tehsil: p.tehsil || null, locality: p.locality || null, address: p.address || null, pincode: p.pincode || null,
      latitude: p.lat == null ? null : Number(p.lat), longitude: p.lng == null ? null : Number(p.lng),
      total_units: p.total_units == null ? null : Number(p.total_units), total_towers: p.total_towers == null ? null : Number(p.total_towers),
      registration_date: p.registration_date || null, completion_date: p.completion_date || null, extended_completion_date: p.extended_completion_date || null,
      source_url: p.url || p.source_url || "https://reale.in/", source_name: "reale.in", source_license: "CC BY 4.0",
      source_last_seen_at: p.last_seen_at || null, imported_at: new Date().toISOString(), raw_details: p.details || {},
    }));
    if (rows.length) {
      const { error } = await supabase.from("rera_project_catalogue").upsert(rows, { onConflict: "state_code,registration_number" });
      if (error) throw error;
    }
    return Response.json({ success: true, state, page, fetched: projects.length, imported: rows.length,
      attribution: "RERA project data: reale.in (CC BY 4.0). Not live sale/rent listings. Verify at the linked state registry.", source: "https://reale.in/data" },
      { headers: { ...cors, "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500, headers: cors });
  }
});