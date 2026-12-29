import test from 'node:test';
import assert from 'node:assert/strict';
import { viewerPose } from './viewer-pose.mjs';
import { build as snailboat } from './snailboat/hull.js';
import { build } from './break-wav/hull.js';

test('Snailboat enters the showcase facing right with the shell behind the face', () => {
  assert.deepEqual(viewerPose(snailboat(), true), { yaw: 1.106, pitch: 0.106, mirrorX: true });
});

test('both sides of a new ship land bow-right, preserving pitch and the visible side', () => {
  for (const yaw of [0.38, 1.2, Math.PI / 2]) {
    const right = viewerPose({ previewPose: { yaw, pitch: 0.4 } }, true);
    const left = viewerPose({ previewPose: { yaw: -yaw, pitch: 0.4 } }, true);
    assert.deepEqual(right, { yaw, pitch: 0.4, mirrorX: false });
    assert.deepEqual(left, { ...right, mirrorX: true });
  }
});

test('default, head-on, rear and invalid poses always resolve to a right-facing angle', () => {
  const standard = viewerPose({}, true);
  assert.ok(standard.yaw > 0 && standard.yaw < Math.PI / 2);
  for (const yaw of [0, Math.PI, -Math.PI, Infinity, NaN, undefined]) {
    assert.deepEqual(viewerPose({ previewPose: { yaw } }, true), standard);
  }
  assert.equal(viewerPose({ previewPose: { yaw: -1 } }, true).pitch, standard.pitch);
});

test('BREAK.WAV keeps the wave behind the rider without changing the editor or cached hull', () => {
  const model = build();
  const pose = viewerPose(model, true);
  assert.deepEqual(pose, { yaw: 1.058, pitch: 0.197, mirrorX: true });
  assert.deepEqual(viewerPose(model, false), { yaw: -0.78, pitch: 0.61, mirrorX: false });
  assert.deepEqual(viewerPose(model, true), pose);
  assert.equal(model.previewPose.yaw, -1.058);
});
