// Discord authorizes identity only. Exchange the one-use code here, discard the
// Discord credentials, and give the page an opaque, short-lived paint session.
import { designOf, options, recordKey, frostOwner, frostHull, isIceHull, mochiOwner, pandaDefault, fixedFinish, waveOwner, snailHull, tokoOwner, nightfallHull, nightwatchOwner, nightwatchHull, evolvingOwner, afterglowHull, evolvingDefault, validCloudIntensity, hullsFor, isZandobot, finishes, defaultFinish } from "../../src/fleet.mjs";

import participants from "../../participants.json" with { type: "json" };

const seeds = (participants.participants ?? participants).filter(p => !p.owner && p.url);
const seedKey = "fleet:seed-designs";
export async function seedDesigns(env) {
  const stored = await env.ROSTER.get(seedKey, "json");
  return Object.fromEntries(seeds.map(seed => {
    const key = recordKey(seed);
    const ship = stored?.[key] ?? seed.ship;
    if (!isZandobot(seed.owner, seed.url)) return [key, ship];
    // The original pre-Hangar paint record predates both fields and was
    // displayed as Event Horizon. New standard saves always include underbelly.
    const legacy = ship?.underbelly == null && ship?.finish == null && ship?.hull !== afterglowHull && !fixedFinish(ship?.hull);
    return [key, designOf({ ...seed, ship: legacy ? undefined : ship })];
  }).filter(([, ship]) => ship));
}

// This permission is independent of /remove and /announce privileges.
const managesFleet = (env, id) => !!id && id === env.HANGAR_OWNER_ID;

async function editableAccounts(env, owner, { getState, getFleet, accountName }) {
  if (managesFleet(env, owner)) {
    const [fleet, designs] = await Promise.all([getFleet(), seedDesigns(env)]);
    const fixed = seeds.map(p => ({ ...p, owner: null, slot: 0, ship: designs[recordKey(p)] ?? p.ship }));
    return [...fixed, ...fleet].map(a => ({
      name: a.name, owner: a.owner, slot: a.slot, url: a.url, ship: designOf(a)
    }));
  }
  const { entry } = await getState(owner);
  return (entry?.accounts ?? []).map(a => ({
    name: accountName(entry.name, a.slot), owner, slot: a.slot, url: a.url, ship: currentDesign(a, owner)
  }));
}

// Apply signature defaults on read, preserving saved choices independently per slot.
export function equippedShip(account, owner) {
  if (owner === evolvingOwner && (!account.signatureChosen || account.ship?.hull === afterglowHull)) {
    return evolvingDefault(account.slot);
  }
  if (owner === waveOwner && account.slot === 1 && !account.ship) {
    return designOf({ ...account, owner, ship: { hull: snailHull } });
  }
  if (owner === tokoOwner && account.slot === 1 && !account.ship) {
    return designOf({ ...account, owner, ship: { hull: nightfallHull } });
  }
  if (owner === nightwatchOwner && !account.signatureChosen) {
    return designOf({ ...account, owner, ship: { hull: nightwatchHull } });
  }
  if (owner === mochiOwner && !account.signatureChosen) {
    return designOf({ ...account, owner, ship: { hull: pandaDefault(account.slot) } });
  }
  if (owner === frostOwner && !account.signatureChosen && [1, 2].includes(account.slot)) {
    const colors = account.slot === 1 ? { canopy: "sapphire", engine: "ice" } : account.ship;
    return designOf({ ...account, owner, ship: { ...colors, hull: frostHull } });
  }
  return account.ship;
}

export function currentDesign(account, owner) {
  return designOf({ ...account, owner, ship: equippedShip(account, owner) });
}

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

function validShip(ship, owner, url) {
  if (!ship || typeof ship !== "object" || Array.isArray(ship)) return false;
  if (Object.hasOwn(ship, "finish") && (owner !== evolvingOwner ||
      typeof ship.finish !== "string" || !Object.hasOwn(finishes, ship.finish))) return false;
  // Tabs opened before the underbelly picker send just the previous six fields.
  return Object.keys(ship).every(k => k === "finish" || Object.hasOwn(options, k) ||
      (k === "cloudIntensity" && ship.hull === afterglowHull && validCloudIntensity(ship[k]))) &&
    Object.entries(options).every(([k, choices]) => {
      if (k === "hull") choices = hullsFor(owner, url);
      if (k === "underbelly" && !Object.hasOwn(ship, k)) return true;
      return typeof ship[k] === "string" && Object.hasOwn(choices, ship[k]);
    });
}

export async function handleHangar(request, env, services) {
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
      const accounts = await editableAccounts(env, owner, services);
      if (!accounts.length) return reply(200, { accounts: [] });
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      await env.ROSTER.put(await sessionKey(token), JSON.stringify({ owner, expires: Date.now() + TTL * 1000 }),
        { expirationTtl: TTL });
      return reply(200, { token, accounts, fleet: managesFleet(env, owner), ttl: TTL });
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

    // The only user who may specify a target is the configured fleet owner.
    // Recheck the privilege and live slot/link on every write.
    const { slot, url, ship } = body;
    const targeted = Object.hasOwn(body, "target");
    if (targeted && !managesFleet(env, session.owner)) return reply(403);
    const target = targeted ? body.target : session.owner;
    if (Object.keys(body).length !== (targeted ? 4 : 3) || !Number.isInteger(slot) ||
        typeof url !== "string" || !validShip(ship, target, url)) return reply(400);
    if (target === null) {
      const seed = seeds.find(a => a.url === url);
      if (slot !== 0 || !seed) return reply(409);
      const designs = await seedDesigns(env);
      ship.underbelly ??= designOf({ ...seed, ship: designs[recordKey(seed)] ?? seed.ship }).underbelly;
      if (ship.hull === afterglowHull) {
        ship.cloudIntensity ??= designs[recordKey(seed)]?.cloudIntensity;
      }
      if (ship.hull === afterglowHull || fixedFinish(ship.hull)) {
        Object.assign(ship, designOf({ ...seed, ship }));
      }
      designs[recordKey(seed)] = ship;
      await env.ROSTER.put(seedKey, JSON.stringify(designs));
    } else {
      if (typeof target !== "string" || !/^\d{15,20}$/.test(target)) return reply(400);
      const { entry, found } = await services.getState(target);
      const account = entry?.accounts.find(a => a.slot === slot && a.url === url);
      if (!account || found.discordId !== target) return reply(409);
      ship.underbelly ??= currentDesign(account, target).underbelly;
      if (target === evolvingOwner) ship.finish ??= currentDesign(account, target).finish ?? defaultFinish;
      if (isIceHull(ship.hull) || fixedFinish(ship.hull)) Object.assign(ship, designOf({ owner: target, ship }));
      await services.saveShip(env, found, account, ship);
    }
    return reply(200, { ship });
  } catch {
    // Never log authorization codes, tokens or exchange responses.
    return reply(503);
  }
}
