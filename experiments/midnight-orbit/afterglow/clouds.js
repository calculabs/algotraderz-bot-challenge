import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { sweep } from './hull.js';

const { min, max, round, sin, PI, sqrt, exp } = Math;
// Cubic cells. The origin sits a little forward of centre to leave room for cirrus.
export const size = [224, 64, 304];
const [W, H, D] = size,
  rate = 38,
  origin = [W / 2, 26, 216];
const saturate = (x) => max(0, min(1, x));

export function bakeClouds() {
  let seed = 365;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const volume = new Float32Array(W * H * D);
  // Compress the cloud tops near the bow, easing back to their full height
  // at the nozzles. Bake this before lighting so the shadows follow the wisps.
  const fore = Array.from({ length: D }, (_, k) => {
    const t = saturate(((k - origin[2]) / rate + 0.98) / 1.97);
    return t * t * (3 - 2 * t);
  });
  // Union of ellipsoids, positive inside. Erode the edges with turbulence below.
  function puff(x, y, z, rx, ry, rz, weight = 1) {
    const u = x * rate + origin[0],
      v = y * rate + origin[1],
      w = z * rate + origin[2];
    const a = rate * rx,
      b = rate * ry,
      c = rate * rz;
    for (let k = max(0, round(w - c)); k <= min(D - 1, w + c); k++) {
      const dz = ((k - w) / c) ** 2;
      const height = 1 - 0.69 * fore[k];
      const bottom = v - b - max(0, v - b - origin[1]) * (1 - height);
      const top = v + b - max(0, v + b - origin[1]) * (1 - height);
      for (let j = max(0, round(bottom)); j <= min(H - 1, top); j++) {
        const sourceY = j + max(0, j - origin[1]) * (1 / height - 1);
        const dy = dz + ((sourceY - v) / b) ** 2;
        if (dy >= 1) continue;
        const start = (k * H + j) * W;
        for (let i = max(0, round(u - a)); i <= min(W - 1, u + a); i++) {
          const d = (1 - dy - ((i - u) / a) ** 2) * weight;
          if (d > volume[start + i]) volume[start + i] = d;
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    // Build a swept bank of cumulus with scalloped edges and smaller rising turrets.
    for (let i = 0; i <= 23; i++) {
      const t = i / 24,
        [x, y, z] = sweep(t);
      const r = (0.156 + 0.312 * sin(t * PI) ** 0.74) * (1 - t ** 4);
      const h = r * (0.54 + 0.38 * random());
      puff(s * x, y + 0.034, z - r * 1.23, r * 0.91, r * 0.62, r * 1.76);
      puff(s * x, y + h * 0.47, z - r * 1.12, r * 0.72, h, r * 1.03);
      for (let j = 0; j < 18; j++) {
        const a = random() * 2 * PI,
          f = random(),
          b = r * (0.12 + 0.33 * random());
        puff(
          s * (x + 0.6 * r * Math.cos(a) * f),
          y + h * (0.2 + random() * 0.99),
          z - r * (1.12 + 0.94 * sin(a) * f),
          b,
          b,
          b * 1.21,
        );
      }
    }
    // An elongated coma around the edge and a thin tail flowing back from each peak.
    for (let j = 0; j < 11; j++) {
      const base = 0.51 + 0.138 * j;
      const lift = 0.13 * sin(1.81 * j),
        phase = random() * PI;
      for (let i = 0; i < 80; i++) {
        const t = i / 80,
          r = (1 - t) ** 0.81;
        const x = base + 0.26 * t + 0.092 * sin(5 * t + phase);
        const y = lift + 0.085 * sin(t * 7 + phase) + 0.18 * t * t + (j - 5) * 0.021;
        const z = 0.63 - 0.52 * base - t * (5.38 - 0.255 * j);
        puff(s * x, y, z, 0.236 * r + 0.021, 0.14 * r + 0.023, 0.56, 0.86 - 0.58 * t);
        puff(
          s * x,
          y + 0.237 * r,
          z - 0.21,
          0.13 * r + 0.03,
          0.054 * r + 0.009,
          0.48,
          0.55 - 0.28 * t,
        );
      }
    }
    for (let i = 0; i < 66; i++) {
      const t = i / 66,
        [x, y, z] = sweep(t),
        r = 1 - t ** 4;
      puff(s * x, y + 0.056 * r, z - 0.21 * r, 0.177 * r, 0.125 * r, 0.255 * r, 0.91);
      puff(s * (x - 0.09), y - 0.09 * r, z - 0.37 * r, 0.22 * r, 0.155 * r, 0.52 * r, 0.81);
    }
    // Wisps extending from the bright edges of the wake.
    for (let i = 0; i < 54; i++) {
      const t = i / 54;
      puff(
        s * (1.02 + 0.74 * t),
        0.26 + 0.16 * sin(4 * t) + 0.09 * t,
        -0.14 - 2.42 * t,
        0.25,
        0.083,
        0.38,
        0.6 - 0.34 * t,
      );
    }
  }
  const field = Float32Array.from({ length: 64 ** 3 }, () => random() - 0.5);
  function noise(x, y, z) {
    const a = x | 0,
      b = y | 0,
      c = z | 0;
    const i = a & 63,
      j = b & 63,
      k = c & 63,
      ii = (a + 1) & 63,
      jj = (b + 1) & 63,
      kk = (c + 1) & 63;
    const u = x - a,
      v = y - b,
      w = z - c;
    const p = k * 4096 + j * 64,
      q = k * 4096 + jj * 64,
      r = kk * 4096 + j * 64,
      s = kk * 4096 + jj * 64;
    return (
      (1 - w) *
        ((1 - v) * ((1 - u) * field[p + i] + u * field[p + ii]) +
          v * ((1 - u) * field[q + i] + u * field[q + ii])) +
      w *
        ((1 - v) * ((1 - u) * field[r + i] + u * field[r + ii]) +
          v * ((1 - u) * field[s + i] + u * field[s + ii]))
    );
  }
  for (let k = 0, n = 0; k < D; k++)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++, n++) {
        if (!volume[n]) continue;
        let f = 0.086,
          density = volume[n] - 0.24;
        const wake = saturate(((origin[2] - k) / rate) * 0.56);
        for (let amp = 0.845; amp > 0.078; amp *= 0.61) {
          density += amp * noise(i * f, j * f, (k + (origin[2] - k) * 0.45 * wake) * f);
          f *= 2.07;
        }
        // Carve out the canopy and the exhaust tunnels.
        const x = Math.abs(i - origin[0]) / rate,
          z = (k - origin[2]) / rate,
          y = (j - origin[1]) / rate;
        const keel = saturate(
          5 *
            (x - 0.31 + 0.25 * max(0, -z) - 0.073 * z + 0.09 * noise(i * 0.11, j * 0.17, k * 0.12)),
        );
        const jet = z > -0.55 ? 1 : saturate((sqrt((x - 0.7) ** 2 + y * y) - 0.15) * 6);
        const leading = saturate(
          4 *
            (1.55 -
              0.92 * x -
              0.62 * max(0, x - 1.65) -
              z +
              0.18 * noise(i * 0.13, j * 0.12, k * 0.14)),
        );
        const tail = Math.exp(1.32 * min(0, z + 0.54));
        volume[n] = saturate(density * 2.08) * keel * jet * leading * tail * (1 - 0.52 * fore[k]);
      }
  // Integrate the optical depth from a low sun over each shoulder. Store
  // density and direct illumination, so flight only needs a texture lookup.
  const bytes = new Uint8Array(volume.length * 2);
  const bounds = size.map((n) => Array.from({ length: n }, () => [Infinity, Infinity, -1, -1]));
  const shadow = new Float32Array(W * D);
  for (let j = H - 1; j >= 0; j--)
    for (let k = D - 1; k >= 0; k--) {
      for (let i = 0; i < W; i++) {
        const x = i < W / 2 ? i : W - 1 - (i - W / 2);
        const n = (k * H + j) * W + x,
          m = k * W + x;
        const step = x < W / 2 ? 1 : -1;
        const depth = 0.22 * shadow[m] + 0.5 * shadow[m + step] + 0.28 * shadow[m + 2 * step];
        shadow[m] = depth + volume[n];
        if (!volume[n]) continue;
        bytes[2 * n] = round(255 * volume[n]);
        bytes[2 * n + 1] = round(255 * exp(-0.341 * depth));
        const ijk = [x, j, k];
        for (let a = 0; a < 3; a++) {
          const b = bounds[a][ijk[a]],
            u = ijk[(a + 1) % 3],
            v = ijk[(a + 2) % 3];
          b[0] = min(b[0], u);
          b[1] = min(b[1], v);
          b[2] = max(b[2], u);
          b[3] = max(b[3], v);
        }
      }
    }
  // The shader can pull mist from seven cells away. Expand occupied ranges
  // on all three axes so a crest crossing a slice never gets clipped.
  const reach = 8;
  const padded = bounds.map((rows) =>
    rows.map((_, i) => {
      const range = [Infinity, Infinity, -1, -1];
      for (let j = max(0, i - reach); j <= min(rows.length - 1, i + reach); j++) {
        const [l, b, r, h] = rows[j];
        if (r < 0) continue;
        range[0] = min(range[0], l - reach);
        range[1] = min(range[1], b - reach);
        range[2] = max(range[2], r + reach);
        range[3] = max(range[3], h + reach);
      }
      return range;
    }),
  );
  // Draw occupied sections back to front on the axis nearest the view.
  // Depth testing each slice lets the canopy and the jets pierce the mist.
  function sections(axis, reverse) {
    const positions = [],
      indices = [];
    for (let n = 0; n < size[axis]; n++) {
      const i = reverse ? size[axis] - 1 - n : n;
      const [l, b, r, h] = padded[axis][i];
      if (r < 0) continue;
      const base = positions.length / 3;
      for (const [u, v] of [
        [l, b],
        [r, b],
        [r, h],
        [l, h],
      ]) {
        const xyz = [];
        xyz[axis] = i;
        xyz[(axis + 1) % 3] = u;
        xyz[(axis + 2) % 3] = v;
        positions.push(...xyz.map((x, j) => (x - origin[j]) / rate));
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return Object.assign(new VertexData(), { positions, indices });
  }
  const slices = Array.from({ length: 6 }, (_, i) => sections(i >> 1, i % 2));
  return { bytes, slices, origin, rate };
}
