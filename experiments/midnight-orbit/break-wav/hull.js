import { dockyard, v, sin, cos, PI, tau, mix, spline } from '../aevum/dockyard.js';
import { rider } from './rider.js';

// Bow faces +Z. Each station sets depth, deck height, beam radius and draft.
const stations = [
  [4.65, 0.53, 0.009, 0.008],
  [4.26, 0.385, 0.195, 0.129],
  [3.55, 0.248, 0.41, 0.254],
  [2.59, 0.15, 0.614, 0.384],
  [1.56, 0.117, 0.715, 0.508],
  [0.32, 0.115, 0.815, 0.596],
  [-0.81, 0.13, 0.905, 0.721],
  [-1.85, 0.168, 1, 0.93],
  [-2.85, 0.248, 0.93, 0.914],
  [-3.51, 0.238, 0.7, 0.71],
  [-3.59, 0.16, 0.28, 0.42],
  [-3.62, -0.02, 0.015, 0.025],
];
const carbon = 0,
  ivory = 1,
  copper = 2,
  fire = 3,
  jade = 4,
  rubber = 5,
  alloy = 6,
  lagoon = 11;
function section(s, t, x, y) {
  const [z, h, r, d] = spline(stations, t * 11);
  return v(s * r * x, h - y * d, z);
}
function shell(b, s) {
  // Fold the rail around a carbon sandwich with a recessed traction pad.
  const lines = [
    [lagoon, 0, 0.015],
    [lagoon, 0.72, 0.014],
    [alloy, 0.786, -0.018],
    [copper, 0.799, -0.021],
    [ivory, 0.83, -0.018],
    [ivory, 0.963, 0.045],
    [ivory, 1, 0.115],
    [ivory, 0.994, 0.315],
    [copper, 0.975, 0.35],
    [carbon, 0.96, 0.365],
    [carbon, 0.946, 0.485],
    [carbon, 0.9, 0.61],
    [carbon, 0.778, 0.755],
    [copper, 0.662, 0.82],
    [jade, 0.642, 0.835],
    [jade, 0.39, 0.942],
    [alloy, 0.33, 0.965],
    [carbon, 0, 1],
  ];
  for (let j = 0; j < lines.length - 1; j++) {
    const [m, x, y] = lines[j],
      [, x1, y1] = lines[j + 1];
    b.sheet(
      m,
      96,
      3,
      (t, u) => section(s, t, mix(x, x1, u), mix(y, y1, u)),
      (t, u) => mix(y, y1, u),
    );
  }
  for (const [m, x, y, size] of [
    [fire, 0.98, 0.338, 0.009],
    [copper, 0.792, -0.022, 0.012],
    [copper, 0.669, 0.82, 0.013],
    [fire, 0.341, 0.966, 0.006],
  ]) {
    b.pipe(
      m,
      115,
      (t) => section(s, t, x, y),
      (t) => size * Math.min(1, 14 * t, 12 * (1 - t)),
    );
  }
  // Recessed resin inlay, continuous from the leading edge to the tail.
  b.pipe(
    copper,
    92,
    (t) => section(s, t, 0.706, 0.011),
    (t) => 0.009 * sin(t * PI),
  );
  const channel = (t, u) => {
    const z = 0.042 + t * 0.352;
    const edge = sin(t * PI) ** 1.1;
    const x = edge * (0.075 + 0.475 * u);
    return section(s, z, x, -0.008 - 0.119 * edge * sin(PI * u));
  };
  b.sheet(jade, 73, 18, channel);
  b.pipe(
    copper,
    68,
    (t) => channel(t, 0.96),
    (t) => 0.012 * sin(t * PI),
  );
  b.pipe(
    ivory,
    68,
    (t) => channel(t, 0.05),
    (t) => 0.018 * sin(t * PI),
  );
  const shoulder = (t, u) => {
    const bulge = sin(PI * t);
    const x = 0.704 - 0.59 * t + 0.21 * cos(PI * u) * bulge;
    return section(s, 0.604 + t * 0.275, x, -0.01 - 0.28 * bulge * sin(u * PI));
  };
  b.sheet(lagoon, 58, 18, shoulder);
  b.pipe(
    copper,
    65,
    (t) => shoulder(t, 0.48),
    (t) => 0.016 * sin(PI * t),
  );
  // Lower strake swoops down onto a thin, upturned hydrofoil.
  const rail = [
    [0.355, -0.184, 1.68, 0.025, 0.01],
    [0.59, -0.338, 0.85, 0.38, 0.125],
    [0.91, -0.54, 0.02, 0.48, 0.126],
    [1.22, -0.68, -0.67, 0.35, 0.14],
    [1.6, -1.05, -1.14, 0.24, 0.095],
    [2.04, -1.28, -1.42, 0.29, 0.088],
    [2.54, -1.36, -1.75, 0.32, 0.08],
    [2.94, -1.22, -2.25, 0.19, 0.046],
    [3.1, -0.96, -2.84, 0.001, 0.002],
  ];
  function blade(t, a) {
    const [x, y, z, w, d] = spline(rail, t * 8);
    return v(
      s * x,
      y + sin(a) * d + w * cos(a) * 0.16,
      z + w * cos(a) + (s < 0 ? 5.78 * t * t * (3 - 2 * t) : 0),
    );
  }
  for (const [from, to, m] of [
    [0, 0.32, ivory],
    [0.32, 0.42, copper],
    [0.42, 2.4, jade],
    [2.4, 2.55, copper],
    [2.55, 3.68, ivory],
    [3.68, 5.1, carbon],
    [5.1, tau, jade],
  ]) {
    b.sheet(m, 80, 8, (t, u) => blade(t, mix(from, to, u)));
  }
  b.pipe(
    fire,
    90,
    (t) => blade(t, 0.31),
    (t) => 0.01 * sin(t * PI),
  );
  // Freestanding bowed support, joined at the keel and outer tip.
  const brace =
    s < 0
      ? [
          [0.288, 0.006, 2.66],
          [0.84, -0.49, 1.74],
          [1.42, -0.82, 0.8],
          [1.76, -1.14, 0.28],
          [2.18, -1.31, -0.43],
        ]
      : [
          [0.36, -0.43, -2.89],
          [1.06, -0.61, -2.64],
          [1.4, -0.77, -2.28],
          [1.72, -1.18, -1.77],
          [2.22, -1.32, -1.62],
        ];
  b.sheet(alloy, 44, 12, (t, u) => {
    const [x, y, z] = spline(brace, t * 4);
    return v(
      s * x,
      y + 0.053 * sin(tau * u),
      z + (0.09 + 0.18 * (1 - t) ** 4) * cos(tau * u) + (s < 0 ? 3.25 * t : 0),
    );
  });
  // Amber price impulse in the carbon side panel.
  const ticks = [
    0, 0.005, 0.07, 0.06, 0.072, 0.145, 0.078, 0.056, -0.04, -0.01, -0.038, 0.061, 0.16, 0.11,
    0.175, 0.135, 0.25, 0.24, 0.36,
  ].map((n) => [n]);
  function trace(t) {
    const y =
      0.597 -
      0.49 *
        (spline(ticks, 18 * t)[0] +
          (0.052 * sin(244 * t) + 0.046 * sin(157 * t) + 0.017 * sin(569 * t)) * t);
    const x = y < 0.49 ? 0.965 : 0.958 - 0.414 * (y - 0.49);
    return section(s, 0.332 + t * 0.3, x, y);
  }
  b.pipe(fire, 370, trace, (t) => 0.005 + 0.006 * t);
  for (let i = 0; i < 225; i++) b.glow(trace(i / 225), 0.085, 0.092);
  // A fine floating oscilloscope trace spills out above the bass drivers.
  if (s < 0) return;
  function pulse(t) {
    const envelope = 0.009 + 0.047 * t + 0.078 * Math.exp(-(((t - 0.69) / 0.095) ** 2));
    const y =
      0.21 +
      0.47 * Math.sin(t * 1.92) +
      envelope * (sin(t * 97) + 0.64 * sin(t * 166) + 0.65 * cos(t * 59));
    return v(1 - 0.73 * t, y, -1.85 - 2.82 * t);
  }
  b.pipe(fire, 375, pulse, (t) => 0.0069 * sin(PI * t) ** 0.33, 6, 6);
  for (let i = 0; i < 250; i++) b.glow(pulse(i / 250), 0.106, 0.085, 6);
}
function drivers(b, s) {
  // Tag the entire driver face with 2 + radius for the water ripples and bass pulse.
  for (const [cx, cy, cz, r, k] of [
    [1.015, -0.21, -2.07, 0.51, 0.28],
    [0.93, -0.105, -3.11, 0.6, -0.12],
  ]) {
    function p(a, d, h) {
      const lateral = r * (h * cos(k) + d * cos(a) * sin(k));
      return v(
        s * (cx + lateral),
        cy + r * d * sin(a),
        cz + r * (d * cos(a) * cos(k) - h * sin(k)),
      );
    }
    const rings = [
      [carbon, 0, -0.87],
      [alloy, 0.75, -0.64],
      [ivory, 0.976, -0.25],
      [ivory, 1, 0.06],
      [copper, 0.99, 0.09],
      [carbon, 0.99, 0.13],
      [alloy, 0.97, 0.28],
      [copper, 0.944, 0.315],
      [alloy, 0.904, 0.32],
      [rubber, 0.86, 0.32],
      [copper, 0.813, 0.27],
      [fire, 0.771, 0.26],
      [copper, 0.74, 0.26],
      [rubber, 0.708, 0.29],
      [rubber, 0.649, 0.25],
      [alloy, 0.59, 0.16],
      [alloy, 0.27, -0.032],
      [fire, 0.244, -0.025],
      [rubber, 0.242, 0.04],
      [rubber, 0.17, 0.118],
      [rubber, 0, 0.16],
    ];
    for (let i = 0; i < rings.length - 1; i++) {
      const [m, d, h] = rings[i],
        [, e, j] = rings[i + 1];
      b.sheet(
        m,
        80,
        3,
        (t, u) => p(t * tau, mix(d, e, u), mix(h, j, u)),
        (t, u) => (i >= 7 ? 2 + mix(d, e, u) : 0),
      );
    }
    for (let i = 0; i < 66; i++)
      b.pipe(
        copper,
        3,
        (t) => p((i * tau) / 66 + 0.07 * t, 0.296 + 0.3 * t, 0.004 + 0.17 * t),
        0.005,
        4,
        (t) => 2.296 + 0.3 * t,
      );
    for (let i = 0; i < 12; i++)
      b.pipe(alloy, 4, (t) => p((i * tau) / 12, 0.922, 0.319 + t * 0.017), 0.012);
  }
  const aft = (a, d, z) => v(s * 0.465 + d * cos(a), -0.115 + d * sin(a), z - 0.13);
  for (const [m, d, e, z, l] of [
    [alloy, 0.47, 0.42, -3.18, -3.7],
    [copper, 0.425, 0.395, -3.69, -3.81],
    [rubber, 0.396, 0.33, -3.81, -3.81],
    [fire, 0.33, 0.31, -3.81, -3.77],
    [copper, 0.31, 0.18, -3.77, -3.65],
    [fire, 0.18, 0, -3.65, -3.64],
  ]) {
    // UV.y in [3, 4) stores the nozzle radius, separate from the moving cones.
    b.sheet(
      m,
      64,
      4,
      (t, u) => aft(t * tau, mix(d, e, u), mix(z, l, u)),
      (t, u) => 3 + mix(d, e, u) / 0.5,
    );
  }
  for (let i = 0; i < 20; i++)
    b.pipe(
      alloy,
      4,
      (t) => aft((i * tau) / 20 + 0.16 * t, 0.436 - 0.044 * t, -3.63 - 0.18 * t),
      0.013,
    );
}

