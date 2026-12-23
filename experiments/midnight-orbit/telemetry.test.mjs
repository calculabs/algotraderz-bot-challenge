import { createOrbitCamera, orbitView } from './orbit-camera.mjs';
import { packMesh, unpackMesh } from './fleet-codec.mjs';
import { gunzipSync } from 'node:zlib';
import { clearance, orbitSeats, passingArc, separateShips } from './formation.mjs';
import { createHangar, berth, eye } from './hangar.mjs';
import { levels, arrivalView, deckPose, deckLayout, deckCamera, projectRows, laneAngle } from './levels.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { scored, simulate, simulation, clean, official, rankingFor, fuelReserve } from './telemetry.mjs';
import test from 'node:test';

test('fuel gauge and halo share the weekly loss-limit thresholds', () => {
  const fuel = (cushion, breached = false) => fuelReserve({ drawdown: { mll: 4500, cushion, breached } });
  assert.equal(fuel(1125).state, 'nominal');
  assert.deepEqual(fuel(1010.4), { level: 1010.4 / 4500, state: 'low' });
  assert.equal(fuel(450).state, 'low');
  assert.equal(fuel(449.99).state, 'critical');
  assert.deepEqual(fuel(7000), { level: 1, state: 'nominal' });
  assert.deepEqual(fuel(7000, true), { level: 0, state: 'depleted' });
  assert.equal(fuel(null), null);
  assert.equal(fuelReserve({ drawdown: { mll: 0, cushion: 0 } }), null);
  assert.equal(fuelReserve({ source: 'error', drawdown: { mll: 4500, cushion: 10 } }), null);
});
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

// Different account sizes give different leaders for the same trading session.
const sessions = structuredClone(mixed);
sessions.schedule.currentDay = 2;
for (const [i, r] of sessions.rows.entries()) {
  const pnl = [-50, 900, 0, 450, null, 300, 150, 2000][i];
  r.days = {
    1: {
      traded: pnl !== null,
      pnl: pnl ?? 0,
      return_pct: ((pnl ?? 0) / r.account_size) * 100,
      trades: pnl === null ? 0 : 2,
    },
    2: { traded: true, pnl: 100, return_pct: (100 / r.account_size) * 100, trades: 1 },
  };
  if (i === 7) r.drawdown = { breached: true };
}
const untouched = structuredClone(sessions);
const dailyPct = rankingFor(sessions, { scope: '1', metric: 'pct' });
const dailyCash = rankingFor(sessions, { scope: '1', metric: 'pnl' });
assert.deepEqual(levels(dailyPct, null).orbit, [3, 1, 5]);
assert.deepEqual(levels(dailyCash, null).orbit, [1, 3, 5]);
assert.deepEqual(levels(dailyCash, null).hangar, [6, 2, 0, 4, 7]);
assert.deepEqual(
  dailyCash.map((r) => r.rank),
  [1, 2, 3, 4, 5, 6, null, null],
);
assert.equal(dailyCash[0].pnl, 900);
assert.equal(dailyCash[0].today_pnl, 100);
assert.equal(dailyCash[0].week_pnl, 3750);
assert.equal(rankingFor(sessions, official)[0].id, 0);
assert.deepEqual(sessions, untouched);
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1360, 850],
]) {
  const ids = Array.from({ length: 19 }, (_, i) => i);
  const layout = deckLayout(ids, w, h, 13);
  const { deck } = layout;
  assert.deepEqual(
    deck.map((s) => s.id),
    ids,
  );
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
  }
}

// A turntable gesture never moves the camera or its neighbours.
const walk = createHangar();
const bay = deckLayout(dollars.hangar, 1400, 840, dollars.scored);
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

// The descent moves continuously down through the three manual presets.
assert.deepEqual(arrivalView(0), { angle: 2, preset: 2, done: false });
assert.deepEqual(arrivalView(1), { angle: 1, preset: 1, done: false });
assert.deepEqual(arrivalView(2), { angle: 0, preset: 0, done: true });
assert.deepEqual(arrivalView(2.06), arrivalView(2));
for (let i = 1; i <= 200; i++) {
  const delta = arrivalView((i - 1) / 100).angle - arrivalView(i / 100).angle;
  assert(delta > 0 && delta < 0.02);
  if (i >= 90 && i <= 110) assert(delta > 0.014);
}
for (const small of [true, false]) {
  assert.equal(deckPose(0, small).pitch, 0.445);
  assert.equal(deckPose(1, small).pitch, small ? 0.94 : 0.81);
  assert(Math.abs(deckPose(2, small).pitch - Math.PI / 2) < 1e-12);
  const h = 0.001;
  for (const key of ['pitch', 'launch', 'above']) {
    const left = deckPose(1, small)[key] - deckPose(1 - h, small)[key];
    const right = deckPose(1 + h, small)[key] - deckPose(1, small)[key];
    assert(Math.abs(left - right) < 2 * h * h);
  }
}

