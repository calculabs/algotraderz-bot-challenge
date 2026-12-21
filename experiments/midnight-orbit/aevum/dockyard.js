import { flightGrid } from '../flight-grid.mjs';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

export const v = (x, y, z) => new Vector3(x, y, z);
export const { sin, cos, PI } = Math;
export const tau = 2 * PI;
export const mix = (a, b, t) => a + (b - a) * t;
export const up = (p, h) => v(p.x, p.y + h, p.z);
export const lerp = Vector3.Lerp;
export const pearl = 0,
  gold = 1,
  bronze = 2,
  onyx = 3,
  city = 4,
  tower = 5,
  transit = 6,
  light = 7,
  roof = 8;

// Cubic interpolation through designer-specified keel and deck stations.
export function spline(rows, t) {
  const i = Math.floor(t),
    f = t - i;
  const at = (j) => rows[Math.min(rows.length - 1, Math.max(0, i + j))];
  const a = at(-1),
    b = at(0),
    c = at(1),
    d = at(2);
  return b.map(
    (n, k) =>
      n +
      0.5 *
        f *
        (c[k] -
          a[k] +
          f * (2 * a[k] - 5 * n + 4 * c[k] - d[k] + f * (3 * (n - c[k]) + d[k] - a[k]))),
  );
}

// Batch the entire stationary city into one opaque mesh. UV.x selects a
// finish and UV.y carries local depth, height, or lamp temperature.
export function dockyard() {
  const positions = [],
    normals = [],
    uvs = [],
    indices = [],
    coarse = [],
    glows = [];
  let warp = (p) => p;
  function deform(fn) {
    warp = fn;
  }
  let seed = 5025;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  function point(p, n, m, f) {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uvs.push(m, f);
  }
  function join(k, stride) {
    indices.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
  }
  function sheet(m, n, w, fn, value = 0) {
    const start = positions.length / 3;
    flightGrid(coarse, start, n, w);
    const points = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: w + 1 }, (_, j) => warp(fn(i / n, j / w))),
    );
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= w; j++) {
        const row = points[i],
          p = row[j];
        const a = (points[i + 1] || row)[j].subtract((points[i - 1] || row)[j]);
        const b = (row[j + 1] || p).subtract(row[j - 1] || p);
        point(
          p,
          Vector3.Cross(a, b).normalize(),
          m,
          typeof value === 'function' ? value(i / n, j / w) : value,
        );
        if (i < n && j < w) join(start + i * (w + 1) + j, w + 1);
      }
  }
  function pipe(m, n, path, r, sides = 6, f = 0) {
    flightGrid(coarse, positions.length / 3, n, sides, true);
    let prev;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = warp(path(t));
      const axis = warp(path(Math.min(1, t + 1 / n)))
        .subtract(warp(path(Math.max(0, t - 1 / n))))
        .normalize();
      const u = Vector3.Cross(
        axis,
        prev ?? (Math.abs(axis.y) > 0.93 ? Vector3.Right() : Vector3.Up()),
      ).normalize();
      const b = Vector3.Cross(u, axis).normalize();
      prev = b;
      const size = typeof r === 'function' ? r(t) : r;
      for (let j = 0; j < sides; j++) {
        const angle = (tau * j) / sides;
        const norm = b.scale(cos(angle)).add(u.scale(sin(angle)));
        const k = positions.length / 3,
          next = j === sides - 1 ? k + 1 - sides : k + 1;
        point(p.add(norm.scale(size)), norm, m, typeof f === 'function' ? f(t) : f);
        if (i < n) indices.push(k, k + sides, next, next, k + sides, next + sides);
      }
    }
  }
  function glow(p, r, e = 1, kind = 0, age = 0) {
    glows.push({ p: warp(p), r, e, kind, age });
  }
  function finish() {
    const data = Object.assign(new VertexData(), {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: new Uint32Array(indices),
      flightIndices: new Uint32Array(coarse),
    });
    return { data, glows };
  }
  return { rand, sheet, pipe, glow, finish, deform };
}
