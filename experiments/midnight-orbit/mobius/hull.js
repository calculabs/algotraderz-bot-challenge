const { sin, cos, PI } = Math;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A section of the upper skin from crown to chine. The folded lip
// overhangs a recessed gallery. Mirror it under the keel and across the beam.
const profile = [];
for (let i = 0; i <= 20; i++) {
  const r = (0.906 * i) / 20;
  profile.push([r, 1 - 0.56 * r * r - 0.1 * r ** 4, r]);
}
profile.push(
  [0.945, 0.444, 0.935],
  [0.979, 0.417, 0.949],
  [0.997, 0.388, 0.96],
  [1, 0.36, 0.967],
  [0.992, 0.34, 0.974],
  [0.97, 0.32, 0.98],
  [0.966, 0.302, 0.983],
  [0.966, 0, 1],
);
const edge = profile.length - 1;
for (let i = edge - 1; i >= 0; i--) {
  const [r, h, v] = profile[i];
  profile.push([r, -h, v]);
}
for (let i = edge * 2 - 1; i > 0; i--) {
  const [r, h, v] = profile[i];
  profile.push([-r, h, -v]);
}
export const stride = profile.length;
export const steps = 192;
const wing = (steps + 1) * stride;

// Both halves run bow to stern. At the back the two sections meet with
// opposite frames, so the outer lip continues into the other inner lip.
function section(t, side) {
  const u = Math.min(1, t / 0.72);
  const a = (Math.max(0, (t - 0.72) / 0.28) * PI) / 2;
  const s = sin(a);
  const z = 5.9 - 8.1 * u;
  const outer = 2.57 * sin((u * PI) / 2) * (0.72 + 0.28 * smooth(0, 1, u)) * cos(a);
  const inner = 1.56 * smooth(0.3, 0.72, t) ** 0.25 * cos(a);
  const x = (inner + outer) / 2;
  const dx = (outer - inner) / 2;
  const dz = -1.04 * smooth(0.61, 1, t);
  const width = Math.hypot(dx, dz) || 0.0001;
  const weld = 1 - smooth(0.255, 0.394, t);
  const y = -0.18 + 0.3 * sin(PI * u) ** 2 + 0.76 * smooth(0.53, 1, t);
  const height = (0.32 + 0.056 * cos(2 * PI * t)) * sin(Math.min(1, u * 3.4) * PI * 0.5);
  const roll =
    0.14 * smooth(0.31, 0.56, t) * (1 - smooth(0.6, 0.93, t)) -
    ((side * PI) / 2) * smooth(0.54, 1, t);
  return {
    t,
    side,
    x,
    y,
    z: z - 2.18 * s,
    dx: dx / width,
    dz: dz / width,
    width,
    weld,
    height,
    roll,
  };
}

export function ribbon() {
  const positions = new Float32Array(wing * 6);
  const normals = new Float32Array(positions.length);
  const uvs = new Float32Array(wing * 4);
  const uvs2 = new Float32Array(wing * 4);
  const indices = new Uint16Array(2 * steps * stride * 6);
  let stationIndex = 0;
  let cursor = 0;
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const start = stationIndex++ * stride;
      const station = section(t, side);
      const { width, height, weld, x, y, z, dx, dz, roll } = station;
      const c = cos(roll), s = sin(roll);
      for (let j = 0; j < stride; j++) {
        const k = start + j;
        const [r, h] = profile[j];
        // The two inboard edges merge into a single tapered prow.
        const across = Math.fround(
          width * (r + weld * (Math.max(-1, r / 0.966) - r) * (1 - smooth(-0.966, 0, r))),
        );
        const blend = weld * (1 - smooth(0.52, 0.96, r));
        const bow = 1.09 - 0.18 * (r + 1) ** 2;
        // Flush panes under the overhang of the front bridge.
        const throat = (profile[j][2] + 1) * 0.52;
        const visor = ((t - 0.142 - 0.091 * throat ** 2) / 0.045) ** 2 + throat ** 3.5 * 1.52;
        const recess = h > 0 ? 1 - smooth(0.58, 1.19, visor) : 0;
        const high = Math.fround(height * (h + blend * (Math.sign(h) * bow - h) - 0.16 * recess));
        const radial = across * c - high * s;
        positions[k * 3] = side * (x + radial * dx);
        positions[k * 3 + 1] = y + across * s + high * c;
        positions[k * 3 + 2] = z + radial * dz;
        const v = profile[j][2];
        uvs[k * 2] = side * t;
        uvs[k * 2 + 1] = v;
        uvs2[k * 2] = Math.sign(h);
        if (i === steps) continue;
        const l = start + ((j + 1) % stride);
        indices[cursor++] = k;
        indices[cursor++] = l;
        indices[cursor++] = l + stride;
        indices[cursor++] = k;
        indices[cursor++] = l + stride;
        indices[cursor++] = k + stride;
      }
    }
  }

  // Transport smooth normals along the actual bent surfaces. At the seam
  // sample the previous station of the opposite half, rotated 180 degrees.
  for (let k = 0; k < positions.length / 3; k++) {
    const j = k % stride,
      i = Math.floor((k % wing) / stride);
    const prev = (k + (j === 0 ? stride - 1 : -1)) * 3;
    const next = (k + (j === stride - 1 ? 1 - stride : 1)) * 3;
    const a = (i === 0 ? k : k - stride) * 3;
    const b =
      (i === steps
        ? (k < wing ? wing : 0) + (steps - 1) * stride + ((j + stride / 2) % stride)
        : k + stride) * 3;
    const x = positions[next] - positions[prev];
    const y = positions[next + 1] - positions[prev + 1];
    const z = positions[next + 2] - positions[prev + 2];
    const dx = positions[b] - positions[a],
      dy = positions[b + 1] - positions[a + 1],
      dz = positions[b + 2] - positions[a + 2];
    const nx = y * dz - z * dy,
      ny = z * dx - x * dz,
      nz = x * dy - y * dx;
    const inv = (k < wing ? 1 : -1) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    normals[3 * k] = nx * inv;
    normals[3 * k + 1] = ny * inv;
    normals[3 * k + 2] = nz * inv;
  }
  return { positions, normals, uvs, uvs2, indices };
}