// A rounded cross section about the barrel, with a heavy shoulder and
// an overhanging lip. Each station is z, y, half span, depth, outward angle.
const barrel = [
  [-2.72, 0.164, 0.455, 0.08, -1.19],
  [-3.65, 0.55, 0.97, 0.41, -1.59],
  [-3.591, 1.22, 1.34, 0.63, -1.27],
  [-3.15, 1.898, 1.455, 0.585, -0.88],
  [-2.27, 2.386, 1.464, 0.435, -0.405],
  [-1.18, 2.56, 1.396, 0.348, -0.024],
  [-0.035, 2.42, 1.265, 0.264, 0.336],
  [0.817, 2.013, 1.043, 0.16, 0.71],
  [1.59, 1.642, 0.914, 0.028, 0.98],
];
function swell(t, u) {
  const [z, y, width, depth, a] = spline(barrel, 8 * t);
  const side = cos(tau * u),
    out = sin(tau * u);
  const lip = t ** 6;
  const ruffle =
    0.045 * sin(31 * side + 9 * t) +
    0.021 * cos(73 * side - 13 * t) +
    0.011 * sin(133 * side + 31 * t);
  const crest = depth * out * (1 + 0.15 * cos(side * 7 + 8 * t)) + ruffle * (0.3 + lip);
  const sweep = sin(PI * t);
  const flare = sin(side * 5 + 1.8) * 0.17 + 0.095 * side + 0.07 * sin(11 * side);
  return v(
    -0.08 - 1.33 * t - 0.49 * sweep + width * side + 0.14 * sin(t * 9) * sweep,
    y +
      crest * cos(a) +
      0.14 * side * sweep +
      0.054 * sin(side * 4.6 + 7 * t) * sweep +
      lip * (0.197 * side - 0.131 * cos(5 * side) + ruffle),
    z +
      crest * sin(a) -
      0.68 * sweep * side +
      (0.07 * side - 0.29 * side * side) * t +
      lip * (flare + 0.132 * sin(21 * side) + 0.054 * cos(49 * side) + 1.8 * ruffle),
  );
}
export function build() {
  const body = dockyard(),
    ocean = dockyard(),
    pilot = dockyard(),
    cloak = dockyard();
  for (const side of [-1, 1]) {
    shell(body, side);
    drivers(body, side);
  }
  rider(pilot, cloak);
  // Parameter coordinates for the water shader.
  const across = 214,
    along = 154;
  ocean.sheet(0, along, across, swell, (t, u) => u);
  const water = ocean.finish().data;
  for (let i = 0; i < water.uvs.length; i += 2)
    water.uvs[i] = Math.floor(i / (2 * (across + 1))) / along;
  for (const j of [0.008, 0.084, 0.733, 0.823, 0.931]) {
    const end = 0.44 + 0.23 * Math.cos(j * 12) ** 2;
    const path = (t) => swell(t * end, j + 0.046 * sin(3.6 * t));
    body.pipe(copper, 90, path, (t) => 0.038 * (1 - t ** 3) + 0.001, 10, 4);
    body.pipe(
      ivory,
      90,
      (t) => path(t).add(v(0.011, 0, 0)),
      (t) => 0.026 * (1 - t ** 2) + 0.001,
      8,
      4,
    );
  }
  const foam = [];
  for (let i = 0; i < 9200; i++) {
    const lip = i < 4300;
    const t = lip ? 0.735 + 0.265 * body.rand() : 0.28 + 0.57 * body.rand();
    const u = lip ? body.rand() : 0.015 + 0.405 * body.rand();
    foam.push([swell(t, u), body.rand(), t, u, body.rand()]);
  }
  for (const s of [-1, 1]) {
    for (const [t, r] of [
      [0.014, 0.22],
      [0.325, 0.12],
      [0.638, 0.174],
    ]) {
      body.glow(section(s, t, 0.978, 0.338), r, 0.78);
    }
  }
  const { data, glows } = body.finish();
  // Keep fit calculations cheap while orbiting the showroom.
  const fitPositions = new Float32Array(
    3 * (Math.ceil(data.positions.length / 21) + Math.ceil(water.positions.length / 21)),
  );
  let index = 0;
  for (const { positions } of [data, water]) {
    for (let j = 0; j < positions.length; j += 21) {
      fitPositions[index++] = positions[j];
      fitPositions[index++] = positions[j + 1];
      fitPositions[index++] = positions[j + 2];
    }
  }
  return {
    data,
    glows,
    water,
    rider: pilot.finish().data,
    cloak: cloak.finish().data,
    foam,
    fitPositions,
    fit: { scale: 0.37 },
    pivot: [0, 0],
    shield: [3.5, 3.6, 5.4],
    // Surf the opposite stance in the showcase so the crest stays behind the rider.
    previewPose: { yaw: 1.058, pitch: 0.197, mirrorX: true },
  };
}