// A tap rotates all three slots. Reversing direction undoes the turn.
const trio = [0, 1, 2];
assert.deepEqual(orbitSeats(trio, 1, trio), [1, 2, 0]);
assert.deepEqual(orbitSeats(trio, 2, trio), [2, 0, 1]);
assert.deepEqual(orbitSeats(trio, 0, [1, 2, 0]), trio);
assert.deepEqual(orbitSeats([0, 1], 1, [0, 1]), [1, 0]);
for (const portrait of [true, false]) {
  assert(passingArc(true, false, 2, portrait) > 0);
  assert(passingArc(false, true, 2, portrait) < 0);
  assert(passingArc(false, false, 3, portrait) > passingArc(true, false, 3, portrait));
}

// Verify clearance against the actual fitted meshes. A bank can rotate the
// fins around their hinges, so include their entire sweep in the bound.
const fleet = JSON.parse(readFileSync(new URL('fleet.json', import.meta.url)));
for (const hull of Object.values(fleet)) {
  const raw = gunzipSync(Buffer.from(hull.mesh, 'base64'));
  const words = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  assert.deepEqual(Buffer.from(unpackMesh(packMesh(words, hull.count), hull.count)), raw);
  const points = new Int16Array(raw.buffer, raw.byteOffset, hull.count * 7);
  const [u, v] = hull.pivot;
  let radius = 0;
  for (let i = 0; i < points.length; i += 7) {
    const x = points[i] / 10000,
      y = points[i + 1] / 10000,
      z = points[i + 2] / 10000;
    const xy =
      points[i + 6] & 32 ? Math.hypot(u, v) + Math.hypot(Math.abs(x) - u, y - v) : Math.hypot(x, y);
    radius = Math.max(radius, Math.hypot(xy, z) * hull.fit.scale);
  }
  assert(radius <= 2.6);
  assert(2 * radius * 1.055 + 0.24 < clearance);
}
for (const depth of [6, 9, 16, 32]) {
  const testFrame = new Map([
    [0, { x: 0, y: 0, d: 9 }],
    [1, { x: 0, y: 0, d: depth }],
    [2, { x: 0.02, y: 0.03, d: 9 }],
  ]);
  separateShips(testFrame, focal);
  for (const [i, a] of testFrame)
    for (const [j, b] of testFrame)
      if (i < j) {
        assert(
          Math.hypot(a.x * a.d - b.x * b.d, a.y * a.d - b.y * b.d, (a.d - b.d) * focal) >=
            clearance - 0.001,
        );
      }
}

// Turning the camera must preserve the physical distances used for fly-bys.
{
  const camera = createOrbitCamera();
  camera.start(0);
  camera.turn(1.3, 0.3, 30);
  camera.release(36);
  assert(camera.tick(0.05, false).yaw > 1.3);
  for (let i = 0; i < 150; i++) camera.tick(0.016, false);
  const rest = camera.tick(0.1, false);
  assert.equal(camera.tick(0.1, false).yaw, rest.yaw);
  camera.dolly(2);
  assert(camera.tick(0.1, false).zoom > 1);
  camera.reset();
  for (let i = 0; i < 150; i++) camera.tick(0.016, false);
  assert(!camera.active);
  const lens = 0.5 / Math.tan((24 * Math.PI) / 180);
  const gap = (a, b) =>
    Math.hypot(a.x * a.d - b.x * b.d, a.y * a.d - b.y * b.d, (a.d - b.d) * lens);
  for (const aspect of [0.46, 1, 1.69, 2.2]) {
    const a = { d: Math.max(8, 6.14 / aspect), x: 0, y: -0.081 };
    const b = {
      d: Math.max(16, 10 / aspect),
      x: Math.min(0.303 * aspect, 0.64),
      y: aspect < 1 ? 0.108 : 0.046,
    };
    const front = orbitView(camera.tick(0, false), aspect, lens);
    assert(Math.abs(front.project(a).d - a.d) < 1e-8);
    for (let angle = -180; angle <= 180; angle += 5) {
      for (const pitch of [-1.26, 0, 1.26]) {
        const view = orbitView({ yaw: (angle * Math.PI) / 180, pitch, zoom: 1 }, aspect, lens);
        const pa = view.project(a),
          pb = view.project(b);
        assert(Math.min(pa.d, pb.d) > 5);
        assert(Math.abs(gap(a, b) - gap(pa, pb)) < 1e-8);
        for (const p of [pa, pb]) assert(Math.abs(p.x) < aspect / 2 && Math.abs(p.y) < 0.5);
      }
    }
  }
}

// Repeated hulls share GPU buffers, never materials or cross-context resources.
// Use Babylon itself to exercise disposal when a pilot edits or leaves.
{
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js');
  const { Scene } = await import('@babylonjs/core/scene.js');
  const { Mesh } = await import('@babylonjs/core/Meshes/mesh.js');
  const { VertexData } = await import('@babylonjs/core/Meshes/mesh.vertexData.js');
  const { applyGeometry } = await import('./geometry.mjs');
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    data.indices = [0, 1, 2];
    function create(target) {
      const mesh = new Mesh('test', target);
      applyGeometry(mesh, data);
      return mesh;
    }
    const a = create(scene);
    const b = create(scene);
    const shared = a.geometry;
    assert.equal(b.geometry, shared);
    assert.notEqual(create(new Scene(engine)).geometry, shared);
    a.dispose();
    assert(!shared.isDisposed());
    b.dispose();
    assert(shared.isDisposed());
    assert.notEqual(create(scene).geometry, shared);
  } finally {
    engine.dispose();
  }
}
