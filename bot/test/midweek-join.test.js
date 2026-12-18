import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import worker, { newWeekEmbed } from "../src/index.js";
import { weekSchedule } from "../../src/calendar.mjs";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const live = new Date("2026-12-10T16:00:00Z");
const pre = new Date("2026-12-06T22:00:00Z");
const closed = new Date("2026-12-11T23:00:00Z");
const mondayClose = Date.parse("2026-12-07T22:00:00Z");
const beforeClose = new Date(mondayClose - 1);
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
  async function command(name, link, replace, customization) {
    const options = Object.entries({ link, replace }).filter(([, id]) => id != null)
      .map(([name, id]) => ({ name, value: `https://topstepx.com/share/stats?share=${id}` }));
    for (const [name,value] of Object.entries(customization ?? {})) options.push({name,value});
    const body = JSON.stringify({ type: 2, user: { id: "trader", username: "Trader" }, data: { name, options } });
    const stamp = String(Date.now() / 1000);
    const signature = sign(null, Buffer.from(stamp + body), privateKey).toString("hex");
    const req = new Request("https://bot.test/", {
      method: "POST", body, headers: { "x-signature-ed25519": signature, "x-signature-timestamp": stamp }
    });
    const response = await worker.fetch(req, env);
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.flags, 64);
    return data.content;
  }
  const ids = () => env.ROSTER.get("user:trader")?.accounts.map(a => a.accountId) ?? [];
  return { command, env, ids, trades, privateAccounts, tradeRequests };
}

