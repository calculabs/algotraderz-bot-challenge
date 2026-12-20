import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { flagship, beam } from './hull.js';
import { escortHull, escortPose } from './escort.js';

test('the flagship and escorts have finite geometry and three main engines', () => {
  const { data, boosters } = flagship();
  assert.equal(boosters.length, 3);
  for (const mesh of [data, escortHull()]) {
    assert.ok(mesh.positions.every(Number.isFinite));
    assert.ok(mesh.normals.every(Number.isFinite));
    assert.equal(mesh.positions.length, mesh.normals.length);
    assert.ok(mesh.indices.every((i) => i >= 0 && i * 3 < mesh.positions.length));
  }
});

test('escorts clear their bays and each other throughout launch and recall', () => {
  const { positions } = escortHull();
  const points = [];
  for (let j = 0; j < positions.length; j += 3) points.push(Vector3.FromArray(positions, j));
  // Recall traverses the same poses in reverse. Project both wings of each
  // escort into the carrier's coordinates, including bank in the turn.
  for (let frame = 0; frame <= 256; frame++) {
    for (const side of [-1, 1]) {
      let aftLimit = Infinity;
      for (let i = 0; i < 3; i++) {
        const pose = escortPose(side, i, frame / 256);
        const matrix = Matrix.RotationYawPitchRoll(pose.yaw, 0, pose.bank);
        matrix.setTranslationFromFloats(pose.x, pose.y, pose.z);
        let tail = Infinity;
        for (const pt of points) {
          const { x, y, z } = Vector3.TransformCoordinates(pt, matrix);
          assert.ok(z < aftLimit, 'separate flight paths');
          tail = Math.min(tail, z);
          if (Math.abs(x) < beam(z) * 1.076) {
            assert.ok(z > -2.444 && z < -1.358, 'bay bulkheads');
            assert.ok(y > -0.132 && y < 0.042, 'bay floor and ceiling');
            assert.ok(Math.abs(x) > beam(z) * 0.744, 'bay back wall');
          }
        }
        aftLimit = tail;
      }
    }
  }
});
