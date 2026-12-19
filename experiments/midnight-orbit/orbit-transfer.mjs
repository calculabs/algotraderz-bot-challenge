// The runners split first, then the camera follows the champion through the jump.
// Keep both formations on the same clock as the jump shader.
const smooth = (x) => {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
};

export function orbitTransfer(seconds, toMain) {
  const cut = toMain ? 2.12 : 1.24;
  const duration = cut + (toMain ? 1.5 : 1.8);
  const arriving = seconds >= cut;
  const main = arriving === toMain;
  const away = Math.abs(seconds - cut);
  // The shader changes worlds at 0.51, inside the brightest part of the flash.
  const sky = main ? 0.509 - 0.509 * smooth(away / 0.67) : 0.51 + 0.49 * smooth(away / 0.67);
  return { main, sky, arriving, seconds, cut, duration };
}

export function flyTransfer(frame, champion, aspect, flight) {
  const { main, arriving, seconds, cut, duration } = flight;
  const remaining = duration - seconds;
  let wing = 0;
  for (const [id, p] of frame) {
    if (id === champion) {
      // Keep the champion in the same spot through the flash. Its engines
      // flare after the split, then the camera catches it ahead of the wings.
      const span = arriving ? 1.04 : main ? 0.94 : 0.56;
      const jump = smooth(1 - Math.abs(seconds - cut) / span);
      const bank = Math.sin(Math.PI * jump);
      p.d = 1 / ((1 - jump) / p.d + jump / 44);
      p.x *= 1 - jump;
      p.y += (0.05 - p.y) * jump + 0.032 * bank;
      p.pitch += (0.24 - p.pitch) * jump + 0.13 * bank;
      p.roll = p.roll * (1 - jump) + (arriving ? 0.28 : -0.36) * bank;
      p.yaw *= 1 - jump;
      p.thrust += (3.2 - p.thrust) * jump + 0.75 * bank;
      continue;
    }
    const side = main && !arriving ? (wing ? -1 : 1) : Math.sign(p.x) || 1;
    const delay = 0.14 * wing++;
    if (!main && !arriving) {
      // Roll into opposite turns, then accelerate past the camera on either side.
      const t = seconds - delay;
      const turn = smooth(t / 1.06);
      const bank = Math.sin(Math.PI * turn);
      const pass = smooth((t - 0.48) / 1.02);
      p.yaw -= side * (2.87 * turn);
      p.roll -= side * (0.99 * bank + 0.23 * turn);
      p.pitch += 0.24 * bank;
      p.x += side * (0.071 * aspect * bank + (0.57 * aspect + 0.62) * pass * pass);
      p.y += 0.064 * bank + 0.09 * pass;
      p.d /= 1 + 1.85 * pass;
      p.thrust += 1.4 * turn;
    } else if (arriving) {
      // Catch the returning pair below the camera and glide into their new slots.
      const offset = smooth((remaining - delay) / (duration - cut - delay));
      const bank = Math.sin(Math.PI * offset);
      p.x += side * (0.56 * aspect * offset + 0.08 * Math.min(aspect, 1) * bank);
      p.y -= 0.76 * offset * offset;
      p.d /= 1 + 0.56 * offset;
      p.yaw += side * 0.42 * bank;
      p.roll += side * 0.78 * bank;
      p.pitch += 0.43 * bank;
      p.thrust += 1.38 * offset + 0.41 * bank;
    } else {
      // Returning to Victory Orbit, break upward into the jump.
      const climb = smooth((seconds - delay) / (cut - delay));
      p.y += 0.39 * climb;
      p.x += side * 0.12 * aspect * Math.sin(climb * Math.PI);
      p.d *= 1 + 5 * climb * climb;
      p.roll -= side * 0.75 * Math.sin(climb * Math.PI);
      p.pitch += 0.46 * climb;
      p.thrust += 1.8 * climb;
    }
  }
}
