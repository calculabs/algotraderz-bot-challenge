import {
  dockyard,
  v,
  sin,
  cos,
  PI,
  tau,
  mix,
  up,
  lerp,
  spline,
  pearl,
  gold,
  bronze,
  onyx,
  city,
  tower,
  transit,
  light,
  roof,
} from './dockyard.js';

// One continuous half of the mantle, paired edges in plan followed by
// outer and inner sheer heights and the depth of the inhabited decks.
const stations = [
  [0, 8.8, 0, 8.8, -0.94, -0.94, 0],
  [0.41, 7.36, 0, 7.36, -0.6, -0.53, 0.22],
  [0.85, 5.95, 0, 5.94, -0.22, -0.06, 0.51],
  [1.2, 4.95, 0, 4.85, 0.01, 0.28, 0.83],
  [1.46, 3.92, 0, 3.78, 0.16, 0.52, 1.04],
  [1.98, 2.95, 0.42, 3.11, 0.25, 0.46, 1.24],
  [2.96, 2.31, 1.49, 2.85, 0.36, 0.46, 1.33],
  [4.29, 1.91, 2.52, 2.13, 0.46, 0.52, 1.23],
  [5.59, 1.31, 3.11, 1.24, 0.52, 0.57, 0.93],
  [6.52, 0.41, 3.38, 0.31, 0.59, 0.54, 0.59],
  [6.9, -0.44, 3.4, -0.43, 0.55, 0.5, 0.32],
  [6.79, -1.21, 3.28, -1.03, 0.54, 0.5, 0.19],
  [6.42, -2.01, 3.09, -1.43, 0.55, 0.51, 0.11],
  [5.83, -1.94, 2.89, -1.73, 0.54, 0.51, 0.26],
  [5.18, -1.97, 2.56, -2.14, 0.51, 0.52, 0.43],
  [4.19, -2.26, 2.14, -2.51, 0.45, 0.52, 0.74],
  [2.62, -3.14, 1.54, -2.87, 0.41, 0.49, 0.93],
  [1.22, -3.84, 0.76, -3.12, 0.52, 0.53, 1.06],
  [0, -4.02, 0, -3.19, 0.68, 0.59, 1.12],
];
const end = stations.length - 1;
const clamp = (x) => Math.min(1, Math.max(0, x));

