import { createHangar, berth, eye } from './hangar.mjs';
import { levels, deckLayout, deckCamera, projectRows, laneAngle } from './levels.mjs';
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
// A smaller account wins on return but earns fewer dollars. Keep the official
// positions even when the hangar shows the bigger dollar gain first.
const mixed = structuredClone(initial);
mixed.rows = [3, 2.5, 2, 1, 0.8, 0, -0.1, null].map((pct, i) => {
  const r = mixed.rows[i];
  const account_size = i === 3 ? 50000 : 150000;
  const trades = pct === null ? 0 : 1;
  return {
    ...r,
    account_size,
    days_traded: trades,
    drawdown: null,
    overall: { pnl: (account_size * (pct ?? 0)) / 100, return_pct: pct ?? 0, trades },
  };
});
const ranked = scored(mixed);
const dollars = levels(ranked),
  byReturn = levels(ranked, 'week_return');
assert.deepEqual(dollars.orbit, [0, 1, 2]);
assert.deepEqual(byReturn.orbit, dollars.orbit);
assert.deepEqual(dollars.hangar, [4, 3, 5, 6, 7]);
assert.deepEqual(byReturn.hangar, [3, 4, 5, 6, 7]);
assert.equal(dollars.scored, 4);
assert.equal(ranked.find((r) => r.id === 4).rank, 5);
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1360, 850],
]) {
  const ids = Array.from({ length: 19 }, (_, i) => i);
  const results = new Set();
  for (const id of ids) {
    const layout = deckLayout(ids, id, w, h, 13);
    const { deck } = layout;
    assert.equal(layout.first[layout.page], deck[0].id);
    assert(deck.some((s) => s.id === id));
    for (const slot of deck) {
      assert(deck.filter((s) => s.row === slot.row).every((s) => s.id < 13 === slot.id < 13));
      for (const tilt of [0, 0.25, 0.5, 0.75, 1]) {
        const camera = deckCamera(layout, w, h, tilt);
        const line = projectRows(layout, camera, w, h)[slot.row];
        const x = 0.5 + (((slot.x - 0.5) * layout.cols) / 0.94) * line.spacing;
        assert(x > 0 && x < 1 && line.center > 0.18 && line.center < 0.87);
        assert(line.label > line.center && line.label < 0.9);
        assert(line.radius > 0 && line.size > 0);
      }
      results.add(slot.id);
    }
  }
  assert.deepEqual([...results], ids);
}

// A turntable gesture never moves the camera or its neighbours.
const walk = createHangar();
const bay = deckLayout(dollars.hangar, 4, 1400, 840, dollars.scored);
walk.dragStart(4, 0);
walk.dragMove(bay, 0, 1.7, 1, 0.4, 60);
walk.release(70);
assert.equal(walk.step(bay, 1 / 60, false), null);
assert(walk.spin(4) > 1);
assert.equal(walk.spin(3), 0);
const turn = walk.spin(4);
walk.step(bay, 1 / 60, true);
assert.equal(walk.spin(4), turn);

// Flying to a berth and orbiting it keep the chosen hull on the centreline.
walk.glide(bay, 0, 1.7, 4);
const pad = berth(bay, bay.deck[0]);
const pose = walk.step(bay, 1 / 60, true);
assert.equal(pose.blend, 1);
const first = eye(pose, pad.x, 1.16, pad.z);
assert(Math.abs(first.x) < 1e-8 && first.depth > 0);
walk.dragStart(null, 100);
walk.dragMove(bay, 0, 1.7, Math.PI / 2, 0.23, 200);
walk.release(210);
const orbited = walk.step(bay, 1 / 60, true);
assert(Math.abs(orbited.yaw + Math.PI / 2) < 1e-8);
assert(Math.abs(eye(orbited, pad.x, 1.16, pad.z).x) < 1e-8);
walk.zoom(bay, 0, 1.7, 0.8);
const closer = walk.step(bay, 1 / 60, true);
assert(eye(closer, pad.x, 1.16, pad.z).depth < first.depth);
walk.keys.add('w');
const moved = walk.step(bay, 0.1, true);
assert.equal(walk.focused, null);
assert(moved.x > closer.x);
walk.reset();
assert.equal(walk.keys.size, 0);
assert(walk.step(bay, 0.1, false).blend < 1);
assert.equal(walk.step(bay, 0.1, true), null);
walk.reset(true);
assert.equal(walk.spin(4), 0);

// Project the local nose into screen space. With no manual spin, the ship
// should follow the same vanishing point as its lane, including on the wings.
const focal = 0.5 / Math.tan((24 * Math.PI) / 180);
const pitch = 0.445;
for (const center of [0.38, 0.52, 0.76]) {
  for (const x of [-0.79, -0.4, 0, 0.37, 0.82]) {
    const bearing = Math.PI + laneAngle(x, center, focal, pitch);
    const y = 0.5 - center;
    const horizontal = Math.atan2(-x, focal);
    const vertical = Math.asin(y / Math.hypot(x, y, focal)) + pitch;
    const z = Math.cos(bearing) * Math.cos(vertical);
    const nz = z * Math.cos(horizontal) - Math.sin(bearing) * Math.sin(horizontal);
    const nx = z * Math.sin(horizontal) + Math.sin(bearing) * Math.cos(horizontal);
    const ny = -Math.cos(bearing) * Math.sin(vertical);
    const dx = (nx * focal + x * nz) / (focal - nz * 0.05);
    const dy = (ny * focal + y * nz) / (focal - nz * 0.05);
    assert(dy > 0);
    assert(Math.abs(dx / dy + x / (center - 0.155)) < 1e-7);
  }
}

// Account ranks remain visible even when a third entry can't take a podium slot.
const capped = ranked.map((r, i) => ({ ...r, owner: i < 3 ? 'multi' : r.name }));
const places = levels(capped, 'week_pnl', 2);
assert.deepEqual(places.orbit, [0, 1, 3]);
assert(places.hangar.includes(2));
assert.equal(capped[2].rank, 3);
assert.equal(places.orbit.length + places.hangar.length, capped.length);
