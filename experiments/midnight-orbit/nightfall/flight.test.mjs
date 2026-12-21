import test from 'node:test';
import assert from 'node:assert/strict';
import { formation, duration, doorPosition } from './flight.mjs';
import { carrier, interceptor, deck, gate, jamb } from './hull.js';
import { commandDome } from './command.js';

test('the three interceptors clear both the shutters and each other throughout launch and recall', () => {
  const { positions } = interceptor();
  const extent = (axis) => Math.max(...positions.filter((_, i) => i % 3 === axis).map(Math.abs));
  const radius = extent(0),
    height = extent(1),
    length = extent(2);
  assert.equal(doorPosition(0), 0);
  for (let i = 0; i <= 600; i++) {
    const time = (duration * i) / 600;
    let last = Infinity;
    for (let j = 0; j < 3; j++) {
      const f = formation(time, j);
      assert.ok(last - f.z > 2 * length, 'fighters do not overlap');
      last = f.z;
      if (f.z - length <= 3.36) assert.ok(f.y - height - 0.025 > deck, 'clear of the runway');
      if (Math.abs(f.z - gate) < length + 0.08) {
        assert.ok(Math.abs(f.x) + radius < jamb * doorPosition(time));
        assert.ok(f.y - height - 0.025 > deck && f.y + height + 0.025 < 0.2);
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    assert.ok(formation(0, i).z + length < gate);
    assert.ok(formation(duration, i).z > 4);
  }
});

test('carrier geometry contains finite vertex attributes and valid triangles', () => {
  for (const data of [carrier().data, ...Object.values(commandDome())]) {
    for (const buffer of [data.positions, data.normals, data.uvs])
      assert.ok(buffer.every(Number.isFinite));
    assert.equal(data.positions.length, data.normals.length);
    assert.ok(data.indices.length > 0);
    assert.equal(data.indices.length % 3, 0);
    assert.ok(data.indices.every((i) => i >= 0 && i < data.positions.length / 3));
  }
});

test('the sliding command canopy clears the rotating bearing at every angle', () => {
  const { bearing, canopy, glass } = commandDome();
  const radii = ({ positions }) =>
    Array.from({ length: positions.length / 3 }, (_, i) =>
      Math.hypot(positions[i * 3], positions[i * 3 + 2]),
    );
  const outside = Math.max(...radii(canopy), ...radii(glass));
  // Even the midpoint of a flat between adjacent teeth must clear the frame.
  const inside = Math.min(...radii(bearing)) * Math.cos(Math.PI / 32);
  assert.ok(inside > outside);
});
