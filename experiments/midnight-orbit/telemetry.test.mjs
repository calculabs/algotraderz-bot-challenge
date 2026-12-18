import { levels, deckLayout } from './levels.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { scored, simulate, simulation, clean } from './telemetry.mjs';
const d = JSON.parse(readFileSync(new URL('snapshot.json', import.meta.url)));
const copy = JSON.stringify(d);
const initial = simulation(d),
  id = 0,
  find = (a) => a.find((r) => r.id === id);
const baseline = find(scored(initial, null, 1));
assert(!baseline.flight.ignition);
const trade = simulate(initial, id, 'trade');
const result = find(scored(trade, initial, 100));
assert.equal(result.flight.ignition, 100);
assert(!result.flight.pulse);
assert.equal(result.week_pnl, baseline.week_pnl);
assert.equal(result.trades, baseline.trades + 1);
const high = simulate(trade, id, 'gain');
const best = find(scored(high, trade, 200));
assert.equal(best.flight.pulse, 200);
assert.equal(best.rank, 1);
assert.equal(best.flight.peak, best.week_pnl);
assert.equal(find(scored(structuredClone(high), high, 300)).flight.pulse, 200);
const loss = simulate(initial, id, 'loss');
assert(find(scored(loss, initial, 400)).week_return < 0);
const pass = simulate(initial, 6, 'pass');
assert.equal(scored(pass, initial, 500)[0].id, 6);
const risk = simulate(initial, id, 'risk');
const r = find(scored(risk, initial, 600));
assert.equal(r.drawdown.cushion / r.drawdown.mll, 0.12);
const out = simulate(risk, id, 'breach');
const gone = find(scored(out, risk, 700));
assert.equal(gone.drawdown.cushion, 0);
assert(gone.drawdown.breached);
assert.equal(gone.rank, null);
const idle = simulate(initial, id, 'idle'),
  newRow = find(scored(idle, null, 800));
assert.equal(newRow.rank, null);
assert(!newRow.traded);
const reset = structuredClone(trade);
reset.week.start = 'next week';
assert(!find(scored(reset, initial, 900)).flight.ignition);
assert.equal(JSON.stringify(d), copy);
assert.equal(clean(d).rows.length, d.rows.length);

const ordered = scored(simulation(d));
const groups = levels(ordered);
assert.deepEqual(
  groups.orbit,
  ordered.slice(0, 3).map((r) => r.id),
);
assert.deepEqual(
  groups.hangar,
  ordered.slice(3).map((r) => r.id),
);
assert.equal(levels(ordered.map((r) => ({ ...r, rank: null }))).orbit.length, 0);
assert.equal(levels(ordered.map((r) => ({ ...r, rank: r.rank === 1 ? 1 : null }))).orbit.length, 1);
const promoted = levels(scored(simulate(initial, 0, 'gain')));
assert.equal(promoted.orbit[0], 0);
assert(!promoted.hangar.includes(0));
for (const [w, h] of [
  [390, 844],
  [844, 390],
  [1360, 850],
]) {
  const ids = Array.from({ length: 19 }, (_, i) => i);
  const results = new Set();
  for (const id of ids) {
    const { deck } = deckLayout(ids, id, w, h);
    assert(deck.some((s) => s.id === id));
    for (const slot of deck) {
      assert(slot.x > 0 && slot.x < 1 && slot.y > 0.33 && slot.y < 0.87);
      results.add(slot.id);
    }
  }
  assert.deepEqual([...results], ids);
}
