// All longitudinal parts share +Z forward, +Y up. The stitched features are
// sampled on the nose itself, so the face follows the bow at every yaw.
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { surface, curve } from '../surface.js';

const { sin, cos, PI, sqrt, max, abs, pow } = Math;
const tau = 2 * PI,
  sides = [-1, 1];
const v = (...xyz) => new V(...xyz);
const mix = (a, b, t) => a + (b - a) * t;
const ivory = 0,
  coal = 1,
  pink = 2,
  heart = 3,
  gold = 4,
  bronze = 5,
  enamel = 6,
  onyx = 7,
  bone = 8,
  yarn = 9,
  thread = 10,
  voidBlack = 11,
  hot = 12,
  rose = 13,
  glass = 14,
  liquid = 15,
  silver = 16,
  gauge = 17,
  velvet = 18,
  engine = 19,
  mask = 20,
  cheek = 21,
  keyPlush = 22,
  keyBase = 23,
  nose = 24,
  blade = 25,
  rivulet = 26,
  drop = 27,
  bulb = 28,
  keyHandle = 29,
  foldedFelt = 30,
  selvedge = 31,
  lining = 32;

export function patchHull() {
  const base = surface({ flight: true }),
    canopy = surface({ flight: true });
  const { grid, tube } = base;
  const line = (id, r, fn, n = 24) => tube(id, n, r, fn, 7);
  const boosters = [],
    eyes = [],
    lights = [];
  function light(point, radius, energy, age = -1) {
    lights.push({ point, radius, energy, age });
  }
  function ball(id, p, w, h = w, d = w, n = 12) {
    grid(
      id,
      n,
      2 * n,
      (u, t) => {
        const a = (u - 0.5) * PI * 0.99995,
          b = t * tau;
        return p.add(v(w * cos(a) * sin(b), h * sin(a), d * cos(a) * cos(b)));
      },
      true,
    );
  }
  function stitches(id, fn, count, r = 0.009, lift = 0.009, up = V.Up()) {
    for (let j = 0; j < count; j++)
      line(id, r, (t) => fn((j + 0.1 + 0.8 * t) / count).add(up.scale(lift * sin(PI * t))), 4);
  }
  // Turn an axial profile, leaving a hard chamfer between metals.
  function turn(frame, profile, n = 48) {
    for (let j = 1; j < profile.length; j++) {
      const [z0, r0] = profile[j - 1],
        [z, r, id] = profile[j];
      grid(id, 1, n, (t, u) => frame(mix(z0, z, t), mix(r0, r, t), tau * u), true);
    }
  }
  const axial = (x, y) => (z, r, a) => v(x + r * cos(a), y + r * sin(a), z);
  const upright = (x, z) => (y, r, a) => v(x + r * cos(a), y, z + r * sin(a));

  const bow = (x, y, offset = 0) =>
    v(
      x,
      y,
      0.84 + 1.04 * pow(max(0, 1 - (x / 1.12) ** 2 - ((y + 0.08) / 0.94) ** 2), 0.43) + offset,
    );
  const cap = (r, a, d = 0) => bow(1.12 * r * cos(a), -0.08 + 0.94 * r * sin(a), d);
  grid(ivory, 64, 112, (t, u) => cap(sin(((0.0001 + 0.9999 * t) * PI) / 2), u * tau), true);
  const sections = [
    [0.84, 1],
    [0.5, 1.02],
    [0.06, 0.976],
    [-0.48, 0.86],
    [-1.1, 0.642],
    [-1.7, 0.39],
    [-2.02, 0.24],
    [-2.18, 0.12],
    [-2.22, 0.001],
  ];
  function body(t, a, lift = 0) {
    const [z, r] = curve(sections, t);
    return v((1.12 * r + lift) * cos(a), 0.06 - 0.14 * r + (0.94 * r + lift) * sin(a), z);
  }
  grid(coal, 68, 88, (t, u) => body(t, u * tau), true);
  for (const t of [0, 0.115, 0.36, 0.53, 0.72]) {
    line(voidBlack, 0.014, (u) => body(t, u * tau), 104);
    stitches(
      t === 0 ? yarn : pink,
      (u) => body(t, u * tau, 0.012),
      Math.round(76 - 52 * t),
      0.008,
      0.003,
    );
  }
  for (const s of sides) {
    const angle = (a) => (s === 1 ? a : PI - a);
    grid(pink, 44, 12, (t, u) => body(0.116 + t * 0.61, angle(-0.33 + 0.49 * u), 0.009));
    for (const a of [-0.33, 0.16, -1.05, 0.83]) {
      line(voidBlack, 0.012, (t) => body(0.116 + t * 0.61, angle(a), 0.008), 54);
      stitches(yarn, (t) => body(0.116 + t * 0.61, angle(a), 0.018), 30, 0.007, 0.004);
    }
    for (const k of [0.36, 0.53, 0.72]) {
      grid(gold, 4, 48, (t, u) =>
        body(k + 0.017 * t, angle(PI * (u - 0.5)), 0.022 + 0.008 * sin(t * PI)),
      );
      for (let i = 0; i < 11; i++)
        ball(bronze, body(k + 0.0085, angle((i / 10 - 0.5) * PI), 0.032), 0.015, 0.015, 0.015, 4);
    }
  }
  // The stuffed muzzle is a raised oval with its nose and mouth on x=0.
  function muzzle(x, y) {
    const q = (x / 0.515) ** 2 + ((y + 0.393) / 0.365) ** 2;
    return bow(x, y, 0.009 + 0.124 * sqrt(max(0, 1 - q)));
  }
  const muzzleEdge = (t, r = 1) =>
    muzzle(0.515 * r * cos(t * tau), -0.393 + 0.365 * r * sin(t * tau));
  grid(cheek, 26, 68, (t, u) => muzzleEdge(u, sin(((0.001 + t * 0.999) * PI) / 2)), true);
  line(bronze, 0.009, (t) => muzzleEdge(t), 90);
  stitches(yarn, (t) => muzzleEdge(t, 0.9997), 42, 0.009, 0.006, V.Forward());
  // A broad polished top tapers into the two stitches at the lower edge.
  const tip = muzzle(0, -0.145);
  grid(
    nose,
    32,
    64,
    (u, t) => {
      const a = (u - 0.5) * PI * 0.99995;
      const h = sin(a),
        r = cos(a);
      return tip.add(
        v(
          0.112 * (1 + 0.18 * h) * r * sin(t * tau),
          0.064 * h,
          0.061 * r * cos(t * tau) - 0.013 * h,
        ),
      );
    },
    true,
  );
  // Each side fans out directly from the nose, with a slightly longer left stroke.
  for (const s of sides) {
    const end = s < 0 ? 0.099 : 0.078;
    const drop = s < 0 ? 0.079 : 0.064;
    const stroke = (t) => muzzle(s * end * t, -0.202 - drop * t * (1.68 - 0.68 * t));
    line(thread, (t) => 0.0105 - 0.004 * t, stroke);
    ball(thread, stroke(1), 0.0065);
  }
  ball(thread, muzzle(0.022, -0.279), 0.025, 0.011, 0.009);
  line(bronze, 0.006, (t) => muzzle(0, -0.34 - t * 0.415), 36);
  for (const y of [-0.39, -0.486, -0.582, -0.668])
    for (const s of sides)
      line(
        thread,
        0.007,
        (t) =>
          muzzle(0.062 * (t - 0.5), y + s * 0.044 * (t - 0.5)).add(v(0, 0, 0.008 * sin(PI * t))),
        6,
      );

  // Only the ivory button has a dark eye patch. Both button faces sit in
  // local tangent frames with four recessed holes and crossing cord.
  function bib(t, r = 1) {
    const a = t * tau,
      k = r * (1 + 0.035 * cos(a * 3) + 0.019 * sin(5 * a));
    const y = 0.166 + k * 0.346 * sin(a);
    return bow(0.473 + 0.343 * k * cos(a) - 0.26 * (y - 0.166), y, 0.009 + 0.032 * (1 - r * r));
  }
  grid(mask, 24, 72, (t, u) => bib(u, 0.0001 + 0.9999 * t), true);
  line(thread, 0.009, (t) => bib(t), 92);
  stitches(thread, (t) => bib(t), 31, 0.008, 0.008, V.Forward());
  function button(x, y, r, id, cord) {
    const center = bow(x, y, id === bone ? 0.05 : 0.016);
    eyes.push([center.x, center.y, center.z, 1 / r]);
    const right = bow(x + 0.001, y)
      .subtract(bow(x - 0.001, y))
      .normalize();
    const normal = V.Cross(right, bow(x, y + 0.001).subtract(bow(x, y - 0.001))).normalize();
    const up = V.Cross(normal, right);
    const local = (a, b, d) =>
      center
        .add(right.scale(a * r))
        .add(up.scale(b * r))
        .add(normal.scale(d * r));
    const ring = (z, k, a) => local(k * cos(a), k * sin(a), z);
    turn(
      ring,
      [
        [-0.33, 0.001],
        [-0.33, 0.69, thread],
        [-0.07, 0.947, id],
        [0.02, 1, id],
        [0.132, 0.988, id],
        [0.18, 0.932, id],
        [0.178, 0.863, id],
        [0.106, 0.795, id],
        [0.093, 0.001, id],
      ],
      64,
    );
    for (const a of sides)
      for (const b of sides) {
        const p = local(0.28 * a, 0.28 * b, 0.096);
        ball(voidBlack, p, 0.124 * r, 0.124 * r, 0.044 * r, 8);
      }
    for (const s of sides)
      for (const w of sides)
        line(
          cord,
          r * 0.044,
          (t) => {
            const d = 0.56 * (t - 0.5);
            return local(
              d + 0.023 * w,
              s * (d - 0.023 * w),
              0.075 + (0.103 + 0.045 * s) * sin(t * PI) ** 0.38,
            );
          },
          20,
        );
  }
  button(-0.412, 0.143, 0.303, onyx, yarn);
  button(0.46, 0.149, 0.157, bone, thread);
  // Three short ties across the curved seam immediately above the dark button.
  const brow = (a, dr, lift) =>
    bow(-0.412 + (0.32 + dr) * sin(a), 0.143 + (0.331 + dr) * cos(a), lift);
  line(thread, 0.003, (t) => brow(-0.18 + 0.67 * t, 0, 0.001));
  for (const a of [-0.1, 0.14, 0.37]) {
    line(thread, 0.0055, (t) => brow(a + 0.15 * (t - 0.5), 0, 0.002), 8);
    line(
      thread,
      0.0065,
      (t) => brow(a + 0.018 * (t - 0.5), 0.04 * (t - 0.5), 0.016 * sin(t * PI) - 0.003),
      10,
    );
  }
  // The slit follows the forehead. Its two cut edges curl outward and
  // turn back into the shadowed lining, leaving room for the batting.
  const tear = (t, side, offset = 0, depth = 0) => {
    // Pinch the opening under the top stitches, matching the cut in cloth.frag.
    const pinch = Math.min(1, max(0, (t - 0.74) / 0.22));
    const width = max(0, sin(PI * t)) ** 0.74 * (1 - 0.79 * pinch * pinch * (3 - 2 * pinch));
    const x = 0.033 + 0.085 * t + 0.011 * sin(4 * PI * t) * width;
    return bow(x + side * (0.091 * width + offset), 0.222 + 0.544 * t, depth);
  };
  grid(lining, 64, 8, (t, u) => tear(t, 2 * u - 1, 0.013, -0.049));
  for (const s of sides) {
    const curl = (t) => sin(PI * t) * (0.023 + 0.006 * sin(32 * t + s));
    const fray = (t) => sin(PI * t) * (0.005 * cos(52 * t + s) + 0.002 * sin(135 * t));
    grid(foldedFelt, 96, 10, (t, u) =>
      tear(t, s, fray(t) + 0.041 * u, curl(t) * (1 - u * u) - 0.006 * u));
    grid(selvedge, 96, 6, (t, u) =>
      tear(t, s, fray(t) - 0.013 * sin(PI * u) * sin(PI * t), mix(curl(t), -0.054, u)));
  }
  // Intact stitches pinch the two ends together. In between, short
  // snapped ends project from the needle holes on opposing sides.
  for (const t of [0.025, 0.102, 0.899, 0.974]) {
    const tilt = 0.024 * cos(t * 37);
    line(thread, 0.005, (u) =>
      tear(t + tilt * (u - 0.5), 2 * u - 1, 0.029, 0.017 * sin(PI * u) - 0.004), 16);
  }
  for (const [s,t,len] of [[-1,0.22,0.043],[1,0.255,0.03],[-1,0.49,0.033],
                            [1,0.652,0.049],[-1,0.777,0.051],[1,0.81,0.025]]) {
    const tip = (u) => tear(t + 0.043 * s * u * u, s, 0.027 - len * u,
      -0.004 + 0.037 * u + 0.027 * sin(PI * u));
    line(thread, (u) => 0.0055 - 0.002 * u, tip, 14);
    ball(thread, tear(t, s, 0.027, 0.006), 0.009, 0.006, 0.008, 6);
  }
  // Each tuft starts below the lining. Flare it out across the cut
  // as it rises, alternating which lip the fibres spill over.
  for (const [t, dx, height, width, depth] of [
    [0.202, -0.008, 0.052, 0.039, 0.078],
    [0.291,  0.021, 0.054, 0.057, 0.113],
    [0.369, -0.041, 0.066, 0.066, 0.122],
    [0.438,  0.037, 0.073, 0.071, 0.146],
    [0.515, -0.035, 0.084, 0.087, 0.171],
    [0.612,  0.031, 0.071, 0.067, 0.131],
    [0.669, -0.022, 0.072, 0.055, 0.118],
    [0.755,  0.019, 0.055, 0.048, 0.098],
    [0.814, -0.004, 0.036, 0.032, 0.049],
    [0.889,  0.001, 0.032, 0.017, 0.004],
  ]) {
    const root = tear(t, 0);
    grid(liquid, 24, 32, (u, f) => {
      const a = tau * f, phi = PI * (0.001 + 0.998 * u);
      const h = 0.5 - 0.5 * cos(phi), radial = sin(phi);
      const fluff = 0.082 * sin(4 * a + 5 * h + 29 * t) + 0.07 * cos(3 * a - 7 * h);
      const r = radial * (0.57 + 0.77 * h + radial * radial * fluff);
      const y = height * r * sin(a);
      const x = dx * h * 1.52 + width * r * cos(a);
      const z = mix(-0.064, depth, h);
      // Keep the tucked tip flush with the curved forehead under the thread.
      if (t > 0.8) return bow(root.x + x, root.y + y, z);
      return root.add(v(x, y, z - 0.32 * y));
    }, true);
  }
  for (const s of sides) {
    const p = bow(-0.85, -0.149 + s * 0.071);
    const head = p.add(v(-0.302, s * 0.049, 0.181));
    line(silver, 0.009, (t) => V.Lerp(p, head, t), 3);
    ball(s > 0 ? bone : onyx, head, 0.052);
  }
  for (const s of sides) {
    const ear = v(s * 0.863, 0.72, 0.89);
    ball(coal, ear, 0.367, 0.376, 0.18, 24);
    // Follow the original ellipsoid across the edge so each stitch sinks
    // into both the smaller pink inset and the surrounding dark plush.
    const pad = (a, r, lift = 0) => {
      const x = s * (0.175 * r * cos(a) - 0.019);
      const y = 0.18 * r * sin(a) - 0.012;
      const z = 0.18 * sqrt(1 - (x / 0.367) ** 2 - (y / 0.376) ** 2);
      return ear.add(v(x, y, z + 0.019 * max(0, 1 - r * r) + lift));
    };
    grid(pink, 16, 52, (t, u) => pad(u * tau, 0.001 + t * 0.999), true);
    for (const a of [0.12, 0.74, 1.41, 2.05, 2.73, 4.71, 5.24, 5.83])
      line(
        yarn,
        0.0065,
        (t) => pad(a + 0.052 * t, 0.886 + 0.242 * t, 0.014 * sin(t * PI) - 0.004),
        10,
      );
  }
  // Brass-framed bubble, padded seat and clock dials.
  const dome = (a, b, lift = 0) =>
    v(
      (0.575 + lift) * cos(b) * cos(a),
      0.809 + (0.563 + lift) * sin(b),
      0.43 + (0.817 + lift) * cos(b) * sin(a),
    );
  canopy.grid(glass, 26, 80, (t, u) => dome(u * tau, t * 1.5707), true);
  grid(bronze, 8, 80, (t, u) => dome(tau * u, -0.45 + 0.55 * t), true);
  line(gold, 0.042, (t) => dome(tau * t, 0.075), 96);
  for (let j = 0; j < 30; j++)
    ball(bronze, dome((tau * j) / 30, 0.101, 0.038), 0.018, 0.018, 0.018, 5);
  for (const a of [0, PI / 2]) {
    line(gold, 0.022, (t) => dome(a, t * PI, 0.008), 56);
    for (let j = 1; j < 14; j++)
      ball(bronze, dome(a, (PI * j) / 14, 0.027), 0.012, 0.012, 0.012, 4);
  }
  ball(velvet, v(0, 0.966, 0.199), 0.245, 0.272, 0.101);
  for (const s of sides) {
    ball(pink, v(s * 0.187, 0.965, 0.277), 0.056, 0.203, 0.06);
    ball(bronze, v(s * 0.21, 0.916, 0.71), 0.13, 0.106, 0.078);
    ball(gauge, v(s * 0.21, 0.931, 0.786), 0.081, 0.081, 0.012);
    line(
      gold,
      0.01,
      (t) => v(s * 0.21 + 0.08 * cos(t * tau), 0.931 + 0.08 * sin(t * tau), 0.798),
      32,
    );
    line(rose, 0.005, (t) => v(s * (0.21 + 0.033 * t), 0.931 + 0.045 * t, 0.8), 3);
  }
  for (let j = -2; j <= 2; j++) ball(rose, v(j * 0.055, 0.965, 0.299), 0.013, 0.013, 0.013, 5);
  line(gold, 0.016, (t) => v(0, 0.89 + 0.173 * t, 0.58 - 0.04 * t), 4);
  ball(gold, v(0, 1.068, 0.54), 0.051);
  // Keep the socket seated against the curved hull as the key scales.
  const keyZ = -1.03, keyScale = 0.54;
  const axis = upright(0, keyZ);
  const spindle = (y, r, a) => axis(0.61 + (y - 0.61) * keyScale, r * keyScale, a);
  turn(spindle, [
    [0.35, 0.382],
    [0.69, 0.441, keyBase],
    [0.74, 0.441, keyBase],
    [0.79, 0.395, keyBase],
    [0.79, 0.252, keyBase],
    [0.86, 0.252, keyPlush],
    [0.885, 0.211, keyPlush],
    [0.89, 0.101, keyPlush],
    [1.084, 0.102, keyPlush],
    [1.09, 0.157, keyPlush],
    [1.141, 0.157, keyPlush],
    [1.16, 0.118, keyPlush],
    [1.388, 0.106, keyPlush],
    [1.46, 0.078, keyPlush],
  ]);
  for (let i = 0; i < 12; i++) {
    ball(keyPlush, spindle(0.855, 0.248, (i * tau) / 12), 0.035 * keyScale);
    ball(keyBase, spindle(0.783, 0.411, (i * tau) / 12), 0.017 * keyScale);
  }
  const keyPoint = (x, y, z) =>
    v(x * keyScale, 0.61 + (0.963 + y) * keyScale, keyZ + z * keyScale);
  for (const side of sides) {
    const radius = 0.29;
    const center = 0.322;
    const loop = (z, r, a) => keyPoint(side * (center + r * cos(a)), r * sin(a), z);
    const hole = radius - 0.126;
    turn(loop, [
      [-0.072, hole + 0.018],
      [-0.054, hole, keyHandle],
      [0.054, hole, keyHandle],
      [0.072, hole + 0.018, keyHandle],
    ], 64);
    // The inner quarter of each loop meets the other at the handle waist.
    function outline(t, inset, z) {
      const f = abs(2 * t - 1), sign = t < 0.5 ? -1 : 1;
      if (f <= 2 / 3) return loop(z, radius - inset, (t - 0.5) * 1.5 * PI);
      const u = 3 * (1 - f);
      return keyPoint(side * center * u, sign * (mix(0.139, radius, u*u*(3-2*u)) - inset), z);
    }
    grid(keyHandle, 48, 2, (t, u) => outline(t, 0, mix(-0.051, 0.051, u)));
    for (const face of sides) {
      const z = face * 0.072;
      grid(keyHandle, 48, 2, (t, u) => outline(t, 0.021 * u, face * (0.051 + 0.021 * u)));
      grid(keyHandle, 64, 6, (t, u) => {
        const inner = loop(z, hole + 0.018, tau * (t - 0.375));
        const outer = t <= 0.75 ? outline(t / 0.75, 0.021, z) : keyPoint(0, 0.118 * (7 - 8 * t), z);
        return V.Lerp(inner, outer, u);
      }, true);
    }
  }
  for (const face of sides) {
    ball(keyHandle, keyPoint(0, 0, face * 0.071), 0.061 * keyScale, 0.061 * keyScale, 0.016 * keyScale);
    line(keyPlush, 0.009 * keyScale, (t) => keyPoint(0.086 * (t - 0.5), 0.047 * (t - 0.5), face * 0.087), 4);
  }
  // Swept, padded airfoils. Each wingtip and its brass piping share the
  // same section as the stitched fabric, including at the trailing edge.
  for (const s of sides) {
    const wing = (t, a, lift = 0) => {
      const [x, y, z, r, h] = curve(
        [
          [0.77, 0.031, 0.25, 0.752, 0.162],
          [1.41, 0.015, 0.246, 0.697, 0.158],
          [2.04, 0.004, 0.155, 0.548, 0.123],
          [2.55, 0.024, 0.071, 0.412, 0.103],
          [2.713, 0.069, 0.043, 0.336, 0.096],
          [2.854, 0.102, 0.028, 0.211, 0.069],
          [2.91, 0.12, 0.018, 0.001, 0.001],
        ],
        t,
      );
      return v(s * x, y + (h + lift) * sin(a), z + (r + lift) * cos(a));
    };
    for (const [id, a, b] of [
      [coal, 0, 0.448],
      [s < 0 ? pink : coal, 0.448, 0.487],
      [coal, 0.487, 0.506],
      [s < 0 ? pink : coal, 0.506, 0.545],
      [coal, 0.545, 0.645],
      [gold, 0.645, 0.669],
      [enamel, 0.669, 1],
    ]) {
      grid(id, Math.ceil((b - a) * 62), 40, (t, u) => wing(mix(a, b, t), tau * u), true);
    }
    for (const a of [0, PI]) {
      line(thread, 0.013, (t) => wing(t, a), 58);
      stitches(yarn, (t) => wing(0.105 + t * 0.535, a + 0.17, 0.005), 23, 0.008, 0.008);
    }
    for (let i = 0; i < 12; i++)
      ball(bronze, wing(0.657, (i * tau) / 12, 0.002), 0.013, 0.013, 0.013, 5);
    // Applique on the starboard wing and stripes on the opposite one.
    if (s === 1) {
      const love = (u, r = 1, lift = 0.016) => {
        const a = u * tau;
        const x = sin(a) ** 3,
          y = (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16;
        return wing(0.432 + 0.081 * x * r, 1.507 + 0.412 * y * r, lift);
      };
      grid(heart, 14, 64, (t, u) => love(u, 0.001 + t * 0.999, 0.014 + 0.029 * (1 - t * t)), true);
      line(heart, 0.013, (t) => love(t), 68);
      for (let i = 0; i < 26; i++)
        line(
          yarn,
          0.009,
          (t) => love((i + 0.23 * t) / 26, 0.9 + 0.197 * t, 0.02 + 0.013 * sin(PI * t)),
          6,
        );
    }
    // Padded sleeves wrap the original metal turbine chambers. The two
    // end cuffs roll inward, leaving a narrow metal lip around each opening.
    const x = 1.626 * s,
      y = -0.385;
    const motor = axial(x, y);
    turn(motor, [
      [-0.77, 0.01],
      [-0.77, 0.24, hot],
      [-0.81, 0.29, rose],
      [-0.86, 0.312, bronze],
      [-0.86, 0.325, gold],
    ], 64);
    const sleeve = [
      [-0.86, 0.325], [-0.862, 0.365], [-0.811, 0.403], [-0.68, 0.409],
      [-0.523, 0.455], [-0.36, 0.446], [-0.14, 0.485], [0.085, 0.457],
      [0.305, 0.486], [0.53, 0.451], [0.613, 0.469], [0.69, 0.454],
      [0.821, 0.433], [0.893, 0.392], [0.893, 0.351],
    ];
    const casing = (k, a, lift = 0) => {
      const [z, r] = curve(sleeve, k / (sleeve.length - 1));
      return motor(z, r + lift, a);
    };
    for (const [id, from, to] of [
      [coal, 0, 3], [pink, 3, 5], [coal, 5, 7], [pink, 7, 9],
      [velvet, 9, 11], [coal, 11, 14],
    ]) {
      grid(id, 5 * (to - from), 64, (t, u) => casing(mix(from, to, t), tau * u), true);
    }
    for (const k of [3, 5, 7, 9, 11]) {
      line(thread, 0.012, (t) => casing(k, tau * t), 64);
      stitches(yarn, (t) => casing(k, tau * t, 0.012), 31, 0.007, 0);
    }
    for (const k of [1, 13]) {
      stitches(yarn, (t) => casing(k, tau * t), 27, 0.008, 0.009, v(0, 0, k === 1 ? -1 : 1));
    }
    turn(motor, [
      [0.893, 0.351],
      [0.893, 0.339, gold],
      [0.84, 0.321, bronze],
      [0.529, 0.277, engine],
      [0.529, 0.001, voidBlack],
    ], 64);
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      grid(
        blade,
        6,
        3,
        (t, u) =>
          motor(
            0.566 + 0.115 * sin(t * PI) + 0.112 * u,
            0.081 + 0.226 * t,
            a + 0.354 * t + 0.245 * u,
          ),
        false,
      );
    }
    turn(motor, [
      [0.522, 0.106],
      [0.713, 0.139, gold],
      [0.743, 0.127, bronze],
      [0.751, 0.113, rose],
      [0.768, 0.102, bronze],
      [0.776, 0.092, gold],
    ]);
    // Keep the light sprite behind the glass so it only illuminates the fan.
    grid(
      bulb,
      18,
      48,
      (t, u) => {
        const a = t * PI * 0.49999;
        return motor(0.776 + 0.081 * sin(a), 0.092 * cos(a), tau * u);
      },
      true,
    );
    light(v(x, y, 0.743), 0.584, 0.87);
    light(v(x, y, -0.898), 0.821, 1.31);
    boosters.push({ position: v(x, y, -0.863), tint: [1, 0.075, 0.46] });
    for (let i = 0; i < 62; i++) {
      const a = i / 62;
      light(v(x, y, -0.87 - 3.64 * a), 0.42 + 0.51 * a, 0.49, a);
    }
    // Small stabilizers at the back.
    grid(
      coal,
      28,
      28,
      (t, u) =>
        v(
          s * (0.21 + 0.99 * t),
          0.033 + 0.105 * t + 0.07 * sin(u * tau) * sqrt(1 - t * t),
          -1.68 - 0.249 * t + 0.33 * cos(u * tau) * sqrt(1 - t * t),
        ),
      true,
    );
    ball(pink, v(s * 1.09, 0.126, -1.915), 0.157, 0.059, 0.178);
  }
  grid(
    pink,
    32,
    36,
    (t, u) =>
      v(
        0.116 * cos(u * tau) * sqrt(1 - t * t),
        0.145 + 0.786 * t,
        -1.69 - 0.504 * t + 0.431 * (1 - 0.66 * t) * sin(u * tau) * sqrt(1 - t * t),
      ),
    true,
  );
  for (const s of sides) {
    const stripe = (t) => v(s * 0.117 * sqrt(1 - t * t), 0.145 + 0.786 * t, -1.69 - 0.504 * t);
    line(thread, 0.012, stripe);
    stitches(yarn, stripe, 14, 0.008, 0.012, v(s, 0, 0));
  }
  ball(hot, v(0, 0.921, -2.19), 0.045);
  light(v(0, 0.921, -2.19), 0.284, 0.68);
  // Feed the drop from the lowest edge of the stained side. Both pieces
  // share an origin so the neck can draw back as the bead breaks away.
  const drip = cap(0.962, -1.31);
  grid(
    rivulet,
    20,
    16,
    (t, u) => {
      const r = 0.013 + 0.041 * (1 - t) ** 6;
      return drip.add(v(r * cos(tau * u), 0.022 - 0.17 * t, r * sin(tau * u)));
    },
    true,
  );
  grid(
    drop,
    24,
    24,
    (t, u) => {
      const h = cos(PI * t);
      const r = 0.043 * sin(PI * t) * (1 - 0.48 * h);
      return drip.add(v(r * cos(tau * u), 0.061 * h, r * sin(tau * u)));
    },
    true,
  );
  return {
    data: base.finish(), window: canopy.finish(), keyZ, boosters, lights, eyes, drip,
    fit: { scale: 0.56 }, pivot: [0, 0], shield: [6.2, 3.3, 4.9],
  };
}
