import assert from "node:assert/strict";
import test from "node:test";
import worker, { announcedKey, pickPodium } from "../src/index.js";
import { weekSchedule } from "../../src/calendar.mjs";

const afterClose = new Date("2026-12-11T22:10:00Z"); // Fri 2:10pm PT (close is 22:00Z)
const sched = weekSchedule(afterClose);

function makeStandings(overrides = {}) {
  return {
    generated_at: "2026-12-11T22:05:00.000Z",
    week: { start: sched.weekStart, end: sched.weekEnd },
    challenge: { podiumMaxPerPerson: 2 },
    rows: [
      {
        name: "zandobot",
        account_id: null,
        source: "live",
        days_traded: 5,
        drawdown: { breached: false },
        overall: { pnl: 1529.16, return_pct: 1.0194, trades: 33 }
      },
      {
        name: "Toko",
        account_id: 29296406,
        source: "live",
        days_traded: 4,
        drawdown: { breached: false },
        overall: { pnl: 451.4, return_pct: 0.3009, trades: 12 }
      }
    ],
    ...overrides
  };
}

function harness(t, getStandings) {
  t.mock.timers.enable({ apis: ["Date"], now: afterClose });
  const store = new Map();
  const posts = [];
  const env = {
    SITE_URL: "https://site.test/",
    ANNOUNCE_WEBHOOK_URL: "https://discord.test/webhook",
    ROSTER: {
      get: (key) => JSON.parse(store.get(key) ?? "null"),
      put: (key, value) => store.set(key, value),
      delete: (key) => store.delete(key),
      list: () => ({ keys: [] })
    }
  };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = String(input);
    if (url === "https://site.test/data/leaderboard.json") {
      return Response.json(getStandings());
    }
    if (url.startsWith("https://discord.test/webhook")) {
      posts.push(JSON.parse(init.body));
      return Response.json({ id: "msg1" });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });
  async function fire() {
    const pending = [];
    await worker.scheduled({}, env, { waitUntil: (p) => pending.push(p) });
    await Promise.all(pending);
  }
  return { env, store, posts, fire };
}

test("announceChampion waits for a clean post-close standings snapshot before posting", async (t) => {
  let standings = makeStandings({ generated_at: "2026-12-11T20:26:10.847Z" }); // pre-close
  const { store, posts, fire } = harness(t, () => standings);

  await fire();
  assert.equal(posts.length, 0, "must not post from a pre-close snapshot");
  assert.equal(store.has(announcedKey(sched)), false);

  // Wrong week
  standings = makeStandings({ week: { start: "2026-11-29T23:00:00.000Z", end: "2026-12-06T23:00:00.000Z" } });
  await fire();
  assert.equal(posts.length, 0, "must not post from a prior week's snapshot");

  // Post-close but with a failed scrape row
  standings = makeStandings({
    rows: [
      ...makeStandings().rows,
      { name: "broken", account_id: 999, source: "error", days_traded: 0, overall: { pnl: 0, return_pct: null, trades: 0 } }
    ]
  });
  await fire();
  assert.equal(posts.length, 0, "must not post when a row failed to scrape");

  // Clean post-close snapshot lands -> posts once and sets marker
  standings = makeStandings();
  await fire();
  assert.equal(posts.length, 1);
  assert.match(posts[0].embeds[0].title, /zandobot/);
  assert.match(posts[0].embeds[0].description, /\+\$1,529/);
  assert.equal(store.get(announcedKey(sched)), "1");

  // Subsequent cron fire does not double-post
  await fire();
  assert.equal(posts.length, 1);
});

test("the ship record uses the final eligible winner and survives cron retries",async t=>{
  const standings=makeStandings();
  standings.rows[0].url="https://example.test/share.html?feed=zandobot";
  standings.rows[1].url="https://example.test/stats?share=29296406";
  standings.rows[1].drawdown.breached=true;
  standings.rows[1].overall.return_pct=5;
  const {store,fire}=harness(t,()=>standings);
  await fire();
  await fire();
  const archive=JSON.parse(store.get("fleet:records"));
  assert.equal(archive.week,sched.weekStart);
  const [winner,other]=Object.values(archive.records);
  assert.equal(winner.wins,1);
  assert.equal(winner.weeks,1);
  assert.equal(other.wins,0);
});

test("an unconfirmed return cannot win even when every confirmed account lost", () => {
  const standings = makeStandings();
  standings.rows[0].overall.return_pct = -0.5;
  standings.rows[1].overall.return_pct = null;
  assert.deepEqual(pickPodium(standings), [standings.rows[0]]);
});
