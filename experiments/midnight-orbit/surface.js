import { flightGrid } from './flight-grid.mjs';
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';

const { sin, cos, abs, max, min } = Math;
const tau = 2 * Math.PI;

// Cubic interpolation of cross sections. Uniform section indices let us
// pack control loops into the tight radii at the extremities.
export function curve(knots, t) {
  const s = min(knots.length - 1, max(t, 0) * (knots.length - 1));
  const i = min(knots.length - 2, Math.floor(s)),
    f = s - i;
  const a = knots[max(0, i - 1)],
    b = knots[i],
    c = knots[i + 1],
    d = knots[min(i + 2, knots.length - 1)];
  return b.map(
    (x, j) =>
      x +
      0.5 *
        f *
        (c[j] - a[j] + f * (2 * a[j] - 5 * x + 4 * c[j] - d[j] + f * (3 * (x - c[j]) + d[j] - a[j]))),
  );
}

export function surface({ flight = false } = {}) {
  const positions = [],
    normals = [],
    indices = [],
    coarse = [],
    uvs = [];
  // Rectangular patches share smooth vertex normals, including the radial seam.
  function grid(id, n, m, fn, wrap = false) {
    const start = positions.length / 3;
    if (flight) flightGrid(coarse, start, n, m);
    const pts = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: m + 1 }, (_, j) => fn(i / n, j / m)),
    );
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const p = pts[i][j];
        const a = pts[min(n, i + 1)][j].subtract(pts[max(i - 1, 0)][j]);
        const b = pts[i][j === m && wrap ? 1 : min(m, j + 1)].subtract(
          pts[i][j === 0 && wrap ? m - 1 : max(0, j - 1)],
        );
        const normal = V.Cross(a, b).normalize();
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(id, 0);
        if (i < n && j < m) {
          const k = start + i * (m + 1) + j,
            h = k + m + 1;
          indices.push(k, h, k + 1, k + 1, h, h + 1);
        }
      }
  }
  function tube(id, n, r, path, steps = 6) {
    const pts = Array.from({ length: n + 1 }, (_, i) => path(i / n));
    let up = V.Up();
    const rings = pts.map((p, i) => {
      const tangent = pts[min(n, i + 1)].subtract(pts[max(i - 1, 0)]).normalize();
      if (abs(V.Dot(tangent, up)) > 0.99) up = V.Right();
      const side = V.Cross(up, tangent).normalize();
      up = V.Cross(tangent, side).normalize();
      return [p, up, side];
    });
    grid(
      id,
      n,
      steps,
      (t, f) => {
        const [p, a, b] = rings[Math.round(t * n)];
        const radius = typeof r === 'number' ? r : r(t);
        return p.add(a.scale(radius * cos(tau * f))).add(b.scale(radius * sin(tau * f)));
      },
      true,
    );
  }
  return {
    grid,
    tube,
    finish: () =>
      Object.assign(new VertexData(), {
        positions: new Float32Array(positions),
        normals: new Float32Array(normals),
        indices: positions.length / 3 < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
        uvs: new Float32Array(uvs),
        flightIndices: flight ? new Uint32Array(coarse) : undefined,
      }),
  };
}
