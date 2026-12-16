// Discord authorizes identity only. Exchange the one-use code here, discard the
// Discord credentials, and give the page an opaque, short-lived paint session.
import { designOf, options } from "../../src/fleet.mjs";

const TTL = 3600;
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const sessionKey = async token =>
  "hangar:" + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));

async function identify(env, { code, verifier }) {
  if (typeof code !== "string" || !code || code.length > 512 ||
      typeof verifier !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(verifier)) return;
  // Workers support manual redirects. Reject 3xx via the ok checks below
  // so neither the verifier nor the bearer token follows a redirect.
  const exchange = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST", redirect: "manual",
    body: new URLSearchParams({
      client_id: env.DISCORD_APP_ID, grant_type: "authorization_code",
      redirect_uri: env.SITE_URL, code, code_verifier: verifier
    })
  });
  if (!exchange.ok) return;
  const { access_token, scope } = await exchange.json();
  if (!access_token || !scope?.split(" ").includes("identify")) return;
  const me = await fetch("https://discord.com/api/v10/users/@me", {
    redirect: "manual", headers: { Authorization: "Bearer " + access_token }
  });
  if (!me.ok) return;
  const { id } = await me.json();
  if (typeof id === "string" && /^\d{15,20}$/.test(id)) return id;
}

function validShip(ship) {
  return ship && typeof ship === "object" &&
    Object.keys(ship).length === Object.keys(options).length &&
    Object.entries(options).every(([k, choices]) => typeof ship[k] === "string" && Object.hasOwn(choices, ship[k]));
}

export async function handleHangar(request, env, { getState, saveShip, accountName }) {
  const origin = env.SITE_URL && new URL(env.SITE_URL).origin;
  if (!origin || request.headers.get("Origin") !== origin) return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Cache-Control": "no-store",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  };
  const reply = (status, data = {}) => Response.json(data, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405);
  const action = new URL(request.url).pathname.slice("/hangar/".length);
  if (!env.DISCORD_APP_ID) return reply(503);
  if (!/^application\/json(;|$)/i.test(request.headers.get("Content-Type") || "")) return reply(415);
  if (Number(request.headers.get("Content-Length")) > 4096) return reply(413);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply(400);

  try {
    if (action === "config") return reply(200, { clientId: env.DISCORD_APP_ID, redirectUri: env.SITE_URL });
    if (action === "login") {
      const owner = await identify(env, body);
      if (!owner) return reply(401);
      const { entry } = await getState(owner);
      if (!entry) return reply(200, { accounts: [] });
      const accounts = entry.accounts.map(a => ({
        name: accountName(entry.name, a.slot), owner, slot: a.slot, url: a.url, ship: designOf(a)
      }));
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      await env.ROSTER.put(await sessionKey(token), JSON.stringify({ owner, expires: Date.now() + TTL * 1000 }),
        { expirationTtl: TTL });
      return reply(200, { token, accounts });
    }
    if (action !== "save" && action !== "logout") return reply(404);
    const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("Authorization"))?.[1];
    if (!token) return reply(401);
    const key = await sessionKey(token);
    const session = await env.ROSTER.get(key, "json");
    if (!session || Date.now() >= session.expires) return reply(401);
    if (action === "logout") {
      await env.ROSTER.delete(key);
      return reply(200);
    }

    // Only the session identifies the owner. Check the current slot AND link so
    // a stale open tab cannot repaint a replacement account after /link.
    const { slot, url, ship } = body;
    if (Object.keys(body).length !== 3 || !Number.isInteger(slot) || typeof url !== "string" ||
        !validShip(ship)) return reply(400);
    const { entry, found } = await getState(session.owner);
    const account = entry?.accounts.find(a => a.slot === slot && a.url === url);
    if (!account) return reply(409);
    await saveShip(env, found, account, ship);
    return reply(200, { ship });
  } catch {
    // Never log authorization codes, tokens or exchange responses.
    return reply(503);
  }
}
