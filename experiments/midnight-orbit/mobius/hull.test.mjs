import test from 'node:test';
import assert from 'node:assert/strict';
import { ribbon, steps, stride } from './hull.js';
import { keel } from './wake.js';

test('the outside edge joins the inside edge at the stern', () => {
  const { positions, indices, normals } = ribbon();
  const wing = (steps + 1) * stride;
  assert(indices.every((index) => index < wing * 2));
  assert(positions.every(Number.isFinite) && normals.every(Number.isFinite));
  for (let j = 0; j < stride; j++) {
    const a = (steps * stride + j) * 3;
    const b = (wing + steps * stride + ((j + stride / 2) % stride)) * 3;
    for (let axis = 0; axis < 3; axis++) {
      assert(Math.abs(positions[a + axis] - positions[b + axis]) < 1e-5);
      assert(Math.abs(normals[a + axis] - normals[b + axis]) < 1e-5);
    }
  }
});

test('the veil follows the underside of both sides through the hull twist', () => {
  const data = ribbon();
  for (const side of [0, 1]) {
    const line = keel(data, side);
    assert(line[0][2] > 1 && line.at(-1)[2] < -3);
    for (const [x, y, z] of line) {
      assert(y < 0 && (side ? x < 0 : x > 0));
      assert(Number.isFinite(z));
    }
  }
});
