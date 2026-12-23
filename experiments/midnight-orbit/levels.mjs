import { podiumOf } from '../../src/leaderboard.mjs';
// The live deck follows the ranked field. Simulation can also sort just the deck.
export function levels(ranking, metric = 'week_pnl', cap = 3) {
  const podium = podiumOf(
    ranking.filter((r) => r.rank > 0),
    cap,
  );
  const orbit = [],
    results = [],
    waiting = [];
  for (const row of ranking) {
    if (podium.includes(row)) orbit.push(row.id);
    else if (row.rank > 0 && Number.isFinite(row.week_pnl)) results.push(row);
    else waiting.push(row.id);
  }
  if (metric) results.sort((a, b) => b[metric] - a[metric] || a.rank - b.rank);
  return { orbit, hangar: [...results.map((r) => r.id), ...waiting], scored: results.length };
}

// Balance each section separately so the first idle account starts a new
// row, even when the previous row has space.
export function deckLayout(ids, width, height, scored = ids.length) {
  const base = width < 640 ? 2 : width < 1060 ? 3 : 4;
  // Grow both dimensions together on busy decks, favoring columns in landscape.
  const limit = Math.max(base, Math.round(Math.sqrt((ids.length * width) / height)));
  const lines = [];
  for (const section of [ids.slice(0, scored), ids.slice(scored)]) {
    const total = Math.ceil(section.length / limit);
    for (let i = 0; i < total; i++) {
      lines.push(
        section.slice(
          Math.ceil((i * section.length) / total),
          Math.ceil(((i + 1) * section.length) / total),
        ),
      );
    }
  }
  const counts = lines.map((line) => line.length);
  const cols = Math.max(1, ...counts);
  const deck = lines.flatMap((line, row) =>
    line.map((id, i) => ({
      id,
      row,
      x: 0.5 + ((i - (line.length - 1) / 2) * 0.94) / cols,
    })),
  );
  return {
    deck,
    cols,
    rows: lines.length || 1,
    counts,
  };
}

// One continuous sweep through Launch. Start tipping forward while the
// overhead zoom is still braking and come to rest only at Deck.
export function arrivalView(seconds) {
  const t = Math.max(0, Math.min(1, seconds / 2));
  const angle = 2 * (1 - t * t * (3 - 2 * t));
  return { angle, preset: Math.round(angle), done: t === 1 };
}

// Interpolate through all three calibrated pitches with no rate change
// at Launch. The yaw and idle blends also meet with matching slopes.
export function deckPose(step, small) {
  const launchPitch = small ? 0.94 : 0.81;
  const bend = (Math.PI / 2 + 0.445) / 2 - launchPitch;
  return {
    pitch: 0.445 + step * (launchPitch - 0.445 + bend * (step - 1)),
    launch: 1 - Math.max(0, 1 - step) ** 2,
    above: Math.max(0, step - 1) ** 2,
  };
}

// The floor shader, nameplates, picking and 3D hulls share these normalized
// screen coordinates throughout the camera move.
export function deckCamera(deck, width, height, tilt) {
  const aspect = width / height;
  const short = height <= 510;
  const lift = short ? 0.052 : width <= 680 ? 0.018 : width < 1180 || height < 730 ? 0.04 : 0.11;
  const top = Math.max(0.335 - tilt * lift, !short && width <= 680 ? 185 / height : 0);
  const bottom = short ? 0.826 : width <= 680 ? Math.min(0.874, 1 - 118 / height) : 0.874;
  const rowHeight = (bottom - top) / deck.rows;
  const spacing = Math.min((0.94 * aspect) / deck.cols, 0.56);
  const sideSize = Math.min(spacing, rowHeight * 1.73, short ? 0.49 : 0.53);
  const faceSize = Math.min(spacing, rowHeight * 0.99, 0.43);
  const size = sideSize + (faceSize - sideSize) * tilt;
  const radius = Math.min(size * 0.425, rowHeight * (0.76 - 0.405 * tilt));
  const hullY = rowHeight * (0.35 + 0.026 * tilt);
  const padY = hullY + Math.min(rowHeight * 0.29, radius * 0.44) * (1 - tilt);
  const labelY = rowHeight * (short ? 0.8 : 0.84);
  return { top, rowHeight, hullY, labelY, padY, radius, size, tilt };
}

// Foreshortening and a slight fan match the original launch camera.
// Each row supplies the same pad coordinates to the shader and the hulls.
export function projectRows(deck, camera, width, height) {
  const ar = width / height;
  const { top, rowHeight, hullY, padY, labelY, radius, size, tilt } = camera;
  const perspective = Math.sin(tilt * Math.PI);
  return deck.counts.map((count, row) => {
    const front = deck.rows === 1 ? 0 : row / (deck.rows - 1) - 0.5;
    const spread = 1 + perspective * (front * 0.22 - 0.066);
    const scale = 1 + perspective * (front * 0.25 - 0.068);
    const y = top + row * rowHeight;
    return {
      count,
      spacing: (0.94 / deck.cols) * spread,
      size: size * scale,
      center: y + hullY,
      label: y + labelY,
      pad: y + padY,
      radius: Math.min(radius * scale, ((0.441 * ar) / deck.cols) * spread),
    };
  });
}

// Deck floor stripes converge at y = .335 - .18. Babylon aims each ship
// locally at the eye, so undo the off-axis projection when solving its yaw.
// The physical Explore floor already projects parallel headings correctly.
export function laneAngle(x, center, focal, pitch) {
  const y = 0.5 - center;
  const slope = x / (center - 0.155);
  const length = Math.hypot(x, y, focal);
  return Math.atan2(slope * length * focal * Math.sin(pitch), focal * focal + x * x + slope * x * y);
}
