/**
 * The phone app's Worker. Static assets never reach it; /api/* does. It lets a request through
 * only with a valid Cloudflare Access login, then forwards it to the vault over the service
 * binding with the vault's API key. Access in front of this Worker does the login; the check
 * here makes sure a missing or switched-off Access never means an open door.
 */
import { AccessUnavailable, verifyAccessJwt } from "./access";

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    // shortcut: read-only, so the phone cannot change the vault; open up per route when it needs to.
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });

    const token = request.headers.get("Cf-Access-Jwt-Assertion");
    try {
      // !! rather than !== "": wrangler types ACCESS_AUD as its configured value, but an empty one must still refuse.
      const ok = token !== null && !!env.ACCESS_AUD && (await verifyAccessJwt(token, { teamDomain: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD }));
      if (!ok) return Response.json({ error: "Sign in through Cloudflare Access" }, { status: 401 });
    } catch (error) {
      if (!(error instanceof AccessUnavailable)) throw error;
      console.log(JSON.stringify({ event: "access_unavailable", message: error.message }));
      return Response.json({ error: "Access is unavailable, try again" }, { status: 503 });
    }

    // The host is ignored by a service binding; only path and query reach the vault.
    return env.VAULT.fetch(new Request(`https://vault${url.pathname}${url.search}`, { headers: { Authorization: `Bearer ${env.VAULT_API_KEY}` } }));
  },
} satisfies ExportedHandler<Env>;
