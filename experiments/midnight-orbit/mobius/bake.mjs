// Bake soft contact shadows into one byte per vertex. This only runs when
// building the ship. Sample both sides of the sculpt, since its patches
// include inward-wound surfaces and the shell folds over itself.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { torso, head, eyes, plates, scute, headPosition, headAngles, headScale } from './sculpt.js';

function exposure(parts) {
  const count = parts.reduce((n, [, g]) => n + g.positions.length / 3, 0);
  const xyz = new Float32Array(count * 3),
    normals = new Float32Array(count * 3);
  const X = new Float32Array(count),
    Y = new Float32Array(count),
    Z = new Float32Array(count);
  const lit = new Float32Array(count),
    total = new Float32Array(count);
  const indices = new Uint32Array(parts.reduce((n, [, g]) => n + g.indices.length, 0));
  let first = 0,
    index = 0;
  const p = Vector3.Zero();
  for (const [, g, m] of parts) {
    for (let i = 0; i < g.positions.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(
        g.positions[i],
        g.positions[i + 1],
        g.positions[i + 2],
        m,
        p,
      );
      p.toArray(xyz, first * 3 + i);
      Vector3.TransformNormalFromFloatsToRef(g.normals[i], g.normals[i + 1], g.normals[i + 2], m, p);
      p.normalize().toArray(normals, first * 3 + i);
    }
    for (const j of g.indices) indices[index++] = first + j;
    first += g.positions.length / 3;
  }
  const size = 640,
    depth = new Float32Array(size * size),
    samples = 96;
  for (let k = 0; k < samples; k++) {
    // Fibonacci sphere of orthographic depth maps, centred on the torso.
    const y = ((k + 0.5) * 2) / samples - 1,
      r = Math.sqrt(1 - y * y),
      c = Math.cos(k * 2.39996323),
      s = Math.sin(k * 2.39996323);
    depth.fill(-Infinity);
    for (let j = 0; j < count; j++) {
      const a = xyz[3 * j] - 0.1,
        b = xyz[3 * j + 1] - 0.84,
        d = xyz[3 * j + 2],
        h = a * c + d * s;
      X[j] = (a * s - d * c) * size * 0.32 + size * 0.5;
      Y[j] = (b * r - h * y) * size * 0.32 + size * 0.5;
      Z[j] = h * r + b * y;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        d = indices[i + 2];
      const dx = X[b] - X[a],
        dy = Y[b] - Y[a],
        ex = X[d] - X[a],
        ey = Y[d] - Y[a],
        det = dx * ey - dy * ex;
      if (Math.abs(det) < 0.0001) continue;
      const left = Math.ceil(Math.min(X[a], X[b], X[d])),
        right = Math.max(X[a], X[b], X[d]);
      const bottom = Math.ceil(Math.min(Y[a], Y[b], Y[d])),
        top = Math.max(Y[a], Y[b], Y[d]);
      for (let v = bottom; v <= top; v++)
        for (let u = left; u <= right; u++) {
          const l = ((u - X[a]) * ey - (v - Y[a]) * ex) / det,
            h = (dx * (v - Y[a]) - dy * (u - X[a])) / det;
          if (l < 0 || h < 0 || l + h > 1) continue;
          const z = Z[a] + l * (Z[b] - Z[a]) + h * (Z[d] - Z[a]);
          if (z > depth[u + size * v]) depth[u + size * v] = z;
        }
    }
    for (let j = 0; j < count; j++) {
      const w = Math.abs((normals[j * 3] * c + normals[j * 3 + 2] * s) * r + normals[j * 3 + 1] * y);
      total[j] += w;
      const obstruction = depth[Math.round(X[j]) + size * Math.round(Y[j])] - Z[j];
      if (obstruction < 0.004 + 0.003 / (w + 0.06)) lit[j] += w;
    }
  }
  const result = {};
  first = 0;
  for (const [name, g] of parts) {
    const n = g.positions.length / 3;
    const values = new Float32Array(n),
      smooth = new Float32Array(n),
      neighbors = new Uint16Array(n);
    for (let j = 0; j < n; j++) values[j] = Math.min(1, (2 * lit[first + j]) / (total[first + j] || 1));
    for (let i = 0; i < g.indices.length; i += 3) {
      const a = g.indices[i],
        b = g.indices[i + 1],
        c = g.indices[i + 2];
      const sum = values[a] + values[b] + values[c];
      smooth[a] += sum;
      smooth[b] += sum;
      smooth[c] += sum;
      neighbors[a] += 3;
      neighbors[b] += 3;
      neighbors[c] += 3;
    }
    result[name] = Buffer.from(
      values.map((v, j) => 255 * (0.43 * v + (0.57 * smooth[j]) / neighbors[j])),
    ).toString('base64');
    first += n;
  }
  return result;
}
export function bake() {
  const orientation = ([x, y, z], [pitch, yaw, roll], scale = 1) =>
    Matrix.Scaling(scale, scale, scale)
      .multiply(Matrix.RotationYawPitchRoll(yaw, pitch, roll))
      .setTranslationFromFloats(x, y, z);
  const skull = orientation(headPosition, headAngles, headScale);
  const data = exposure([
    ['Foldwalker', torso(), Matrix.Identity()],
    ['Oni', head(), skull],
    ['Gaze', eyes(), skull],
    ...plates.map((plate, i) => [
      'Fold ' + i,
      scute(plate),
      Matrix.Translation(...plate.center.asArray()),
    ]),
  ]);
  mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
  writeFileSync(
    new URL('../dist/foldwalker-light.js', import.meta.url),
    'export default ' + JSON.stringify(data),
  );
}
