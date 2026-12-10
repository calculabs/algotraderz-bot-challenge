import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import worker from "../src/index.js";
import { weekSchedule } from "../../src/calendar.mjs";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const live = new Date("2026-12-10T16:00:00Z");
const pre = new Date("2026-12-06T22:00:00Z");
const closed = new Date("2026-12-11T23:00:00Z");
const schedule = weekSchedule(live);

function fixture(t, now = live) {
  t.mock.timers.enable({ apis: ["Date"], now });
  const store = new Map();
  const env = {
    DISCORD_PUBLIC_KEY: Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url").toString("hex"),
    ROSTER: {
      get: (key) => JSON.parse(store.get(key) ?? "null"),
      put: (key, value) => store.set(key, value),
      delete: (key) => store.delete(key),
      list: ({ prefix }) => ({ keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) })
    }
  };
  const trades = new Map();
  const privateAccounts = new Set();
  const tradeRequests = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const body = init.body && JSON.parse(init.body);
    switch (url.pathname) {
      case "/Statistics/checkSharing":
        return Response.json(!privateAccounts.has(Number(url.searchParams.get("tradingAccountId"))));
      case "/Statistics/trades": {
        tradeRequests.push(body);
        const rows = trades.get(body.tradingAccountId);
        if (rows instanceof Error) throw rows;
        return Response.json(rows === undefined ? [] : rows);
      }
      case "/Statistics/daily":
        return Response.json(body.tradingAccountId === 1001 ? [{ tradeDay: schedule.days[0].date, totalTrades: 1 }] : []);
      case "/Statistics/todaystats":
        return Response.json([]);
      default:
        throw Error(`Unexpected endpoint ${url.pathname}`);
    }
  });
  async function command(name, link, replace) {
    const options = Object.entries({ link, replace }).filter(([, id]) => id != null)
      .map(([name, id]) => ({ name, value: `https://topstepx.com/share/stats?share=${id}` }));
    const body = JSON.stringify({ type: 2, user: { id: "trader", username: "Trader" }, data: { name, options } });
    const stamp = String(Date.now() / 1000);
    const signature = sign(null, Buffer.from(stamp + body), privateKey).toString("hex");
    const req = new Request("https://bot.test/", {
      method: "POST", body, headers: { "x-signature-ed25519": signature, "x-signature-timestamp": stamp }
    });
    const response = await worker.fetch(req, env);
    assert.equal(response.status, 200);
    return (await response.json()).data.content;
  }
  const ids = () => env.ROSTER.get("user:trader")?.accounts.map(a => a.accountId) ?? [];
  return { command, env, ids, trades, privateAccounts, tradeRequests };
}

test("live /join checks the incoming account and preserves the traded account, even with first joins locked", async t => {
  const { command, env, ids, tradeRequests } = fixture(t);
  env.LOCK_JOIN = "true";
  assert.match(await command("join", 1001), /Joining is closed/);
  env.LOCK_JOIN = "false";
  await command("join", 1001);
  const swapReply = await command("link", 2002);
  assert.match(swapReply, /listed account \*\*1001\*\* has traded/);
  assert.match(swapReply, /add \*\*2002\*\* with `\/join`/);
  env.LOCK_JOIN = "true";
  assert.match(await command("join", 2002), /Trader #2/);
  assert.match(await command("join", 2002), /already on the board/);
  assert.match(await command("join", 3003), /Trader #3/);
  assert.match(await command("join", 4004), /already have 3/);
  assert.deepEqual(ids(), [1001, 2002, 3003]);
  assert.deepEqual(tradeRequests, [2002, 3003].map(tradingAccountId => ({
    tradingAccountId, startTradeDay: schedule.weekStart, endTradeDay: schedule.weekEnd
  })));
});

test("live addition requires a public share and a successful empty trade list", async t => {
  const { command, ids, trades, privateAccounts } = fixture(t);
  await command("join", 1001);
  for (const rows of [[{ profitAndLoss: 0 }], new Error("offline"), null, { error: "unavailable" }]) {
    trades.set(2002, rows);
    assert.match(await command("join", 2002), Array.isArray(rows) ? /2002\*\* has already traded/ : /couldn't check TopstepX/);
    assert.deepEqual(ids(), [1001]);
  }
  trades.set(2002, []);
  privateAccounts.add(2002);
  assert.match(await command("join", 2002), /public sharing/);
  assert.deepEqual(ids(), [1001]);
});

test("rejoining restores the roster and swapping cannot bypass the new midweek slot rule", async t => {
  const { command, ids, trades } = fixture(t);
  await command("join", 1001);
  await command("join", 2002);
  await command("leave");
  assert.match(await command("join", 3003), /Leaving doesn't reset/);
  assert.deepEqual(ids(), []);
  await command("join", 1001);
  assert.deepEqual(ids(), [1001, 2002]);
  trades.set(3003, [{ profitAndLoss: 10 }]);
  assert.match(await command("link", 3003, 2002), /3003\*\* has already traded/);
  assert.match(await command("link", 4004, 2002), /Swapped/);
  assert.match(await command("link", 3003, 4004), /3003\*\* has already traded/);
  assert.deepEqual(ids(), [1001, 4004]);
});

test("pre-open additions and the weekend freeze skip the live trade check", async t => {
  const { command, ids, tradeRequests } = fixture(t, pre);
  await command("join", 1001);
  await command("join", 2002);
  t.mock.timers.setTime(closed.getTime());
  assert.match(await command("join", 3003), /frozen/);
  assert.deepEqual(ids(), [1001, 2002]);
  assert.deepEqual(tradeRequests, []);
});

test("a midweek slot carries over as an ordinary slot the next week", async t => {
  const { command, ids, trades, tradeRequests } = fixture(t);
  await command("join", 1001);
  await command("join", 2002);
  t.mock.timers.setTime(live.getTime() + 7 * 86_400_000);
  trades.set(3003, [{ profitAndLoss: 5 }]);
  assert.match(await command("link", 3003, 2002), /Swapped/);
  assert.deepEqual(ids(), [1001, 3003]);
  assert.deepEqual(tradeRequests.map(r => r.tradingAccountId), [2002]);
});
