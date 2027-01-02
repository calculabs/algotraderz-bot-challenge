import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign } from "node:crypto";
import { mochiOwner, waveOwner } from "../../src/fleet.mjs";
import { weekSchedule } from "../../src/calendar.mjs";
import { championReport, pickPodium } from "../src/champion.js";
import { championHTML } from "../src/champion-card.js";
import worker, { announcedKey, postChampion } from "../src/index.js";

const now = new Date("2027-01-01T23:45:00Z");
const schedule = weekSchedule(now);
const site = "https://site.test/";
const env = { SITE_URL: site, DISCORD_BOT_TOKEN: "test", ANNOUNCE_CHANNEL_ID: "123", ORBIT_BROWSER: {} };
function ship(name, owner, hull, slot, results) {
  const days = Object.fromEntries(results.map((pnl, i) => [i + 1, { pnl, traded: true, trades: 1 }]));
  const pnl = results.reduce((n, v) => n + v, 0);
  return { name, owner, slot, ship: { hull }, url: "https://private.test/" + hull, account_size: 50000,
    source: "live", days, days_traded: results.length, overall: { pnl, return_pct: pnl / 500, trades: results.length } };
}
function standings() {
  return { generated_at: now.toISOString(), week: { start: schedule.weekStart }, challenge: { podiumMaxPerPerson: 2 },
    rows: [
      ship("Wave", waveOwner, "snailboat", 1, [900, 100, 200, -425]),
      ship("Panda #3", mochiOwner, "boba", 3, [100, 100, 100, 845]),
      ship("Panda", mochiOwner, "mochi", 1, [500, 300, 200, -355]),
      ship("Panda #2", mochiOwner, "patch", 2, [200, 100, 150, 100])
    ] };
}
const report = b => championReport(b, schedule, pickPodium(b), site);

test("weekly story uses actual closes, ranks and ships, including two places for one owner", () => {
  const board = standings();
  const { message, view } = report(board);
  assert.match(message.content, /Panda takes gold and bronze!/);
  assert.match(message.content, /from fourth to first on Thursday and won by \*\*0.74 percentage points/);
  assert.equal(view.week, "DEC 28 – JAN 1, 2027");
  assert.deepEqual(message.allowed_mentions, { parse: [] });
  assert.deepEqual(message.components[0].components.map(c => c.url), [site, site + "#ship/boba"]);
  const html = championHTML(view, "https://bot.test");
  assert.match(html, /Algo Galactic|ALGO <b>GALACTIC/);
  assert.match(html, /4 green days/);
  assert.match(html, /class="bubbles"/);
  assert.match(html, /snailboat\.webp/);
  assert.doesNotMatch(JSON.stringify(message) + html, /#3|Slot 3|private\.test|midnight orbit/i);
  assert.ok(!html.includes(mochiOwner));
  const reversed = report({ ...board, rows: board.rows.toReversed() });
  assert.deepEqual(reversed.message, message);
  board.challenge.podiumMaxPerPerson = 1;
  assert.equal(report(board).view.places.length, 2);
  assert.doesNotMatch(report(board).message.content, /bronze/);
});

test("ties, missing history, negative scores, unillustrated ships and untrusted names", () => {
  const board = standings();
  const [first, second] = board.rows;
  second.overall = first.overall;
  const tie = report(board);
  assert.match(tie.message.content, /level/);
  assert.doesNotMatch(tie.message.content, /won by|jumped/);
  assert.doesNotMatch(championHTML(tie.view, site), /class="bubbles"/);
  board.rows = [ship('<img src=x> @everyone', null, "vanguard", 1, [-50])];
  const only = report(board);
  const html = championHTML(only.view, site);
  assert.match(html, /-0.10%/);
  assert.match(html, /1 trade</);
  assert.match(html, /class="insignia"/);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /<img src=x>|class="runner|green day/);
  assert.deepEqual(only.message.allowed_mentions.parse, []);
  assert.ok(only.message.content.includes("\\@everyone"));
  board.rows.push(ship("Next", waveOwner, "snailboat", 1, [-50.01]));
  delete board.rows[0].days;
  assert.match(report(board).message.content, /less than 0.01/);
  assert.doesNotMatch(report(board).message.content, /jumped/);
});

test("the Discord bot posts a PNG with link buttons and no embed, preserving the attachment description", async t => {
  const board = standings();
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({ id: "sent" });
  });
  const render = async (_, html) => {
    assert.match(html, /boba\.webp/);
    return Uint8Array.of(137, 80, 78, 71);
  };
  assert.ok((await postChampion(env, board, schedule, pickPodium(board), render)).ok);
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.url, "https://discord.com/api/v10/channels/123/messages");
  assert.deepEqual(request.headers, { authorization: "Bot test" });
  assert.equal(request.method, "POST");
  const payload = JSON.parse(request.body.get("payload_json"));
  assert.deepEqual(payload, report(board).message);
  assert.equal(request.body.get("files[0]").name, payload.attachments[0].filename);
  assert.match(payload.attachments[0].description, /Boba.*\+2.29%/);
});