test("live /join checks the incoming account and preserves the traded account, even with first joins locked", async t => {
  const { command, env, ids, tradeRequests } = fixture(t, beforeClose);
  env.LOCK_JOIN = "true";
  assert.match(await command("join", 1001), /Joining is closed/);
  env.LOCK_JOIN = "false";
  await command("join", 1001);
  t.mock.timers.setTime(live.getTime());
  const swapReply = await command("link", 2002);
  assert.match(swapReply, /listed account \*\*1001\*\* has traded/);
  assert.match(swapReply, /add another account with `\/join`/);
  env.LOCK_JOIN = "true";
  assert.match(await command("join", 2002), /Trader #2/);
  assert.match(await command("join", 2002), /already on the board/);
  assert.match(await command("join", 3003), /Trader #3/);
  assert.match(await command("join", 4004), /already have 3/);
  assert.deepEqual(ids(), [1001, 2002, 3003]);
  assert.deepEqual(tradeRequests, [1001, 2002, 3003].map(tradingAccountId => ({
    tradingAccountId, startTradeDay: schedule.weekStart, endTradeDay: schedule.weekEnd
  })));
});

test("live addition requires a public share and a successful empty trade list", async t => {
  const { command, ids, trades, privateAccounts } = fixture(t, beforeClose);
  await command("join", 1001);
  t.mock.timers.setTime(live.getTime());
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

test("rejoining restores the roster and swapping cannot bypass Monday close", async t => {
  const { command, ids, trades } = fixture(t, beforeClose);
  await command("join", 1001);
  await command("join", 2002);
  t.mock.timers.setTime(live.getTime());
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

test("all three accounts can enter with trades until the last millisecond of Monday’s session", async t => {
  const { command, ids, trades, tradeRequests } = fixture(t, beforeClose);
  for (const id of [1001, 2002, 3003]) {
    trades.set(id, [{ profitAndLoss: -30 }]);
    assert.match(await command("join", id), /on the board/);
  }
  assert.deepEqual(ids(), [1001, 2002, 3003]);
  assert.deepEqual(tradeRequests, []);
  assert.match(await command("join", 4004), /already have 3/);
  assert.match(await command("link", 4004, 2002), /has traded/);
  assert.match(await command("leave", 3003), /already traded/);
  assert.deepEqual(ids(), [1001, 2002, 3003]);
});

test("Monday break immediately restricts first joins, additional accounts and replacements", async t => {
  const { command, ids, trades, privateAccounts } = fixture(t, new Date(mondayClose));
  assert.equal(weekSchedule().phase, "break");
  trades.set(2002, [{ profitAndLoss: 0 }]);
  assert.match(await command("join", 1001), /already traded/); // daily activity alone
  assert.match(await command("join", 2002), /already traded/); // trade rows alone
  assert.match(await command("link", 2002), /already traded/);
  trades.set(3003, null);
  assert.match(await command("join", 3003), /couldn't check/);
  trades.set(3003, []);
  privateAccounts.add(3003);
  assert.match(await command("join", 3003), /public sharing/);
  assert.deepEqual(ids(), []);
  privateAccounts.clear();
  assert.match(await command("join", 3003), /on the board/);
  assert.match(await command("join", 2002), /already traded/);
  assert.match(await command("link", 2002), /already traded/);
  assert.match(await command("join", 4004), /Trader #2/);
  assert.match(await command("join", 2002), /already traded/);
  assert.deepEqual(ids(), [3003, 4004]);
});

test("a Sunday entrant can swap in a traded account before Monday close, then it locks", async t => {
  const { command, ids, trades } = fixture(t, new Date(schedule.weekStart));
  await command("join", 2002);
  trades.set(3003, [{ profitAndLoss: 5 }]);
  assert.match(await command("link", 3003), /Swapped/);
  assert.match(await command("link", 4004), /has traded/);
  assert.match(await command("leave", 3003), /already traded/);
  assert.deepEqual(ids(), [3003]);
  await command("leave");
  assert.deepEqual(ids(), []);
});

test("carried-over accounts are subject to the same replacement deadline", async t => {
  const { command, ids, trades } = fixture(t, pre);
  await command("join", 2002);
  t.mock.timers.setTime(live.getTime() + 7 * 86_400_000);
  trades.set(3003, [{ profitAndLoss: 5 }]);
  assert.match(await command("link", 3003), /already traded/);
  assert.deepEqual(ids(), [2002]);
  assert.match(await command("link", 4004), /Swapped/);
});

test("the Monday deadline tracks Pacific daylight time and the next Sunday resets eligibility", () => {
  for (const cutoff of ["2026-03-09T21:00:00.000Z", "2026-11-02T22:00:00.000Z"]) {
    const ms = Date.parse(cutoff);
    assert.equal(weekSchedule(new Date(ms - 1)).mondayClose, cutoff);
    assert.equal(weekSchedule(new Date(ms - 1)).requiresZeroTrades, false);
    assert.equal(weekSchedule(new Date(ms)).requiresZeroTrades, true);
    assert.equal(weekSchedule(new Date(ms + 6 * 86400000)).requiresZeroTrades, false);
  }
});

test("bare /join and the weekly notice explain the share link and the current deadline", async t => {
  const { command, ids, env, tradeRequests } = fixture(t, pre);
  const help = await command("join");
  const notice = newWeekEmbed(env, weekSchedule()).description;
  for (const text of [help, notice]) {
    assert.match(text, /TopstepX/);
    assert.match(text, /Share/);
    assert.match(text, /`link` field/);
    assert.match(text, /Monday/);
    assert.ok(text.includes(`<t:${mondayClose / 1000}:F>`));
    assert.match(text, /P&L since Sunday/);
  }
  assert.match(notice, /carried over/);
  t.mock.timers.setTime(mondayClose);
  assert.match(await command("join"), /zero trades this week/);
  assert.match(newWeekEmbed(env, weekSchedule(), { late: true }).description, /session has closed/);
  t.mock.timers.setTime(closed.getTime());
  assert.match(await command("join"), /frozen/);
  assert.deepEqual(ids(), []);
  assert.deepEqual(tradeRequests, []);
});

test("signed /ship edits only the caller's selected slot without changing entry data", async t => {
  const {command, env, tradeRequests}=fixture(t,beforeClose);
  const ship=options=>command('ship',null,null,options);
  assert.match(await ship({hull:'oracle'}),/join/);
  await command('join',1001);
  await command('join',2002);
  const before=env.ROSTER.get('user:trader');
  const designs={slot:2,hull:'oracle',primary:'midnight',underbelly:'brushed-titanium',accent:'rose',canopy:'amber',lights:'ice',engine:'iris'};
  assert.match(await ship({hull:'phantom'}),/Choose your account/);
  assert.match(await ship({slot:3,hull:'phantom'}),/Choose your account/);
  assert.match(await ship({slot:2,hull:'__proto__'}),/Choose a listed/);
  assert.deepEqual(env.ROSTER.get('user:trader'),before);
  assert.match(await ship(designs),/Saved/);
  const after=env.ROSTER.get('user:trader');
  const {slot,...paint}=designs;
  assert.deepEqual(after.accounts[1].ship,paint);
  assert.deepEqual(env.ROSTER.get('roster:all')[0],after);
  delete after.accounts[1].ship;
  assert.deepEqual(after,before);
  assert.match(await ship({slot:2}),/oracle.*midnight.*Brushed Titanium underbelly.*amber canopy.*ice running lights.*iris engines/);
  assert.match(await ship({slot:2,underbelly:'invalid'}),/Choose a listed/);
  assert.match(await ship({slot:2,lights:'invalid'}),/Choose a listed/);
  assert.match(await ship({slot:2,lights:'graphite'}),/Saved/);
  assert.deepEqual(env.ROSTER.get('user:trader').accounts[1].ship,{...paint,lights:'graphite'});
  assert.match(await ship({slot:2,canopy:'invalid'}),/Choose a listed/);
  assert.match(await ship({slot:2,canopy:'smoke'}),/Saved/);
  assert.match(await ship({slot:2,engine:'solar'}),/midnight.*smoke canopy.*graphite running lights.*solar engines/);
  assert.equal(tradeRequests.length,0);
});
