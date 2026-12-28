import test from "node:test";
import assert from "node:assert/strict";
import { mochiOwner, tokoOwner } from "../../src/fleet.mjs";
import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync } from "node:fs";
import { orbitCommand, prepareReport, suggestions } from "../src/orbit.js";
import { orbitBoard } from "../src/orbit-live.js";
import { weekSchedule } from "../../src/calendar.mjs";
import worker from "../src/index.js";

const site = "https://example.com/board/";
const origin = "https://bot.test";
const stamp = "2026-12-23T07:00:00Z";
const schedule = weekSchedule(new Date(stamp));
function ship(name, hull, size, pnl, today) {
  const stats = n => ({ trades: n === null ? 0 : 2, traded: n !== null, pnl: n ?? 0, return_pct: n * 100 / size });
  return { name, owner: name === "Toko" ? tokoOwner : mochiOwner, url: "https://example.org/private/" + encodeURIComponent(name), source: "live",
    ship: { hull }, account_size: size, overall: stats(pnl), days_traded: pnl === null ? 0 : 1,
    days: { 3: stats(today) }, drawdown: { cushion: 1010.4, mll: 4500 } };
}
const a = ship("Toko", "nightfall", 50000, 154.16, -30);
const b = ship("Panda", "mochi", 150000, 391.86, 61);
const c = ship("Panda #2", "patch", 50000, null, null);
const d = ship("Panda #3", "boba", 50000, -2, null);
const board = { generated_at: stamp, schedule, rows: [a, b, c, d] };
const render = (data = {}, base = board) => prepareReport({ data }, base, site, origin).message;
const command = (pilot, duel) => ({ name: "orbit", options: Object.entries({ pilot, duel })
  .filter(([, value]) => value).map(([name, value]) => ({ name, value })) });
const controls = msg => msg.components.slice(1).flatMap(c => c.components);
const click = (msg, label) => render({ custom_id: controls(msg).find(c => c.label === label).custom_id });
const contents = msg => msg.components[0].components?.map(c => c.content).join("\n") ?? msg.components[0].content;