test("render failure or explicit upload rejection falls back, an ambiguous failure never sends a second POST", async t => {
  const board = standings();
  const requests = [];
  let status = 413;
  const target = { ...env, ANNOUNCE_WEBHOOK_URL: "https://discord.test/hooks/1" };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers.authorization, undefined);
    requests.push(options.body);
    if (status === 0) throw Error("timeout");
    return new Response("{}", { status: options.body instanceof FormData ? status : 200 });
  });
  const deliver = (render = async () => new Uint8Array(4)) => postChampion(target, board, schedule, pickPodium(board), render);
  assert.ok((await deliver()).ok);
  assert.equal(requests.length, 2);
  assert.deepEqual(JSON.parse(requests[1]), report(board).fallback);
  requests.length = 0;
  assert.ok((await deliver(async () => { throw Error("renderer offline"); })).ok);
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(requests[0]), report(board).fallback);
  for (status of [0, 429, 502]) {
    requests.length = 0;
    assert.equal((await deliver()).ok, false);
    assert.equal(requests.length, 1);
  }
});

test("manual announcements defer privately, require the organizer and wait for a clean final board", async t => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const store = new Map(), posts = [], tasks = [], edits = [];
  const cfg = { ...env, ORBIT_BROWSER: null, ADMIN_IDS: "host",
    DISCORD_PUBLIC_KEY: publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex"),
    ROSTER: { put: (k,v) => store.set(k,v) } };
  const board = standings();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === site + "data/leaderboard.json") return Response.json(board);
    if (options.method === "POST") posts.push(JSON.parse(options.body));
    if (options.method === "PATCH") edits.push(JSON.parse(options.body));
    return Response.json({});
  });
  async function command(user) {
    const body = JSON.stringify({ type: 2, data: { name: "announce" }, token: "interaction", application_id: "123", user: { id: user } });
    const stamp = String(Math.floor(Date.now()/1000));
    const headers = { "x-signature-timestamp": stamp, "x-signature-ed25519": sign(null,Buffer.from(stamp+body),privateKey).toString("hex") };
    const response = await worker.fetch(new Request(site, { method:"POST", headers, body }), cfg, { waitUntil: p => tasks.push(p) });
    await Promise.all(tasks);
    return response.json();
  }
  assert.equal((await command("guest")).type, 4);
  assert.equal(tasks.length, 0);
  board.generated_at = "2027-01-01T19:00:00Z";
  assert.deepEqual(await command("host"), { type: 5, data: { flags: 64 } });
  assert.equal(posts.length, 0);
  assert.equal(store.size, 0);
  assert.match(edits[0].content, /Waiting/);
  board.generated_at = now.toISOString();
  await command("host");
  assert.equal(posts.length, 1);
  assert.equal(store.get(announcedKey(schedule)), "1");
});
