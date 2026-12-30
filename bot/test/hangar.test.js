import assert from "node:assert/strict";
import test from "node:test";
import { seedDesigns } from "../src/hangar.js";
import worker from "../src/index.js";
import { mobiusHull, aevumHull, waveOwner, waveHull, snailHull, tokoOwner, nightfallHull, designOf, recordKey, frostOwner, frostHull, infinityHull, sovereignHull, sedoniaHull, mochiOwner, mochiHull, patchHull, bobaHull, nightwatchOwner, nightwatchHull, evolvingOwner, afterglowHull, afterglowDefault, horizonDefault, options, finishes, zandoHull, hullsFor } from "../../src/fleet.mjs";

const alice = "111111111111111111", bob = "222222222222222222";
const origin = "https://board.example";
const manager = "444444444444444444";
const login = { code: "test-code", verifier: "a".repeat(43) };
const ship = { ...designOf({}), primary: "obsidian", underbelly: "brushed-copper", canopy: "garnet", engine: "rose", lights: "ice" };
const save = { slot: 2, url: "second", ship };

function fixture(t, owner = alice) {
  const user = { discordId: alice, name: "Alice", updatedAt: "original", accounts: [
    { slot: 1, url: "first", accountId: 1 }, { slot: 2, url: "second", accountId: 2 },
    { slot: 3, url: "inactive", accountId: 3 }
  ] };
  const store = new Map([
    ["user:" + alice, JSON.stringify(user)],
    ["user:" + bob, JSON.stringify({ discordId: bob, name: "Bob", accounts: [{ slot: 2, url: "bob", accountId: 4 }] })]
  ]);
  const env = {
    HANGAR_OWNER_ID: manager, ADMIN_IDS: manager + ", " + alice,
    SITE_URL: origin + "/board/", DISCORD_APP_ID: "1234",
    ROSTER: {
      get: key => key.startsWith("active:") ? [1, 2, 4] : JSON.parse(store.get(key) ?? "null"),
      put(key, value, opts) {
        if (key.startsWith("hangar:")) assert.equal(opts.expirationTtl, 3600);
        store.set(key, value);
      },
      delete: key => store.delete(key),
      list: ({ prefix }) => ({ keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) })
    }
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.redirect, "manual");
    if (url === "https://discord.com/api/v10/oauth2/token") {
      if (opts.body.get("code") !== login.code) return new Response(null, { status: 400 });
      assert.deepEqual(Object.fromEntries(opts.body), {
        grant_type: "authorization_code", client_id: env.DISCORD_APP_ID,
        redirect_uri: env.SITE_URL, code: login.code, code_verifier: login.verifier
      });
      return Response.json({ access_token: "private-token", refresh_token: "private-refresh", scope: "identify" });
    }
    assert.equal(url, "https://discord.com/api/v10/users/@me");
    assert.equal(opts.headers.Authorization, "Bearer private-token");
    return Response.json({ id: owner });
  });
  function post(path, body = {}, token, from = origin, method = "POST") {
    return worker.fetch(new Request("https://worker.example/hangar/" + path, {
      method, headers: { Origin: from, "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body)
    }), env);
  }
  return { post, store, env, user };
}

test("Hangar uses restricted CORS and never trusts a supplied Discord id", async t => {
  const { post, store } = fixture(t);
  const preflight = await post("save", {}, null, origin, "OPTIONS");
  assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
  assert.equal((await post("login", login, null, "https://elsewhere.example")).status, 403);
  assert.equal((await post("login", { ...login, verifier: "" })).status, 401);
  assert.equal((await post("login", { ...login, code: "wrong" })).status, 401);
  assert.equal((await post("save", save, "a".repeat(64))).status, 401);
  const response = await post("login", { ...login, owner: bob });
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result = await response.json();
  assert.deepEqual(result.accounts.map(a => a.name), ["Alice", "Alice #2"]);
  assert.match(result.token, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(result).includes("private-"));
  assert.ok(!JSON.stringify([...store]).includes(result.token));
});

