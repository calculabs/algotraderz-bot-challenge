import test from 'node:test';
import assert from 'node:assert/strict';
import { motion } from './motion.mjs';
import { section, tanks } from './shape.mjs';
import { build } from './hull.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

const { strawTube } = build();
const { outlet: strawOutlet } = strawTube;

test('the tea surges aft on boost, rebounds and settles on release', () => {
  const state = motion(strawTube);
  const step = (boost) => state.step(1 / 60, 0, 0, boost);
  const center = () =>
    state.beads.slice(0, tanks[0].count).reduce((z, b) => z + b.z, 0) / tanks[0].count;
  for (let i = 0; i < 240; i++) step(false);
  const start = center();
  const rise = step(true);
  assert.ok(rise.power > 0 && rise.power < 0.1);
  assert.ok(rise.surge < 0.01);
  for (let i = 0; i < 120; i++) step(true);
  assert.ok(step(false).surge > 0.2);
  assert.ok(center() < start);
  const recovery = Array.from({ length: 300 }, () => step(false));
  assert.ok(recovery.some((s) => s.surge < -0.02));
  assert.ok(Math.abs(recovery.at(-1).surge) < 0.001);
});
test('all pearls stay within their glass under rapid turns and changes of thrust', () => {
  const state = motion(strawTube);
  assert.equal(
    state.beads.length,
    tanks.reduce((n, t) => n + t.count, 0),
  );
  for (let i = 0; i < 1000; i++) {
    state.step(0.016, 4 * Math.cos(i / 20), 6 * Math.sin(i / 12), i % 240 < 120);
    let j = 0;
    for (const tank of tanks) {
      for (let k = 0; k < tank.count; k++) {
        const b = state.beads[j++];
        const [y, r] = section(tank, (tank.z - b.z) / tank.length);
        assert.ok(Math.hypot(b.x - tank.x, b.y - y) + b.r <= r);
      }
    }
  }
});
test('frame subdivision produces consistent steering and independent tanks per ship', () => {
  const a = motion(strawTube),
    b = motion(strawTube);
  for (let i = 0; i < 30; i++) a.step(1 / 30, 0.62, 0.21, true);
  assert.equal(b.step(0, 0, 0, false).power, 0);
  for (let i = 0; i < 60; i++) b.step(1 / 60, 0.62, 0.21, true);
  assert.deepEqual(a.beads, b.beads);
  assert.ok(a.step(0, 0, 0, false).lat > 0.1);
});

test('Boost launches paired volleys outward and aft, then clears them on release', () => {
  const state = motion(strawTube);
  const count = state.beads.length;
  const advance = (frames, boost) => {
    for (let i = 0; i < frames; i++) state.step(1 / 60, 0, 0, boost);
  };
  const visible = () => state.shots.filter((p) => p.port !== strawOutlet && p.r > 0);
  advance(120, false);
  assert.equal(visible().length, 0);
  advance(4, true);
  assert.equal(visible().length, 2);
  advance(16, true);
  assert.equal(visible().length, 6);
  for (const p of visible()) {
    assert.ok(Math.abs(p.x) > Math.abs(p.port.x));
    assert.ok(p.z < p.port.z);
  }
  // Release between the second and third pair of the next, slower volley.
  advance(90, true);
  assert.equal(visible().length, 4);
  advance(8, false);
  assert.equal(visible().length, 4);
  advance(84, false);
  assert.equal(visible().length, 0);
  assert.equal(state.beads.length, count);
});

test('Boost eases the animation clock up to 1.35x and returns to idle speed', () => {
  const state = motion(strawTube);
  const second = (boost) => {
    const before = state.step(0, 0, 0, boost).clock;
    return state.step(1, 0, 0, boost).clock - before;
  };
  assert.ok(Math.abs(second(false) - 1) < 1e-6);
  const onset = second(true);
  assert.ok(onset > 1 && onset < 1.35);
  assert.ok(Math.abs(second(true) - 1.35) < 0.005);
  second(false);
  assert.ok(Math.abs(second(false) - 1) < 0.005);
});

test('the nose straw fires forward through the bore only on Boost, then lets pearls coast', () => {
  const state = motion(strawTube);
  const pearls = state.shots.filter((p) => p.port === strawOutlet);
  assert.equal(pearls.length, 4);
  assert.equal(strawOutlet.x, 0);
  assert.ok(strawOutlet.z > tanks[0].z);
  const step = (boost) => state.step(1 / 60, 0, 0, boost);
  step(false);
  assert.ok(pearls.every((p) => p.r === 0));
  const cleared = new Set();
  for (let i = 0; i < 71; i++) {
    step(true);
    for (const p of pearls) {
      if (p.r === 0 || cleared.has(p)) continue;
      if (p.z - p.r <= strawOutlet.z) {
        assert.ok(Math.hypot(p.x - strawOutlet.x, p.y - strawOutlet.y) + p.r < strawTube.bore);
      } else {
        cleared.add(p);
      }
    }
  }
  assert.equal(cleared.size, 4);
  const last = pearls.at(-1);
  const z = last.z;
  step(false);
  assert.ok(last.z > z && last.r > 0);
  for (let i = 0; i < 80; i++) step(false);
  assert.ok(pearls.every((p) => p.r === 0));
});

test('Boost spins the stripes without moving the straight straw off the nose axis', () => {
  const state = motion(strawTube);
  const { pivot, data } = strawTube;
  const stripe = Vector3.FromArray(data.positions);
  const rotated = (p) =>
    p.rotateByQuaternionAroundPointToRef(state.strawRotation, pivot, Vector3.Zero());
  state.step(1, 0, 0, false);
  assert.ok(Vector3.Distance(rotated(stripe), stripe) < 1e-6);
  for (let i = 0; i < 150; i++) {
    state.step(1 / 60, 0, 0, true);
    assert.ok(Vector3.Distance(rotated(strawOutlet), strawOutlet) < 1e-6);
  }
  assert.ok(Vector3.Distance(rotated(stripe), stripe) > 0.3);
  state.step(3, 0, 0, false);
  assert.ok(Vector3.Distance(rotated(stripe), stripe) < 1e-6);
});
