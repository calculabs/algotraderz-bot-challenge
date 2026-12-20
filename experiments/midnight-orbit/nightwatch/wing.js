import { v, lerp, plate, alloy, seam, steel, vein, grid, rim, red, lamp } from './armor.js';

export function wing(tools, p) {
  const { face, bridge, inset, panel, rod, bolts, glow, strip } = tools;
  const up = v(0, 1, 0);
  const points = (coords) => coords.map((a) => p(...a));

  // Each section folds under the leading lip, around the light channel and
  // back along a second, thinner edge. Both spars converge at the tip.
  const sections = [
    // span, upper lip, leading edge, trailing edge, thickness
    [1.77, 0.433, 1.031, -1.615, 0.591],
    [2.36, 0.429, 0.813, -1.473, 0.488],
    [3.07, 0.468, 0.474, -1.214, 0.315],
    [4.43, 0.602, -0.281, -0.574, 0.092],
    [4.646, 0.626, -0.403, -0.423, 0.016],
  ].map(([x, y, z, aft, h]) => {
    const at = (drop, depth) => p(x, y - h * drop, z - h * depth);
    return [
      at(0, 0),
      at(0.138, 0.015),
      at(0.216, 0.117),
      at(0.501, 0.117),
      at(0.579, 0.012),
      at(0.679, 0.026),
      at(1, 0.49),
      p(x, y - h * 0.796, aft),
      p(x, y - h * 0.051, aft),
    ];
  });
  face(seam, sections[0]);
  face(plate, sections.at(-1));
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];
    bridge([plate, alloy, seam, plate, alloy, plate, plate, plate, seam], a, b);
    if (i <= 2) {
      const belly = [a[6], b[6], b[7], a[7]];
      panel(plate, inset(belly, 0.032), v(0, -1, 0), 0.04);
      panel(grid, inset(belly, 0.19), v(0, -1, 0), 0.046);
    }
  }

  const edge = sections.slice(2).map((r) => lerp(r[2], r[3], 0.5).add(v(0, 0, 0.006)));
  edge[0] = lerp(edge[0], edge[1], 0.093);
  const widths = [0.025, 0.006, 0.001];
  for (let i = 0; i < 2; i++) {
    const a = edge[i],
      b = lerp(a, edge[i + 1], i ? 0.29 : 1);
    rod(lamp, a, b, widths[i], widths[i + 1], 8);
    const steps = Math.ceil(a.subtract(b).length() / 0.052);
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const radius = (1 - t) * widths[i] + t * widths[i + 1];
      glow(lerp(a, b, t).add(p(0.004, 0, 0.026)), 0.103 + radius * 3.5, radius * 27);
    }
    rod(rim, sections[i + 2][5], sections[i + 3][5], 0.006, 0.003, 6);
  }
  strip(sections[1][7], sections[3][7], 0.008, 0.095, red);

  // Exposed carbon between the front blade and the stepped trailing spar.
  const armor = (id, coords, depth = 0.035, trim = 0.044) =>
    panel(id, points(coords), up, depth, trim);
  armor(
    vein,
    [
      [2.072, 0.457, 0.563],
      [3.179, 0.494, 0.289],
      [4.434, 0.617, -0.412],
      [3.154, 0.519, -0.948],
      [2.082, 0.492, -1.102],
    ],
    0.012,
  );
  armor(plate, [
    [1.83, 0.458, -1.578],
    [2.458, 0.469, -1.447],
    [3.099, 0.51, -1.203],
    [4.604, 0.627, -0.435],
    [3.218, 0.533, -0.737],
    [2.816, 0.557, -0.764],
    [2.078, 0.544, -0.978],
  ]);
  const spar = armor(
    plate,
    [
      [2.814, 0.535, -1.282],
      [3.059, 0.598, -1.209],
      [4.37, 0.63, -0.563],
      [3.53, 0.599, -0.755],
      [3.019, 0.584, -0.883],
    ],
    0.048,
  );
  bolts(spar, up);
  armor(
    alloy,
    [
      [4.085, 0.644, -0.701],
      [4.454, 0.651, -0.57],
      [4.646, 0.628, -0.409],
      [4.319, 0.631, -0.549],
    ],
    0.012,
  );
  const leading = armor(
    alloy,
    [
      [2.945, 0.471, 0.518],
      [3.082, 0.47, 0.472],
      [4.646, 0.626, -0.403],
      [3.446, 0.557, -0.121],
      [3.066, 0.532, 0.044],
      [2.826, 0.512, 0.251],
    ],
    0.028,
    0.023,
  );
  bolts(leading, up, 0.011);
  // An underwing rib backs the root of the illuminated edge.
  const stop = points([
    [2.855, 0.423, 0.574],
    [3.188, 0.459, 0.417],
    [3.168, 0.331, 0.389],
    [2.973, 0.268, 0.475],
  ]);
  panel(plate, stop, p(0.48, 0, 0.88), 0.017, 0.032);
  const rib = points([
    [2.324, 0.074, 0.73],
    [3.081, 0.262, 0.448],
    [3.07, 0.144, 0.31],
    [2.514, -0.033, 0.389],
    [2.277, -0.139, 0.424],
  ]);
  panel(plate, rib, p(0.381, -0.746, 0.5), 0.036, 0.084);

  // Interlocking root armor. Leave the centre of the raised radiator open
  // so its emitters sit below a chamfered rim.
  const saddle = armor(
    plate,
    [
      [1.94, 0.494, 0.434],
      [2.401, 0.433, 0.577],
      [2.873, 0.413, 0.277],
      [3.167, 0.467, -0.202],
      [2.941, 0.599, -1.016],
      [2.374, 0.613, -1.302],
      [1.785, 0.631, -1.084],
    ],
    0.053,
  );
  bolts(saddle, up);
  const guard = armor(
    plate,
    [
      [2.084, 0.563, 0.487],
      [2.459, 0.536, 0.786],
      [3.078, 0.47, 0.475],
      [2.908, 0.529, 0.277],
      [2.343, 0.579, 0.065],
    ],
    0.042,
  );
  bolts(guard, up, 0.014);
  const trace = armor(
    vein,
    [
      [2.194, 0.595, 0.135],
      [2.612, 0.586, 0.323],
      [3.069, 0.555, 0.071],
      [3.217, 0.547, -0.211],
      [2.921, 0.604, -0.373],
      [2.274, 0.618, -0.291],
    ],
    0.035,
  );
  const lip = armor(
    plate,
    [
      [2.234, 0.589, 0.232],
      [2.611, 0.576, 0.352],
      [3.095, 0.536, 0.095],
      [2.641, 0.593, 0.248],
      [2.313, 0.603, 0.156],
    ],
    0.049,
  );
  bolts(lip, up, 0.009);
  for (let k = 0; k < 3; k++) {
    const t = (k + 1) / 4;
    const a = lerp(trace[1], trace[2], t).add(v(0, 0.013, 0));
    const b = a.add(p(0.105, 0, -0.117));
    const c = b.add(p(0.086, -0.014, -0.029));
    rod(rim, a, b, 0.004, 0.003, 6);
    rod(rim, b, c, 0.003, 0.003, 6);
  }
  const rimTop = points([
    [2.222, 0.746, -0.312],
    [2.88, 0.713, -0.193],
    [3.163, 0.671, -0.514],
    [2.884, 0.734, -0.939],
    [2.318, 0.775, -1.116],
    [2.14, 0.764, -0.858],
  ]);
  const foot = rimTop.map((a) => a.add(v(0, -0.159, 0)));
  const inner = inset(rimTop, 0.216);
  const well = inset(inner, 0.066, v(0, -0.06, 0));
  bridge(plate, foot, rimTop);
  bridge(alloy, rimTop, inner);
  bridge(seam, inner, well);
  face(vein, well);
  bolts(inset(rimTop, 0.127), up, 0.011);
  for (let j = 0; j < 7; j++) {
    const t = (j + 0.64) / 7.5;
    const a = lerp(well[0], well[1], t).add(v(0, 0.012, 0));
    const b = lerp(well[4], well[3], t).add(v(0, 0.012, 0));
    rod(plate, a, b, 0.023, 0.019, 6);
    for (let k = 0; k < 3; k++) {
      const start = lerp(a, b, 0.076 + k * 0.302).add(v(0, 0.022, 0));
      const end = lerp(a, b, 0.261 + k * 0.302).add(v(0, 0.022, 0));
      strip(start, end, 0.007, 0.105, (j + k) % 3 ? red : rim);
    }
  }
  const brace = armor(
    plate,
    [
      [2.918, 0.626, -1.053],
      [3.198, 0.612, -0.994],
      [3.42, 0.606, -0.557],
      [3.222, 0.597, -0.29],
      [3.126, 0.611, -0.417],
    ],
    0.053,
  );
  bolts(brace, up);
}
