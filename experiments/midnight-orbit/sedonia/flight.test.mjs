import assert from 'node:assert/strict';
import test from 'node:test';
import { designOf, frostOwner, hullsFor, sedoniaHull as key } from '../../../src/fleet.mjs';
import { sedoniaHull, vanes } from './hull.js';
import { bays, launchPose, tender } from './tenders.js';

test('Sedonia is a ChilledAffect signature choice, independent of the account name', () => {
  const ship = { hull: key, canopy: 'sapphire', engine: 'ice' };
  assert.equal(hullsFor(frostOwner)[key][0], 'Sedonia');
  const design = designOf({ owner: frostOwner, ship });
  for (const [field, value] of Object.entries(ship)) assert.equal(design[field], value);
  assert.equal(hullsFor('other')[key], undefined);
  assert.notEqual(designOf({ name: 'ChilledAffect', ship }).hull, key);
});

test('Sedonia spans 28.4 km with five tapering crescent pairs and four engines', () => {
  const { data, boosters } = sedoniaHull();
  assert.equal(boosters.length, 4);
  assert.equal(vanes.length, 5);
  for (let i = 1; i < vanes.length; i++) {
    assert.ok(vanes[i][0] < vanes[i - 1][0] && vanes[i][1] < vanes[i - 1][1]);
  }
  for (const mesh of [data, tender().data]) {
    for (const field of ['positions', 'normals', 'colors']) assert.ok(mesh[field].every(Number.isFinite));
    assert.equal(mesh.positions.length, mesh.normals.length);
    assert.equal(mesh.positions.length * 4, mesh.colors.length * 3);
    assert.ok(mesh.indices.every((i) => i >= 0 && i * 3 < mesh.positions.length));
  }
  let bow = -Infinity,
    stern = Infinity;
  for (let i = 2; i < data.positions.length; i += 3) {
    bow = Math.max(bow, data.positions[i]);
    stern = Math.min(stern, data.positions[i]);
  }
  assert.ok(Math.abs((bow - stern) * 2 - 28.4) < 0.01);
});

test('three shuttles clear their doors before banking and stay separated through launch and recall', () => {
  assert.equal(bays.length, 3);
  const { positions } = tender().data;
  let radius = 0;
  for (let i = 0; i < positions.length; i += 3)
    radius = Math.max(radius, Math.hypot(...positions.slice(i, i + 3)));
  for (let frame = 0; frame <= 512; frame++) {
    const progress = 1 - Math.abs(frame / 256 - 1);
    let last = Infinity;
    for (const [index, z] of bays.entries()) {
      const pose = launchPose(index, progress, frame / 60);
      if (progress === 0) assert.equal(pose.visible, false);
      if (progress === 1) assert.equal(pose.visible, true);
      assert.ok(last - pose.z > 2 * radius);
      if (pose.y + radius > -0.572) {
        assert.ok(pose.x === 0);
        assert.equal(pose.z, z);
        assert.ok(pose.roll === 0);
      }
      last = pose.z;
    }
  }
});
