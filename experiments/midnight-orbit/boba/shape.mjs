// Local +Z points forward. All three tea tanks share a circular section,
// so the glass, free surface and pearl constraints follow the same profile.
export const tanks = [
  { x: 0, y: 0, z: 4.47, length: 7.97, scale: 1, count: 22 },
  ...[-1, 1].map((side) => ({
    x: side * 3.014,
    y: 0.129,
    z: 0.713,
    length: 1.64,
    scale: 0.55,
    count: 6,
  })),
];
export function section(tank, t) {
  const r = Math.sqrt(Math.max(0, 4 * t * (1 - t)));
  if (tank.x) return [tank.y, 0.82 * r];
  // The bow and keel are two elliptical arcs meeting vertically at the
  // nose. Carry the deepest point back under the cockpit before tapering.
  const arch = (peak) => Math.sqrt(Math.max(0, 1 - (t / peak - 1) ** 2));
  const top = -0.304 + 1.858 * arch(0.263);
  const bottom = -0.304 - 1.498 * arch(0.239);
  const stern =
    0.48 * t ** 4 -
    0.135 * Math.exp(-(((t - 0.863) / 0.089) ** 2)) +
    0.164 * Math.exp(-(((t - 0.608) / 0.111) ** 2));
  const waist =
    0.079 * Math.exp(-(((t - 0.429) / 0.111) ** 2)) +
    0.18 * t +
    1.58 * r * (1.4 - 1.36 * t) +
    0.056 * r * Math.exp(-(((t - 0.657) / 0.094) ** 2)) -
    0.097 * r * Math.exp(-(((t - 0.838) / 0.093) ** 2));
  const u = Math.min(1, Math.max(0, (t - 0.19) / 0.257));
  const blend = u * u * (3 - 2 * u);
  return [
    (top + bottom) * 0.5 * (1 - blend) + stern * blend,
    (top - bottom) * 0.5 * (1 - blend) + waist * blend,
  ];
}

// Both the mist and the tapioca should leave the same canted nozzle.
export const nozzleCant = 0.298;
export function outlet(tank) {
  return {
    x: tank.x + Math.sign(tank.x) * 0.989 * Math.cos(nozzleCant),
    y: tank.y,
    z: tank.z - tank.length / 2 - 0.989 * Math.sin(nozzleCant),
  };
}