test("only a current owned slot may save, with valid design fields and no stats", async t => {
  const { post, env, user, store } = fixture(t);
  const { token } = await (await post("login", login)).json();
  const before = [...store];
  for (const bad of [{ ...save, owner: bob }, { ...save, ship: { ...ship, trades: 7 } },
    { ...save, ship: { ...ship, underbelly: null } }, { ...save, ship: { ...ship, underbelly: "invalid" } },
    { ...save, ship: { ...ship, primary: "constructor" } }, { ...save, ship: { hull: "oracle" } }]) {
    assert.equal((await post("save", bad, token)).status, 400);
  }
  for (const bad of [{ ...save, url: "bob" }, { ...save, url: "old-link" }, { ...save, slot: 3, url: "inactive" }]) {
    assert.equal((await post("save", bad, token)).status, 409);
  }
  assert.deepEqual([...store], before);
  assert.equal((await post("save", save, token)).status, 200);
  user.accounts[1].ship = ship;
  assert.deepEqual(env.ROSTER.get("user:" + alice), user);
  assert.deepEqual(env.ROSTER.get("roster:all")[0], user);
  assert.equal((await post("logout", {}, token)).status, 200);
  assert.equal((await post("save", save, token)).status, 401);
});

test("an expired session fails even before KV cleanup", async t => {
  const { post } = fixture(t);
  const { token } = await (await post("login", login)).json();
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 3600001);
  assert.equal((await post("save", save, token)).status, 401);
});

test("Discord users without entries receive no write session", async t => {
  const { post, store } = fixture(t, "333333333333333333");
  assert.deepEqual(await (await post("login", login)).json(), { accounts: [] });
  assert.equal(store.size, 2);
});

test("organizer alone cannot list or target other ships, including seeded entries", async t => {
  const { post, store } = fixture(t);
  const { token, accounts, fleet } = await (await post("login", { ...login, fleet: true })).json();
  assert.equal(fleet, false);
  assert.deepEqual(accounts.map(a => a.owner), [alice, alice]);
  const before = [...store];
  for (const target of [bob, null, manager]) {
    assert.equal((await post("save", { ...save, target, url: "bob" }, token)).status, 403);
  }
  assert.deepEqual([...store], before);
});

test("sole fleet owner can edit current ships across players and save the seeded ship independently", async t => {
  const { post, env, user, store } = fixture(t, manager);
  const { token, accounts, fleet } = await (await post("login", login)).json();
  assert.equal(fleet, true);
  assert.deepEqual(accounts.map(a => a.name), ["zandobot", "Alice", "Alice #2", "Bob #2"]);
  const seed = accounts[0];
  assert.equal(seed.owner, null);
  assert.equal((await post("save", { ...save, target: bob }, token)).status, 409);
  assert.equal((await post("save", { ...save, target: alice, slot: 3, url: "inactive" }, token)).status, 409);
  assert.equal((await post("save", { ...save, target: bob, url: "bob" }, token)).status, 200);
  assert.deepEqual(env.ROSTER.get("user:" + bob).accounts[0].ship, ship);
  assert.deepEqual(env.ROSTER.get("user:" + alice), user);
  const fixed = { target: null, slot: 0, url: seed.url, ship };
  assert.equal((await post("save", { ...fixed, url: "fake" }, token)).status, 409);
  assert.equal((await post("save", fixed, token)).status, 200);
  assert.deepEqual(env.ROSTER.get("fleet:seed-designs")[recordKey(seed)], ship);
  assert.equal(store.has("user:null"), false);
  assert.deepEqual((await (await post("login", login)).json()).accounts[0].ship, ship);
  env.HANGAR_OWNER_ID = "";
  assert.equal((await post("save", fixed, token)).status, 403);
});

test("an older Hangar tab preserves the slot's current underbelly color", async t => {
  const { post, env } = fixture(t);
  const { token } = await (await post("login", login)).json();
  assert.equal((await post("save", save, token)).status, 200);
  const { underbelly, ...legacy } = ship;
  legacy.primary = "petrol";
  const saved = await post("save", { ...save, ship: legacy }, token);
  assert.equal(saved.status, 200);
  assert.deepEqual(env.ROSTER.get("user:" + alice).accounts[1].ship, { ...legacy, underbelly });
  const reopened = await (await post("login", login)).json();
  assert.equal(reopened.accounts[1].ship.underbelly, underbelly);
});

