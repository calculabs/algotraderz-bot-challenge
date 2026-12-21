// One reversible timeline. Doors must be completely clear before the first
// fighter moves. Recall brings the nearest fighter back through the gate first.
const smooth = (p) => {
  const u = Math.max(0, Math.min(1, p));
  return u * u * (3 - 2 * u);
};
const delay = 0.66,
  first = 0.71,
  flight = 2.72;
export const duration = first + 2 * delay + flight;
export const doorPosition = (t) => smooth(t / 0.68);

export function formation(t, index) {
  const u = Math.max(0, Math.min(1, (t - first - index * delay) / flight));
  const side = index - 1;
  const fan = smooth((u - 0.52) / 0.48);
  const bank = Math.sin(fan * Math.PI);
  const start = 0.87 - index * 0.51;
  const end = 5.78 - index * 0.84;
  const z = start + (end - start) * smooth(u);
  // Stay level until the tail clears the runway, then descend past the nose.
  const exit = smooth((z - 3.64) / (end - 3.64));
  return {
    x: side * fan * 0.095,
    y: -0.098 - exit * (0.26 - 0.082 * index),
    z,
    yaw: side * bank * 0.11,
    roll: -side * bank * 0.29,
    pitch: 0.14 * Math.sin(Math.PI * exit),
    burn: smooth(u / 0.16) * (1 - 0.13 * fan),
  };
}