const arc = (a, r, y) => v(r * sin(a), y, r * cos(a));
const span = (a, b, fn) => (t, u) => fn(mix(a, b, t), u);
// Vertical glass facades end in broad roofs. Taller buildings step back at
// a terrace, with a few domed observatories overlooking each neighbourhood.
function building(b, p, h, radius, landmark = false) {
  const k = b.rand();
  const r = Math.max(radius, h * 0.137);
  const high = h > 0.22;
  const dome = landmark && high;
  const sides = dome ? 12 : k < 0.42 ? 4 : 8;
  const angle = sides === 4 ? PI / 4 : 0;
  const rise = dome ? Math.min(0.53 * r, 0.18 * h) : 0.004;
  const top = h - rise;
  const setback = high && !dome;
  const footprint = (t, size, y) => p.add(arc(t * tau + angle, size, y));
  const wall = (base, end, width) =>
    b.sheet(
      tower,
      sides,
      1,
      (t, u) => footprint(t, width, mix(base, end, u)),
      (_, u) => mix(base, end, u) + Math.floor(k * 8) * 2,
    );
  const terrace = (y, width, inner) => {
    b.sheet(onyx, sides, 1, (t, u) => footprint(t, mix(width, inner, u), y));
    b.sheet(gold, sides, 1, (t, u) => footprint(t, width, y - u * 0.009));
  };
  const crown = setback ? 0.72 * r : r;
  if (setback) {
    const step = (0.48 + 0.32 * k) * top;
    wall(0, step, r);
    terrace(step, 1.07 * r, crown);
    wall(step, top, crown);
  } else wall(0, top, r);
  if (dome) {
    terrace(top, 1.07 * r, 0.92 * r);
    b.sheet(roof, sides, 5, (t, u) =>
      footprint(t, 0.92 * r * cos((u * PI) / 2), top + rise * sin((u * PI) / 2)),
    );
    b.glow(up(p, top), r * 2.3, 0.39);
  } else {
    terrace(top, 1.05 * crown, 0);
    if (high) {
      b.sheet(gold, sides, 1, (t, u) => footprint(t, crown * (0.74 - 0.19 * u), top + 0.002));
    }
  }
}
// Bend the entire wing volume as one, including its lower floors and trim.
function curl(p) {
  const x = Math.abs(p.x);
  const q = Math.max(0, (x - 4.9) / 1.6);
  const k = Math.min(1, q * q) * Math.max(0, -p.z * 0.5) ** 2;
  return v(p.x - Math.sign(p.x) * 0.37 * k * k, p.y + 0.75 * k * k + 0.17 * q * q, p.z - 0.93 * k);
}
function mantle(b, side) {
  b.deform(curl);
  const profile = (t) => {
    const [x, z, i, j, y, k, d] = spline(stations, t);
    return { a: v(side * x, y, z), b: v(side * Math.max(0, i), k, j), d: Math.max(0, d) };
  };
  // The nacre parts over the city on the foredeck, then heals into one
  // continuous skin before curling up to the tips of the wings.
  function skin(t, u) {
    const { a, b, d } = profile(t);
    const vault =
      (0.036 + 0.156 * d) * sin(PI * u) * clamp(t) +
      0.057 * sin(PI * u * 2) * clamp((t - 4) * 0.36);
    return up(lerp(a, b, u), vault);
  }
  const slot = (t) =>
    0.34 *
    Math.pow(Math.max(0, sin((PI * (t - 1.38)) / 4.25)), 1.45) *
    (t > 1.38 && t < 5.63 ? 1 : 0);
  for (const half of [0, 1]) {
    const panel = (t, u) => skin(t, half ? mix(0.51 + slot(t), 1, u) : u * (0.51 - slot(t)));
    b.sheet(pearl, 288, 12, span(0, end, panel), (_, u) => (half ? u : 1 - u));
    const cut = (t) => panel(t, 1 - half);
    const lip = span(1.38, 5.63, cut);
    b.sheet(bronze, 72, 1, (t, u) => up(lip(t), -0.051 * u));
    b.pipe(gold, 72, lip, 0.009);
  }
  // Bridge the point where the two halves separate at the inner rim.
  b.sheet(
    pearl,
    28,
    5,
    span(4, 5.08, (t, u) => {
      const rim = skin(t, 1);
      return v(rim.x * u, rim.y - 0.068 * (1 - u) * clamp(t - 4), rim.z);
    }),
  );
  for (const [a, z] of [
    [0, end],
    [4.75, end],
  ]) {
    const inner = a > 0;
    const edge = (t) => skin(t, inner ? 1 : 0);
    const ledge = (t, f) => {
      const { d } = profile(t);
      return up(skin(t, inner ? 1 - f * 0.22 : f * 0.23), -d * f - 0.023 * f);
    };
    for (const [m, y, r] of [
      [gold, 0, 0.014],
      [bronze, -0.026, 0.019],
      [gold, -0.048, 0.005],
    ]) {
      b.pipe(
        m,
        252,
        span(a, z, (t) => up(edge(t), y * clamp(t))),
        (t) => r * clamp(t * 44),
      );
    }
    // Curved colonnades, widening at their springing points.
    for (let j = a; j < z - 0.01; ) {
      const next = Math.min(z, j + (inner ? 0.82 : j < 5 ? 0.84 : 0.69));
      const arch = (t, f) => {
        const u = mix(j, next, t);
        const drop = 0.034 + 0.94 * (1 - Math.pow(Math.max(0, sin(PI * t)), 0.19));
        return ledge(u, f * drop);
      };
      b.sheet(bronze, 32, 4, arch);
      b.pipe(gold, 32, (t) => arch(t, 1), 0.006);
      if (j > a && profile(j).d > 0.46) {
        b.pipe(
          onyx,
          14,
          (t) => ledge(j, 0.148 + 0.852 * t),
          (t) => 0.023 + 0.035 * (1 - sin(PI * t)),
          8,
        );
        b.pipe(gold, 16, (t) => up(ledge(j, 0.085 + 0.915 * t), 0.009), 0.008);
      }
      j = next;
    }
    if (!inner) {
      b.pipe(
        gold,
        96,
        span(6.7, 16.6, (t) => skin(t, 0.91)),
        0.005,
      );
      for (const t of [0.09, 1.27, 3.42, 6.21, 8.33, 10.56, 12, 15.65, 17.2]) {
        b.glow(edge(t), 0.48, 1.14, 0, t / 18);
      }
    }
  }
  // Recessed glass wall with discrete, lit floors; deep eaves and an
  // overhang leave space for the freestanding towers on the promenade.
  const floor = (t, u, f = 1) => {
    const { a, b, d } = profile(t);
    const inset = clamp(t / 2) * (0.09 + 0.095 * f);
    return up(lerp(a, b, mix(inset, 1 - inset, u)), -f * d);
  };
  for (const u of [0, 1]) {
    const from = u ? 4.4 : 0;
    const wall = (t, h) => floor(t, u ? 0.78 : 0.22, 0.12 + 0.88 * h);
    b.sheet(city, 216, 6, span(from, end, wall), (_, h) => h);
    for (const f of [0.55, 0.96]) {
      const balcony = (t, k) => floor(t, u ? 1 - k : k, f);
      b.sheet(
        onyx,
        216,
        3,
        span(from, end, (t, x) => balcony(t, 0.33 * x)),
      );
      b.pipe(
        gold,
        216,
        span(from, end, (t) => balcony(t, 0)),
        0.009,
      );
    }
    for (let j = 0; j < 245; j++) {
      const t = mix(from + 0.25, end, b.rand()),
        d = profile(t).d;
      if (d < 0.28) continue;
      const f = b.rand() > 0.33 ? 0.96 : 0.55;
      const p = floor(t, u ? 1 - b.rand() * 0.18 : b.rand() * 0.18, f);
      building(b, p, (0.054 + 0.263 * b.rand() ** 2) * d, 0.019 + 0.03 * b.rand());
      if (j % 4 === 0) b.glow(up(p, 0.025), 0.089, 0.34);
    }
  }
  b.sheet(
    onyx,
    216,
    12,
    span(0, end, (t, u) => up(floor(t, u), -0.15 * sin(PI * u) * profile(t).d)),
  );
  b.sheet(
    city,
    216,
    8,
    span(0, end, (t, u) => floor(t, u, 0.52)),
    (_, u) => u,
  );
  for (let j = 0; j < 81; j++) {
    const t = 1.75 + 3.51 * b.rand(),
      u = 0.51 + (b.rand() - 0.5) * slot(t) * 1.4;
    building(
      b,
      floor(t, u, 0.52),
      (0.14 + 0.43 * b.rand() ** 2) * profile(t).d * (1 - 0.6 * clamp((t - 4.33) * 1.5)),
      0.032 + 0.043 * b.rand(),
      j % 11 === 0,
    );
  }
  // Larger civic terraces anchor the axial districts.
  for (const [t, u, size] of [
    [3.16, 0.54, 0.72],
    [4.11, 0.51, 0.82],
    [4.72, 0.42, 0.41],
    [5.65, 0.01, 0.5],
    [7.05, 0.07, 0.46],
  ]) {
    const p = floor(t, u, u < 0.1 ? 0.96 : 0.52);
    district(b, p, size);
  }
  // Vertical transit lights in the flanks.
  for (const t of [2.95, 4.33, 5.36, 6.42, 7.63, 8.14, 15.84, 16.52]) {
    const path = (h) => floor(t, -0.018, h);
    b.sheet(
      transit,
      12,
      5,
      (h, u) => floor(t + (u - 0.5) * 0.069, -0.018, 0.135 + h * 0.81),
      (_, u) => u,
    );
    for (const f of [0.15, 0.94]) b.glow(path(f), 0.205, 0.9, 1);
  }
  // A pair of vaulted ports opens onto the flight lanes.
  const port = (t, r, depth) => {
    const w = 0.618 * r * cos(t * tau);
    return v(
      side * (3.18 + w),
      -0.434 + 0.232 * r * sin(t * tau),
      2.36 - 0.41 * w - 0.22 * w * w - depth,
    );
  };
  b.sheet(onyx, 72, 9, (t, u) => port(t, 1.32 - 0.28 * u, 0.18 * (1 - u)));
  b.sheet(bronze, 72, 5, (t, u) => port(t, 0.96, u * 0.102));
  b.sheet(
    city,
    72,
    8,
    (t, u) => port(t, u, 0.101),
    (_, u) => u,
  );
  for (let i = 0; i < 5; i++) {
    b.pipe(
      i === 0 ? gold : i === 4 ? light : bronze,
      72,
      (t) => port(t, 1.04 - 0.122 * i, 0.022 * i),
      i === 0 ? 0.022 : 0.01,
    );
  }
  // Nested decks and a thin illuminated threshold inside each port.
  for (let i = 0; i < 4; i++) {
    b.pipe(light, 50, (t) => port(t, 0.34 + i * 0.075, 0.095 - i * 0.011), 0.0045);
  }
  b.sheet(gold, 24, 1, (t, u) => port(0.5 + 0.5 * t, 0.28 + 0.31 * u, 0.084));
  b.glow(port(0, 0, -0.06), 0.66, 0.82);
  for (let i = -3; i <= 3; i++)
    b.glow(port(i < 0 ? 0.5 : 0, Math.abs(i) * 0.19, -0.035), 0.17, 0.63);
  // A crown of swept spires over the aft galleries.
  for (let i = 0; i < 3; i++) {
    const blade = (t, u) => {
      const x = 0.025 + i * 0.62;
      const span = (0.72 - 0.111 * i) * (1 - t) ** 1.62;
      return v(
        side * (x * (1 - 0.22 * t) + u * span),
        0.46 - 0.044 * i + (0.33 - 0.087 * i) * (t + t ** 3) + 0.117 * sin(PI * u) * (1 - t),
        -3.19 + i * 0.196 - t * (1.79 - 0.27 * i) - u * 0.42 * (1 - t),
      );
    };
    b.sheet(pearl, 42, 8, blade);
    b.sheet(bronze, 42, 8, (t, u) => up(blade(t, u), -0.16 * sin(u * PI) * (1 - t)));
    for (const u of [0, 1])
      b.pipe(
        gold,
        42,
        (t) => blade(t, u),
        (t) => 0.008 * (1 - t),
      );
  }
  // Secondary feather-like blades under the main sweep.
  for (let i = 0; i < 3; i++) {
    const fin = (t, u) => {
      const width = (1 - t ** 1.8) * (0.89 - 0.15 * i);
      return v(
        side * (3.04 + (3.39 - 0.61 * i) * t),
        -0.56 - 0.226 * i + 0.17 * t + 0.17 * t ** 6 + 0.08 * sin(u * PI) * (1 - t),
        1.38 - 0.085 * i + width * (u - 0.4) - 0.63 * t ** 2 - 0.52 * t ** 11,
      );
    };
    b.sheet(pearl, 48, 9, fin);
    for (const u of [0, 1])
      b.pipe(
        gold,
        48,
        (t) => fin(t, u),
        (t) => 0.009 * (1 - t),
      );
    b.sheet(onyx, 48, 8, (t, u) => up(fin(t, u), -0.12 * sin(PI * u) * (1 - t)));
  }
}
// Each neighbourhood sits on its own projecting, gold-edged terrace.
function district(b, p, h) {
  b.sheet(onyx, 28, 3, (t, u) => p.add(arc(t * tau, 0.229 * u, 0)));
  b.pipe(gold, 32, (t) => p.add(arc(t * tau, 0.222, 0)), 0.009);
  b.sheet(
    city,
    32,
    3,
    (t, u) => p.add(arc(t * tau, 0.224 * (1 - u), -0.109 * u)),
    (_, u) => u,
  );
  b.glow(p, 0.43, 0.57);
  // Alternate observatories and stepped towers among the lower blocks.
  building(b, p, h, 0.094, b.rand() < 0.36);
  const phase = b.rand() * tau;
  for (let i = 0; i < 7; i++) {
    const a = phase + (tau * i) / 7;
    const base = p.add(arc(a, 0.158, 0));
    const height = h * (0.22 + 0.51 * b.rand());
    building(b, base, height, 0.043 + 0.015 * b.rand(), i === 3);
    b.glow(up(base, 0.035), 0.19, 0.47);
  }
}
function metropolis(b) {
  b.deform((p) => p);
  // Ring of stacked boulevards inside the open centre.
  for (let tier = 0; tier < 3; tier++) {
    const y = -0.75 + tier * 0.36,
      r = 2.45 + 0.166 * tier;
    const place = (a, d, h) => arc(a, r + d, y + h);
    b.sheet(
      city,
      200,
      5,
      (t, u) => place(t * tau, 0.26, u * 0.39),
      (_, u) => u,
    );
    b.sheet(
      city,
      200,
      5,
      (t, u) => place(t * tau, u * 0.63, 0),
      (_, u) => u,
    );
    b.sheet(
      onyx,
      200,
      3,
      (t, u) => place(t * tau, u * 0.6, -0.051),
      (_, u) => u,
    );
    b.pipe(bronze, 200, (t) => place(t * tau, 0, -0.024), 0.03);
    b.pipe(gold, 200, (t) => place(t * tau, 0, 0), 0.009);
    for (let i = 0; i < 244; i++) {
      const a = (i * tau) / 244;
      const p = place(a, b.rand() * 0.24, 0);
      const h = 0.05 + b.rand() ** 2 * (tier === 2 ? 0.299 : 0.2);
      building(b, p, h, 0.022 + 0.025 * b.rand(), i % 13 === 0);
      if (i % 4 === 0) b.glow(p, 0.097, 0.28);
    }
  }
  for (let i = 0; i < 19; i++) {
    const a = (tau * i) / 19;
    district(b, arc(a, 2.76, -0.03), 0.285 + 0.21 * b.rand());
  }
  // A continuous elevated walkway dips between the district entrances.
  const walk = (t, offset = 0) => {
    const dip = 0.5 - 0.5 * cos(t * tau * 19);
    return arc(t * tau, 2.76 - 0.28 * dip, 0.16 - 0.046 * dip + offset);
  };
  b.pipe(onyx, 380, (t) => walk(t), 0.033, 8);
  b.pipe(gold, 380, (t) => walk(t, 0.031), 0.009);
  b.pipe(light, 380, (t) => walk(t, -0.033), 0.005);
  for (let i = 0; i < 42; i++) {
    const a = (tau * i) / 42;
    const arch = (t, f) => {
      const h = 1 - Math.pow(sin(PI * t), 0.24);
      return arc(a + (tau * t) / 42, 2.88 - 0.43 * f * h, 0.488 - 1.22 * h * f);
    };
    b.sheet(bronze, 24, 4, arch);
    b.pipe(gold, 24, (t) => arch(t, 1), 0.008);
    b.pipe(onyx, 10, (t) => arc(a, 2.88 - 0.43 * t, 0.49 - t * 1.24), 0.024);
  }
  b.sheet(pearl, 208, 8, (t, u) =>
    arc(
      t * tau,
      2.88 + 0.58 * u - 0.203 * Math.max(0, cos(t * tau)) ** 6 * u,
      0.49 + 0.05 * sin(PI * u) - 0.083 * u ** 3 - 0.057 * Math.max(0, cos(t * tau)) ** 9 * u,
    ),
  );
  b.pipe(gold, 208, (t) => arc(t * tau, 2.88, 0.49), 0.013);
  b.sheet(onyx, 180, 8, (t, u) => arc(t * tau, 2.45 + 0.94 * u, -0.77 - 0.23 * sin(PI * u)));
}
export function cityShip() {
  const b = dockyard();
  for (const s of [-1, 1]) mantle(b, s);
  metropolis(b);
  return b.finish();
}
