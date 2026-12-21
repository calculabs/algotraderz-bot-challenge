import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Scene } from '@babylonjs/core/scene.js';
import { flightGrid } from './flight-grid.mjs';
import { applyGeometry, useFlightGeometry } from './geometry.mjs';
import { cachedHull, packHull, prepareHulls, unpackHull } from './hull-cache.mjs';
import { surface } from './surface.js';
import { zandobotHull } from './zandobot/hull.js';
import { mochiHull, mochiOwner } from '../../src/fleet.mjs';

function roundTrip(value) {
  const { payload, transfer } = packHull(value);
  return unpackHull(structuredClone(payload, { transfer }));
}

test('fleet and showcase use different index counts with identical positions after transfer', () => {
  const grid = surface({ flight: true });
  grid.grid(1, 13, 12, (x, y) => new Vector3(x, y, 0));
  const source = grid.finish();
  const { data, pivot } = roundTrip({ data: source, pivot: new Vector3(1, 2, 3) });
  assert.equal(source.positions.byteLength, 0);
  assert.ok(data instanceof VertexData);
  assert.deepEqual(pivot.asArray(), [1, 2, 3]);

  const engine = new NullEngine();
  try {
    const fleet = new Scene(engine);
    useFlightGeometry(fleet);
    const small = new Mesh('fleet', fleet);
    const full = new Mesh('showcase', new Scene(engine));
    applyGeometry(small, data);
    applyGeometry(full, data);
    assert.equal(small.getTotalIndices(), 7 * 6 * 6);
    assert.equal(full.getTotalIndices(), 13 * 12 * 6);
    assert.equal(Math.max(...small.getIndices()), small.getTotalVertices() - 1);
    assert.deepEqual(small.getVerticesData('position'), full.getVerticesData('position'));
  } finally {
    engine.dispose();
  }
});

test('the last quad of a closed pipe wraps to the start of its own row', () => {
  const indices = [];
  flightGrid(indices, 50, 1, 13, true);
  assert.deepEqual(indices.slice(-6), [62, 75, 50, 50, 75, 63]);
});

test('both finishes can transfer the underlying Zandobot hull in the same worker', () => {
  const a = roundTrip(zandobotHull());
  const b = roundTrip(zandobotHull());
  assert.ok(a.data.positions.length > 0);
  assert.deepEqual(b.data.positions, a.data.positions);
  assert.deepEqual(b.window.indices, a.window.indices);
});

test('without workers the renderer builds a requested hull only once', async () => {
  let count = 0;
  const get = cachedHull(mochiHull, () => ++count);
  const row = { owner: mochiOwner, ship: { hull: mochiHull } };
  const pending = prepareHulls([row, row]);
  await pending.done;
  assert.equal(pending.ready(row, false), false);
  assert.ok(pending.ready(row, true));
  assert.equal(count, 0);
  assert.equal(get(), 1);
  assert.equal(get(), 1);
});