test("both signature slots preserve independent colors and hull choices", async t => {
  const { post, store, user, env } = fixture(t, frostOwner);
  const oracle = { ...ship, hull: "oracle" };
  user.accounts[0].ship = user.accounts[1].ship = oracle;
  store.delete("user:" + alice);
  store.set("user:" + frostOwner, JSON.stringify({ ...user, name: "Renamed", discordId: frostOwner }));
  const signIn = async () => (await post("login", login)).json();
  const { token, accounts } = await signIn();
  assert.equal(accounts[0].ship.hull, frostHull);
  assert.equal(accounts[0].ship.engine, "ice");
  assert.equal(accounts[0].ship.canopy, "sapphire");
  assert.equal(accounts[1].ship.hull, frostHull);
  assert.equal(accounts[1].ship.canopy, oracle.canopy);
  assert.equal(accounts[1].ship.engine, oracle.engine);
  assert.deepEqual(env.ROSTER.get("user:" + frostOwner).accounts, user.accounts);
  const first = { slot: 1, url: "first", ship: oracle };
  assert.equal((await post("save", first, token)).status, 200);
  assert.deepEqual((await signIn()).accounts[0].ship, oracle);
  const custom = { ...ship, hull: frostHull, engine: "lagoon", canopy: "silver" };
  const reply = await post("save", { ...save, ship: custom }, token);
  assert.equal(reply.status, 200);
  const after = (await signIn()).accounts;
  assert.deepEqual(after[0].ship, oracle);
  assert.equal(after[1].ship.hull, frostHull);
  assert.equal(after[1].ship.engine, "lagoon");
  assert.equal(after[1].ship.canopy, "silver");
  assert.equal(after[1].ship.primary, "ice");
  assert.equal(env.ROSTER.get("roster:all").find(e => e.discordId === frostOwner).accounts[1].ship.hull, frostHull);
  assert.equal((await post("save", { ...save, ship: oracle }, token)).status, 200);
  assert.deepEqual((await signIn()).accounts.map(a => a.ship), [oracle, oracle]);
  for (const [one, two] of [[infinityHull, sovereignHull], [sovereignHull, infinityHull], [sedoniaHull, sovereignHull]]) {
    assert.equal((await post("save", { ...first, ship: { ...ship, hull: one } }, token)).status, 200);
    assert.equal((await post("save", { ...save, ship: { ...custom, hull: two } }, token)).status, 200);
    const slots = (await signIn()).accounts;
    assert.deepEqual(slots.map(a => a.ship.hull), [one, two]);
    assert.deepEqual(slots.map(a => a.ship.engine), ["rose", "lagoon"]);
    assert.deepEqual(slots.map(a => a.ship.canopy), ["garnet", "silver"]);
    assert.ok(slots.every(a => a.ship.primary === "ice" && a.ship.accent === "pearl"));
  }
});

test("no signature grant by display name, standard command choices or fleet management", async t => {
  const { post, store } = fixture(t, manager);
  const { token } = await (await post("login", login)).json();
  const before = [...store];
  for (const hull of [frostHull, infinityHull, sovereignHull, sedoniaHull]) {
    const custom = { ...ship, hull };
    assert(!Object.hasOwn(options.hull, hull));
    assert.notEqual(designOf({ name: "ChilledAffect", owner: alice, ship: custom }).hull, hull);
    assert.equal((await post("save", { ...save, target: alice, ship: custom }, token)).status, 400);
  }
  assert.deepEqual([...store], before);
});

test("standard player cannot save a signature hull on their own slot", async t => {
  const { post } = fixture(t);
  const { token } = await (await post("login", login)).json();
  assert.equal((await post("save", { ...save, ship: { ...ship, hull: frostHull } }, token)).status, 400);
});

