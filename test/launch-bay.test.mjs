import assert from 'node:assert/strict';
import test from 'node:test';
import { awaitingTrade, countdown, fleetGroups, fleetRows, remainingFleet } from '../src/launch-bay.mjs';
import { podiumOf } from '../src/leaderboard.mjs';

const idle = { name: 'Pilot', days_traded: 0, overall: { trades: 0 } };
const out = { name: 'Out', drawdown: { breached: true } };
function waiting(phase, rows, scope = 'overall') {
  return awaitingTrade({ schedule: { phase, currentDay: 2 }, rows }, scope);
}

test('the opening fleet follows the weekly clock and does not replace past day tabs', () => {
  for (const phase of ['pre', 'active', 'break']) assert.ok(waiting(phase, [idle]));
  assert.ok(waiting('active', [idle], 2));
  assert.equal(waiting('active', [idle], 1), false);
  assert.equal(waiting('done', [idle]), false);
});

test('empty, unavailable and eliminated rosters do not imply a live fleet waiting for a trade', () => {
  for (const rows of [[], [{ ...idle, source: 'error' }], [out], [out, idle]]) {
    assert.equal(waiting('active', rows), false);
  }
});

test('a prior trade, including a flat result, ends the opening sequence for the week', () => {
  for (const traded of [{ days_traded: 1 }, { overall: { trades: 1, pnl: 0 } }]) {
    for (const scope of ['overall', 2]) assert.equal(waiting('active', [idle, traded], scope), false);
  }
});

test('podium changes move individual accounts between scenes and preserve the standings', () => {
  const [a, b, c, d, e] = ['A', 'A #2', 'A #3', 'D', 'E'].map((name) => ({ name, owner: name[0] }));
  const rows = [a, b, c, d, e, idle, out];
  const podium = podiumOf([a, b, c, d, e], 2);
  assert.deepEqual(remainingFleet(rows, podium), [c, e, idle]);
  assert.deepEqual(remainingFleet(rows, podiumOf([e, c, b, d, a], 2)), [a, d, idle]);
  assert.deepEqual(remainingFleet([a, idle, out], [{ ...a }]), [idle]);
  assert.deepEqual(remainingFleet([a, out], [a]), []);
  assert.deepEqual(rows, [a, b, c, d, e, idle, out]);
});

test('fleets contain each contender once with at most nine per page', () => {
  for (const n of [0, 1, 8, 9, 10, 15, 18, 19, 50]) {
    const rows = Array.from({ length: n }, (_, i) => ({ name: String(i) }));
    const groups = fleetGroups(rows);
    assert.deepEqual(groups.flat(), rows);
    assert.equal(groups.length, Math.ceil(n / 9));
    assert.ok(groups.every((group) => group.length <= 9 && (n === 1 || group.length >= 2)));
  }
});

test('weekly results precede idle accounts across pages without reordering standings', () => {
  const waiting = Array.from({ length: 9 }, (_, i) => ({ name: String(i) }));
  const results = ['-$20.00', '$0.00', '+$5.00'].map((pnl) => ({ name: pnl, figures: { pnl } }));
  const rows = [...waiting, ...results];
  assert.deepEqual(fleetGroups(rows).flat(), [...results, ...waiting]);
  assert.deepEqual(rows, [...waiting, ...results]);
});

test('an idle ship never shares a row with a weekly result, even for uneven fleets', () => {
  for (const wide of [true, false]) {
    for (let total = 1; total <= 9; total++) {
      for (let scored = 0; scored <= total; scored++) {
        const sizes = fleetRows(total, scored, wide);
        let placed = 0;
        for (const count of sizes) {
          assert.ok(count > 0 && count <= (wide ? 5 : 3));
          assert.ok(placed >= scored || placed + count <= scored);
          placed += count;
        }
        assert.equal(placed, total);
        assert.ok(sizes.length <= (wide ? 3 : 4));
      }
    }
  }
});

test('countdown rounds up until the open and never goes negative', () => {
  assert.equal(countdown(3661000), '01:01:01');
  assert.equal(countdown(1), '00:00:01');
  assert.equal(countdown(-1), '00:00:00');
});
