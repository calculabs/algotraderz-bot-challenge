import assert from "node:assert/strict";
import test from "node:test";
import { accountSizeFromName, computeMetrics, rankByScope } from "../src/leaderboard.mjs";

const days = [{ day: 1, date: "2026-12-14" }, { day: 2, date: "2026-12-15" }];
const express = {
  accountId: 12345, accountName: "EXPRESS-V2-DLL-12345",
  daily: [
    { tradeDay: days[0].date, totalPnL: 880.24, balance: 2419.46, totalTrades: 3 },
    { tradeDay: days[1].date, totalPnL: -253.84, balance: 2165.62, totalTrades: 2 }
  ]
};
const config = { currentDay: 2, confirmedAccountSizes: { 12345: 50000 } };

test("only practice accounts get the implicit 150k tier", () => {
  assert.equal(accountSizeFromName("PRAC-V2-12345"), 150000);
  assert.equal(accountSizeFromName("25KXFA-LABS001"), 25000);
  assert.equal(accountSizeFromName("ZANDOBOT-150K"), 150000);
  assert.equal(accountSizeFromName("EXPRESS-V2-DLL-12345"), null);
  assert.equal(accountSizeFromName(null), null);
  assert.equal(computeMetrics({ ...express, accountName: "100KTC-SKU" }, days, config).account_size, 100000);
});

test("a confirmed tier follows the account ID and affects returns and loss limits only", () => {
  const row = computeMetrics(express, days, config);
  assert.equal(row.account_size, 50000);
  assert.equal(row.overall.pnl, 626.4);
  assert.equal(row.overall.trades, 5);
  assert.equal(row.overall.return_pct, 1.2528);
  assert.equal(row.days[2].return_pct, -0.5077);
  assert.equal(row.drawdown.mll, 2000);
  assert.equal(row.drawdown.cushion, 1746.16);
  for (const id of [54321, null]) {
    const pending = computeMetrics({ ...express, accountId: id }, days, config);
    assert.equal(pending.account_size, null);
    assert.equal(pending.overall.return_pct, null);
    assert.equal(pending.days[2].return_pct, null);
    assert.equal(pending.drawdown, null);
    assert.equal(pending.overall.pnl, row.overall.pnl);
  }
});

test("pending entries keep their dollar results without a percentage rank", () => {
  const pending = computeMetrics(express, days);
  const confirmed = computeMetrics({ ...express, daily: [express.daily[1]] }, days, config);
  for (const scope of ["overall", "2"]) {
    const ranked = rankByScope([pending, confirmed], scope, 2);
    assert.deepEqual(ranked.map(r => r.rank), [1, null]);
    assert.equal(ranked[0].account_size, 50000);
    assert.equal(ranked[1].traded, true);
  }
  assert.equal(rankByScope([pending, confirmed], "overall", 2, "pnl")[0].pnl, 626.4);
});

for (const accountName of ["25KXFA-LABS001-V2-CT-DLL", "25KTC-LABS001-V2-DLL"]) {
  test(accountName + " keeps its $24k floor after gains and detects an intraday breach", () => {
    const stats = {
      accountName,
      daily: [
        { tradeDay: days[0].date, totalPnL: 750, totalTrades: 1 },
        { tradeDay: days[1].date, totalPnL: -300, totalTrades: 2 }
      ]
    };
    const calculate = (low) => computeMetrics({
      ...stats, intradayLows: { [days[1].date]: low }
    }, days).drawdown;
    const safe = calculate(-1749.99);
    assert.equal(safe.mll, 1000);
    assert.equal(safe.threshold, 24000);
    assert.equal(safe.cushion, 1450);
    assert.equal(safe.breached, false);
    const touch = calculate(-1750);
    assert.equal(touch.breached, true);
    assert.equal(touch.breach_date, days[1].date);
    assert.equal(computeMetrics({accountName}, days).drawdown.cushion, 1000);
  });
}

test("the static rule does not change other Labs products or trailing limits", () => {
  assert.equal(computeMetrics({ accountName: "25KTC-LABS014" }, days).drawdown, null);
  for (const [tier, limit] of [[50, 2000], [100, 3000], [150, 4500]]) {
    const { drawdown } = computeMetrics({ ...express, accountName: tier + "KTC" }, days);
    assert.equal(drawdown.threshold, tier * 1000 + 880.24 - limit);
    assert.equal(drawdown.cushion, limit - 253.84);
  }
});