test("Stealthscape replaces Zandobot's legacy paint and Event Horizon, with editable clouds", async t => {
  const { post, env } = fixture(t, manager);
  const signIn = async () => (await (await post("login", login)).json()).accounts[0].ship;
  const { token, accounts: [seed] } = await (await post("login", login)).json();
  const incoming = { ...afterglowDefault, cloudIntensity: 2 };
  assert.deepEqual(seed.ship, incoming);
  assert.equal(afterglowDefault.cloudIntensity, 4);
  const key = recordKey(seed);
  for (const old of [{ hull: "vanguard", primary: "midnight" }, horizonDefault]) {
    env.ROSTER.put("fleet:seed-designs", JSON.stringify({ [key]: old }));
    assert.deepEqual(await signIn(), incoming);
    assert.deepEqual(env.ROSTER.get("fleet:seed-designs")[key], old);
  }
  const change = ship => post("save", { target: null, slot: 0, url: seed.url, ship }, token);
  const custom = { ...afterglowDefault, primary: "lagoon", accent: "ice", lights: "rose", canopy: "silver", engine: "iris" };
  for (const cloudIntensity of [-1, 11, 2.5, "4", null, false]) {
    assert.equal((await change({ ...custom, cloudIntensity })).status, 400);
  }
  for (const field of ["primary", "accent", "lights", "canopy", "engine"]) {
    assert.equal((await change({ ...custom, [field]: "invalid" })).status, 400);
  }
  for (const invalid of [horizonDefault, { ...ship, finish: "oil" }, { ...ship, hull: zandoHull }, { ...ship, cloudIntensity: 3 }]) {
    assert.equal((await change(invalid)).status, 400);
  }
  for (const cloudIntensity of [0, 10, 5, 4]) {
    const next = { ...custom, cloudIntensity };
    assert.equal((await change(next)).status, 200);
    assert.deepEqual(await signIn(), next);
    assert.deepEqual((await seedDesigns(env))[key], next);
    const legacy = { ...next };
    delete legacy.cloudIntensity;
    assert.deepEqual((await (await change(legacy)).json()).ship, next);
  }
  assert.equal((await change(ship)).status, 200);
  assert.deepEqual(await signIn(), ship);
  assert.equal((await change(afterglowDefault)).status, 200);
  assert.deepEqual(await signIn(), afterglowDefault);
});

test("Foldwalker is exclusive to the fixed zandobot feed and can switch back to Stealthscape", async t => {
  const { post, env } = fixture(t, manager);
  const { token, accounts: [seed] } = await (await post("login", login)).json();
  const choice = { ...ship, hull: mobiusHull };
  const expected = designOf({ ...seed, ship: choice });
  assert.equal(expected.hull, mobiusHull);
  assert.equal(hullsFor(null, seed.url)[mobiusHull][0], "Foldwalker");
  for (const row of [{ owner: alice, url: seed.url }, { owner: null, url: "other" }]) {
    assert(!Object.hasOwn(hullsFor(row.owner, row.url), mobiusHull));
    assert.notEqual(designOf({ ...row, name: "zandobot", ship: choice }).hull, mobiusHull);
  }
  assert.equal((await post("save", { ...save, target: alice, ship: choice }, token)).status, 400);
  const change = ship => post("save", { target: null, slot: 0, url: seed.url, ship }, token);
  assert.deepEqual((await (await change(choice)).json()).ship, expected);
  assert.deepEqual((await seedDesigns(env))[recordKey(seed)], expected);
  assert.deepEqual((await (await change(seed.ship)).json()).ship, seed.ship);
});

test("Only the fixed feed can equip Stealthscape and only EverEvolving365 gets the finish picker", async t => {
  const { post } = fixture(t, manager);
  const { token, accounts: [seed] } = await (await post("login", login)).json();
  assert(Object.hasOwn(hullsFor(null, seed.url), afterglowHull));
  assert(!Object.hasOwn(hullsFor(null, seed.url), zandoHull));
  assert(Object.hasOwn(hullsFor(evolvingOwner), zandoHull));
  for (const owner of [frostOwner, alice, manager]) {
    assert(!Object.hasOwn(hullsFor(owner, seed.url), zandoHull));
    const copy = designOf({ ...seed, owner, ship: horizonDefault });
    assert.notEqual(copy.hull, zandoHull);
    assert(!Object.hasOwn(copy, "finish"));
  }
  assert.notEqual(designOf({ ...seed, url: "other" }).hull, afterglowHull);
  for (const design of [seed.ship, { ...ship, hull: aevumHull }, { ...ship, finish: "oil" }, { ...ship, hull: zandoHull }]) {
    assert.equal((await post("save", { ...save, target: alice, ship: design }, token)).status, 400);
  }
});

