const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const secret = Deno.env.get("SOCIALOS_WORKER_SECRET");
  if (!secret || req.headers.get("x-socialos-worker-secret") !== secret) {
    return json({ error: "Unauthorized worker" }, 401);
  }

  // No provider adapters or platform contract tests exist yet. Fail before
  // loading the service-role key or claiming jobs so a scheduled invocation
  // cannot consume, fail, or publish queued customer content.
  return json({
    error: "Publishing is disabled until provider adapters and contract tests are implemented.",
    code: "PUBLISHING_ADAPTERS_NOT_READY",
    claimed: 0,
    published: 0,
  }, 503);
});