test("fleet matches the selected metric and scope, including losses, ties and inactive entries", () => {
  const fleet = render();
  assert.match(contents(fleet), /♛  Toko/);
  assert.match(contents(fleet), /0.05 pp/);
  assert.match(contents(click(fleet, "Sort by P&L")), /♛  Panda /);
  assert.match(contents(click(fleet, "Today")), /♛  Panda /);
  assert.match(contents(click(fleet, "All 4")), /In hangar.*Panda #2/);
  assert.match(contents(render({}, { ...board, rows: [c] })), /Awaiting launch/);
  assert.doesNotMatch(contents(render({}, { ...board, rows: [c,d] })), /♛  Panda #2/);
  assert.match(contents(render({}, { ...board, rows: [a, { ...b, overall: a.overall }] })), /Tied/);
});

test("pilot is slot-specific and survives reordering, with a real fuel reserve and session data", () => {
  assert.deepEqual(orbitCommand.options.map(o => o.name), ["pilot", "duel"]);
  const choices = suggestions(board.rows, [{ name: "pilot", value: "Panda #3", focused: true }]);
  assert.equal(choices.length, 1);
  const card = render({ custom_id: controls(render())[0].custom_id, values: [choices[0].value] },
    { ...board, rows: [...board.rows].reverse() });
  assert.match(contents(card), /Panda #3  ·  Boba/);
  assert.match(contents(card), /Low fuel  ·  22.5%/);
  assert.match(contents(card), /1,010.40 to limit/);
  assert.match(contents(render(command("Toko"))), /Wed +-.30.00/);
  assert.match(contents(render(command(choices[0].value), { ...board, rows: [a] })), /current ships/);
  assert.match(contents(click(card, "Compare ships")), /Panda #3  vs  Toko/);
  assert.match(contents(click(card, "Fleet report")), /Fleet report/);
});

test("duel picks two different ships and flips the winner when comparing dollars", () => {
  const duel = render(command("Toko", "Mochi"));
  assert.match(contents(duel), /Toko\*\* leads/);
  assert.match(contents(click(duel, "Compare P&L")), /Panda\*\* leads by \*\*\$237.70/);
  const [left, right] = controls(duel);
  assert.ok(!left.options.some(o => o.label.startsWith("Panda ·")));
  const next = render({ custom_id: right.custom_id, values: [right.options.find(o => o.label.includes("Patch")).value] });
  assert.match(contents(next), /Both ships need a rank/);
  assert.match(contents(render(command("Toko", "Toko"))), /distinct/);
  assert.match(contents(render(command("Toko", "Mochi"), { ...board, rows: [a, { ...b, drawdown: { mll: 2000, breached: true } }] })), /Breached/);
});

test("payloads fit Discord's limits and keep account links, IDs and pings out", () => {
  const big = { ...board, rows: [...board.rows, ...Array.from({length: 30}, (_, i) =>
    ship("@everyone_" + i, "spectre", 50000, i, i))] };
  assert.equal(suggestions(big.rows).length, 25);
  for (const data of [{}, command("Boba"), command("Toko", "Mochi")]) {
    const msg = render(data, big);
    assert.deepEqual(msg.allowed_mentions, { parse: [] });
    assert.equal(msg.flags, 32768);
    assert.doesNotMatch(JSON.stringify(msg), /example.org|account_id/);
    assert.ok(contents(msg).length <= 4000);
    const ids = controls(msg).map(c => c.custom_id).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(id.length <= 100);
    for (const c of controls(msg)) if (c.options) assert.ok(c.options.length <= 25);
    for (const c of msg.components[0].components) for (const item of c.items ?? []) {
      assert.ok(existsSync(new URL("../assets" + new URL(item.media.url).pathname, import.meta.url)));
    }
  }
});

test("published fallback is flagged and cannot cross a week or trading day", async () => {
  const io = { roster: async () => { throw Error(); }, designs: async () => ({}), schedule,
    snapshot: async () => ({ ...board, week: { start: schedule.weekStart } }) };
  assert.equal((await orbitBoard(io)).snapshot, true);
  assert.equal(await orbitBoard({ ...io, schedule: { ...schedule, weekStart: "different" } }), null);
  assert.equal(await orbitBoard({ ...io, schedule: { ...schedule, currentDay: 5 } }), null);
});

test("a spectator can open a public report and another member can update it in place", async t => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const env = { DISCORD_PUBLIC_KEY: publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex"),
    ROSTER: { get: async k => k === "roster:all" ? [] : k.startsWith("feed:") ?
      { daily: [], todaystats: [], intradayLows: {}, accountName: "150K" } : null } };
  const edits = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    edits.push({url, method: opts.method, body: JSON.parse(opts.body)});
    return Response.json({});
  });
  const tasks = [];
  async function send(type, data, signed = true) {
    const body = JSON.stringify({ type, data, application_id: "123", token: type === 3 ? "click" : "open",
      member: { user: { id: type === 3 ? "another-member" : "visitor" } } });
    const timestamp = String(Math.floor(Date.now()/1000));
    const headers = signed ? { "x-signature-ed25519": sign(null, Buffer.from(timestamp+body), privateKey).toString("hex"),
      "x-signature-timestamp": timestamp } : {};
    const res = await worker.fetch(new Request(origin, { method: "POST", headers, body }), env,
      { waitUntil: task => tasks.push(task) });
    return res.ok ? res.json() : res.status;
  }
  assert.equal(await send(2, command(), false), 401);
  const ac = await send(4, { name: "orbit", options: [{ name: "pilot", focused: true, value: "stealth" }] });
  assert.equal(ac.type, 8);
  assert.equal(ac.data.choices.length, 1);
  assert.equal(edits.length, 0);
  assert.deepEqual(await send(2, command()), { type: 5 });
  await Promise.all(tasks);
  assert.match(contents(edits[0].body), /Awaiting launch/);
  assert.deepEqual(await send(3, {custom_id: controls(edits[0].body)[0].custom_id, values:[ac.data.choices[0].value]}), {type: 6});
  await Promise.all(tasks);
  assert.match(contents(edits[1].body), /Stealthscape/);
  assert.equal(edits.length, 2);
  for (const [i, edit] of edits.entries()) {
    assert.equal(edit.method, "PATCH");
    assert.equal(edit.url, "https://discord.com/api/v10/webhooks/123/" + (i ? "click" : "open") + "/messages/@original");
    assert.equal(edit.body.flags & 64, 0);
    assert.deepEqual(edit.body.allowed_mentions, { parse: [] });
  }
  const other = await send(2, { name: "leaderboard" });
  assert.equal(other.data.flags, 64);
});

test("card artwork uses the ranked ship and escapes untrusted names without sending links", async () => {
  const { cardHTML } = await import("../src/orbit-card.js");
  const hostile = { ...a, name: '<img src="fake"> **' };
  const { view } = prepareReport({ data: command() }, { ...board, rows: [hostile, b] }, site, origin);
  const html = cardHTML(view, origin);
  assert.match(html, /Weekly leader · return/);
  assert.match(html, /nightfall\.webp/);
  assert.match(html, /&lt;img src="fake"&gt;/);
  assert.doesNotMatch(html, /<img src="fake"|example\.org|account_id/);
  assert.match(html, /\+0\.31%/);
  assert.match(html, /0\.05 pp/);
  const pilot = prepareReport({ data: command("Mochi") }, board, site, origin);
  assert.match(cardHTML(pilot.view, origin), /Low fuel · 22.5%/);
  const duel = prepareReport({ data: command("Toko", "Mochi") }, board, site, origin);
  assert.match(cardHTML(duel.view, origin), /Toko<\/b> leads by 0.05 percentage points/);
});

test("image edits replace the previous attachment and keep the shared controls", async t => {
  const { handleOrbit } = await import("../src/orbit-live.js");
  const edits = [], tasks = [], images = [];
  const io = { site, origin, browser: {}, schedule, roster: async () => { throw Error(); },
    designs: () => ({}), snapshot: async () => ({ ...board, week: { start: schedule.weekStart } }),
    render: async (_, html) => { images.push(html); return new Uint8Array([137,80,78,71]); } };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    edits.push({url, ...opts});
    return Response.json({});
  });
  async function send(type, data) {
    const response = await handleOrbit({type, data, application_id:"123",token:"test"},
      {waitUntil: p => tasks.push(p)},io);
    await Promise.all(tasks);
    return response.json();
  }
  assert.deepEqual(await send(2, command()), {type:5});
  const parseEdit = edit => JSON.parse(edit.body.get("payload_json"));
  const initial = parseEdit(edits[0]);
  assert.equal(initial.flags & 64, 0);
  assert.deepEqual(initial.allowed_mentions, { parse: [] });
  assert.equal(initial.components[0].items[0].media.url, "attachment://orbit.png");
  assert.equal(edits[0].body.get("files[0]").name, "orbit.png");
  assert.equal(initial.attachments.length, 1);
  assert.equal(initial.attachments[0].id, 0);
  assert.equal(initial.components[2].components[0].type, 3);
  const custom_id = initial.components[1].components.find(btn => btn.label === "Sort by P&L").custom_id;
  assert.deepEqual(await send(3, {custom_id}), {type:6});
  assert.match(images[0], /Weekly leader · return/);
  assert.match(images[1], /Weekly leader · P&L/);
  assert.match(parseEdit(edits[1]).attachments[0].description, /Mochi/);
  assert.ok(edits.every(e => e.method === "PATCH" && e.url.endsWith("/messages/@original")));
});