test("Pandacham gets Mochi, Patch and Boba in slot order, with independent opt-outs", async t => {
  const { post, store, user, env } = fixture(t, mochiOwner);
  store.delete("user:" + alice);
  const accounts = user.accounts.map(a => ({ ...a, accountId: a.slot === 3 ? 4 : a.accountId, ship }));
  store.set("user:" + mochiOwner, JSON.stringify({ ...user, accounts, name: "Renamed", discordId: mochiOwner }));
  const signIn = async () => (await post("login", login)).json();
  const first = await signIn();
  assert.deepEqual(first.accounts.map(a => a.ship.hull), [mochiHull, patchHull, bobaHull]);
  assert.deepEqual(env.ROSTER.get("user:" + mochiOwner).accounts, accounts);
  assert.equal((await post("save", save, first.token)).status, 200);
  assert.deepEqual((await signIn()).accounts.map(a => a.ship.hull), [mochiHull, ship.hull, bobaHull]);
  const saved = await post("save", { ...save, ship: { ...ship, hull: mochiHull } }, first.token);
  assert.equal(saved.status, 200);
  assert.deepEqual((await saved.json()).ship, first.accounts[0].ship);
  assert.deepEqual((await signIn()).accounts.map(a => a.ship.hull), [mochiHull, mochiHull, bobaHull]);
  const restored = await post("save", { ...save, ship: { ...ship, hull: patchHull } }, first.token);
  assert.equal(restored.status, 200);
  assert.deepEqual((await restored.json()).ship, first.accounts[1].ship);
  assert.deepEqual((await signIn()).accounts, first.accounts);
  const third = { slot: 3, url: "inactive" };
  for (const hull of [mochiHull, bobaHull]) {
    assert.equal((await post("save", { ...third, ship: { ...ship, hull } }, first.token)).status, 200);
    assert.deepEqual((await signIn()).accounts.map(a => a.ship.hull), [mochiHull, patchHull, hull]);
  }
  assert(!Object.hasOwn(hullsFor(mochiOwner), frostHull));
});

for (const hull of [mochiHull, patchHull, bobaHull, waveHull, snailHull]) {
  test(`${hull} stays out of the public pool and cannot be equipped by name or on another pilot`, async t => {
    assert(!Object.hasOwn(options.hull, hull));
    const custom = { ...ship, hull };
    for (const owner of [alice, frostOwner, null]) {
      assert(!Object.hasOwn(hullsFor(owner), hull));
      assert.notEqual(designOf({ owner, name: [waveHull, snailHull].includes(hull) ? "ridingthewave" : "Pandacham88888", ship: custom }).hull, hull);
    }
    const { post } = fixture(t, manager);
    const { token } = await (await post("login", login)).json();
    assert.equal((await post("save", { ...save, target: alice, ship: custom }, token)).status, 400);
  });
}

test("Snailboat defaults to ridingthewave slot 1 and preserves explicit ship choices", async t => {
  const { post, store, user } = fixture(t, waveOwner);
  store.delete("user:" + alice);
  store.set("user:" + waveOwner, JSON.stringify({ ...user, name: "Renamed", discordId: waveOwner }));
  const signIn = async () => (await post("login", login)).json();
  const { token, accounts } = await signIn();
  const custom = accounts[0].ship;
  assert.equal(custom.hull, snailHull);
  assert.equal(custom.engine, "lagoon");
  assert.notEqual(accounts[1].ship.hull, snailHull);
  assert.equal(hullsFor(waveOwner)[snailHull][0], "Snailboat");
  assert(!Object.hasOwn(options.hull, snailHull));
  assert(!Object.hasOwn(hullsFor(alice), snailHull));
  assert.notEqual(designOf({ owner: alice, name: "ridingthewave", ship: custom }).hull, snailHull);
  assert.notEqual(accounts[1].ship.hull, waveHull);
  assert.equal(hullsFor(waveOwner)[waveHull][0], "BREAK.WAV");
  assert(!Object.hasOwn(options.hull, waveHull));
  assert(!Object.hasOwn(hullsFor(alice), waveHull));
  const first = { slot: 1, url: "first" };
  const board = designOf({ owner: waveOwner, ship: { hull: waveHull } });
  assert.notEqual(designOf({ owner: alice, name: "ridingthewave", ship: board }).hull, waveHull);
  assert.equal((await post("save", { ...first, ship: board }, token)).status, 200);
  assert.deepEqual((await signIn()).accounts[0].ship, board);
  assert.equal((await post("save", { ...first, ship }, token)).status, 200);
  assert.deepEqual((await signIn()).accounts[0].ship, ship);
  assert.equal((await post("save", { ...first, ship: { ...custom, engine: "rose" } }, token)).status, 200);
  assert.deepEqual((await signIn()).accounts[0].ship, custom);
});

