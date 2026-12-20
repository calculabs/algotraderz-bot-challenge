import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { core, rotor, infinityHull, sweepRadius } from './hull.js';

// The rings share an origin, so nonoverlapping spherical shells guarantee
// clearance throughout a boost transition, including between sampled frames.
function shell({ positions, indices }) {
  const origin = Vector3.Zero(),
    nearest = Vector3.Zero();
  const point = (i) => Vector3.FromArray(positions, indices[i] * 3);
  let inner = Infinity,
    outer = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = point(i),
      b = point(i + 1),
      c = point(i + 2);
    inner = Math.min(inner, Vector3.ProjectOnTriangleToRef(origin, a, b, c, nearest));
    outer = Math.max(outer, a.length(), b.length(), c.length());
  }
  return { inner, outer };
}

test('Frost Infinity clears the crystal, both spinning rings and the fixed hull', () => {
  const { frame, faces } = core();
  const cube = Math.max(shell(frame.data).outer, shell(faces).outer);
  const small = shell(rotor(false).data),
    large = shell(rotor(true).data);
  const hull = infinityHull();
  assert.ok(cube < small.inner);
  assert.ok(small.outer < large.inner);
  assert.ok(large.outer < sweepRadius);
  assert.ok(sweepRadius < shell(hull.data).inner);
  assert.equal(hull.boosters.length, 3);
});