test("Nightfall defaults only on Toko's unpainted primary slot and honors saved hulls", async t => {
  const { post, store, user } = fixture(t, tokoOwner);
  store.delete("user:" + alice);
  store.set("user:" + tokoOwner, JSON.stringify({ ...user, name: "Renamed", discordId: tokoOwner }));
  const signIn = async () => (await post("login", login)).json();
  const { token, accounts } = await signIn();
  const custom = accounts[0].ship;
  assert.equal(custom.hull, nightfallHull);
  assert.equal(custom.engine, "iris");
  assert.notEqual(accounts[1].ship.hull, nightfallHull);
  assert(Object.hasOwn(hullsFor(tokoOwner), nightfallHull));
  assert(!Object.hasOwn(options.hull, nightfallHull));
  assert(!Object.hasOwn(hullsFor(alice), nightfallHull));
  assert.notEqual(designOf({ owner: alice, name: "Toko", ship: custom }).hull, nightfallHull);
  assert.equal((await post("save", { slot: 1, url: "first", ship }, token)).status, 200);
  const saved = await post("save", { ...save, ship: { ...custom, engine: "rose" } }, token);
  assert.equal(saved.status, 200);
  assert.deepEqual((await signIn()).accounts.map(a => a.ship), [ship, custom]);
});

test("Nightwatch defaults by Discord ID, preserves slot choices and rejects other pilots", async t => {
  const { post, store, user, env } = fixture(t, nightwatchOwner);
  store.delete("user:" + alice);
  store.set("user:" + nightwatchOwner, JSON.stringify({ ...user, name: "Renamed", discordId: nightwatchOwner }));
  const signIn = async () => (await post("login", login)).json();
  const { token, accounts } = await signIn();
  const custom = accounts[1].ship;
  assert.equal(custom.hull, nightwatchHull);
  assert.equal(custom.primary, "obsidian");
  assert.deepEqual(env.ROSTER.get("user:" + nightwatchOwner).accounts, user.accounts);
  assert(Object.hasOwn(hullsFor(nightwatchOwner), nightwatchHull));
  assert(!Object.hasOwn(options.hull, nightwatchHull));
  for (const owner of [alice, mochiOwner, frostOwner, evolvingOwner, null]) {
    assert(!Object.hasOwn(hullsFor(owner), nightwatchHull));
    assert.notEqual(designOf({ owner, name: "PhantomStiX", ship: custom }).hull, nightwatchHull);
  }
  assert.equal((await post("save", save, token)).status, 200);
  assert.deepEqual((await signIn()).accounts.map(a => a.ship.hull), [nightwatchHull, ship.hull]);
  const saved = await post("save", { ...save, ship: { ...custom, primary: "pearl" } }, token);
  assert.equal(saved.status, 200);
  assert.deepEqual((await saved.json()).ship, custom);
  assert.deepEqual((await signIn()).accounts, accounts);
});

test("Nightwatch cannot be assigned to another account by the fleet editor", async t => {
  const { post } = fixture(t, manager);
  const { token } = await (await post("login", login)).json();
  const custom = { ...ship, hull: nightwatchHull };
  assert.equal((await post("save", { ...save, target: alice, ship: custom }, token)).status, 400);
});

test("EverEvolving365's legacy primary becomes Aevum, with Event Horizon still selectable", async t => {
  const { post, store, user, env } = fixture(t, evolvingOwner);
  store.delete("user:" + alice);
  const accounts = user.accounts.map(a => a.slot === 1
    ? { ...a, signatureChosen: true, ship: afterglowDefault } : a);
  store.set("user:" + evolvingOwner, JSON.stringify({ ...user, accounts, discordId: evolvingOwner }));
  const signIn = async () => (await post("login", login)).json();
  const { token, accounts: first } = await signIn();
  const custom = first[0].ship;
  assert.equal(custom.hull, aevumHull);
  assert.deepEqual(designOf({ ...accounts[0], owner: evolvingOwner }), custom);
  assert.deepEqual(first[1].ship, horizonDefault);
  assert.deepEqual(env.ROSTER.get("user:" + evolvingOwner).accounts, accounts);
  assert(Object.hasOwn(hullsFor(evolvingOwner), aevumHull));
  assert(!Object.hasOwn(options.hull, aevumHull));
  assert(!Object.hasOwn(hullsFor(alice), aevumHull));
  assert.notEqual(designOf({ owner: alice, name: "EverEvolving365", ship: custom }).hull, aevumHull);
  const change = ship => post("save", { slot: 1, url: "first", ship }, token);
  assert.equal((await change(horizonDefault)).status, 200);
  assert.deepEqual((await signIn()).accounts[0].ship, horizonDefault);
  assert.equal((await change({ ...custom, primary: "rose" })).status, 200);
  assert.deepEqual((await signIn()).accounts, first);
});

test("EverEvolving365 defaults to Aevum in slot 1 and keeps independent Event Horizon finishes", async t => {
  const { post, store, user, env } = fixture(t, evolvingOwner);
  store.delete("user:" + alice);
  const accounts = user.accounts.map(a => a.slot === 2
    ? { ...a, signatureChosen: true, ship: { ...afterglowDefault, cloudIntensity: 2 } } : { ...a, ship });
  store.set("user:" + evolvingOwner, JSON.stringify({ ...user, accounts, name: "Renamed", discordId: evolvingOwner }));
  const signIn = async () => (await (await post("login", login)).json()).accounts;
  const { token, accounts: first } = await (await post("login", login)).json();
  assert.equal(first[0].ship.hull, aevumHull);
  assert.deepEqual(first[1].ship, horizonDefault);
  assert.equal(horizonDefault.finish, "event-horizon");
  assert.deepEqual(env.ROSTER.get("user:" + evolvingOwner).accounts, accounts);
  assert.deepEqual(designOf({ owner: evolvingOwner, ship: afterglowDefault }), horizonDefault);
  const change = ship => post("save", { ...save, ship }, token);
  assert.equal((await change(afterglowDefault)).status, 400);
  assert(Object.hasOwn(finishes, "mercury"));
  for (const finish of Object.keys(finishes)) {
    const next = { ...horizonDefault, finish };
    assert.equal((await change(next)).status, 200);
    assert.deepEqual((await signIn()).map(a => a.ship), [first[0].ship, next]);
  }
  const standard = { ...ship, finish: "oil" };
  assert.equal((await change(standard)).status, 200);
  assert.deepEqual((await signIn())[1].ship, standard);
  assert.deepEqual(env.ROSTER.get("roster:all").find(e => e.discordId === evolvingOwner).accounts[1].ship, standard);
  for (const finish of ["constructor", "unknown", null, ["carbon"]]) {
    assert.equal((await change({ ...horizonDefault, finish })).status, 400);
  }
  assert.deepEqual((await signIn())[1].ship, standard);
  assert.equal((await change(horizonDefault)).status, 200);
  assert.deepEqual(await signIn(), first);
});

test("Stealthscape is unavailable on other accounts even with a matching display name", async t => {
  assert(!Object.hasOwn(options.hull, afterglowHull));
  for (const owner of [alice, frostOwner, mochiOwner, evolvingOwner, null]) {
    assert(!Object.hasOwn(hullsFor(owner), afterglowHull));
    assert.notEqual(designOf({ owner, name: "zandobot", ship: afterglowDefault }).hull, afterglowHull);
  }
  const { post } = fixture(t, manager);
  const { token } = await (await post("login", login)).json();
  assert.equal((await post("save", { ...save, target: alice, ship: afterglowDefault }, token)).status, 400);
});
