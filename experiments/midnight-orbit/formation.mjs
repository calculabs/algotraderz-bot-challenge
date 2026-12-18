// Rotate the triangle toward the selected wing. The leader always turns away
// from the incoming ship, and the far wing crosses behind both of them.
export function orbitSeats(ids, selected, previous) {
  const wings = ids.filter((id) => id !== selected);
  if (ids.length === 3 && ids.every((id) => previous.includes(id))) {
    const pivot = previous.indexOf(selected);
    return previous.slice(pivot).concat(previous.slice(0, pivot));
  }
  return [selected, ...wings];
}

export function passingArc(incoming, outgoing, count, portrait) {
  if (outgoing) return -0.185;
  if (incoming) return count === 2 ? (portrait ? 0.126 : 0.165) : -0.015;
  // Leave the status bar clear on a narrow screen.
  return portrait ? 0.077 : 0.215;
}

// All six fitted hulls, including their hinged fins, stay within radius 2.60.
// Reserve extra clearance for the 5.5% hover scale and 0.24-unit hover lift.
export const clearance = 5.8;

// The flight camera projects a ship at (x*d, y*d, -focal*d). Resolve close
// approaches in that space so an extreme zoom or steering input can't put
// two hulls in the same place. Leave depth and the camera zoom curve intact.
export function separateShips(frame, focal) {
  const pilots = [...frame.values()];
  for (let pass = 0; pass < 10; pass++) {
    let moved = false;
    for (let i = 0; i < pilots.length; i++) {
      const a = pilots[i];
      for (let j = i + 1; j < pilots.length; j++) {
        const b = pilots[j];
        const dz = (b.d - a.d) * focal;
        if (Math.abs(dz) >= clearance) continue;
        const dx = b.x * b.d - a.x * a.d;
        const dy = b.y * b.d - a.y * a.d;
        const gap = Math.hypot(dx, dy);
        const target = Math.sqrt(clearance ** 2 - dz ** 2);
        if (gap >= target - 0.0001) continue;
        const push = (target - gap) / 2;
        const x = gap ? dx / gap : 1;
        const y = gap ? dy / gap : 0;
        a.x -= (x * push) / a.d;
        a.y -= (y * push) / a.d;
        b.x += (x * push) / b.d;
        b.y += (y * push) / b.d;
        moved = true;
      }
    }
    if (!moved) break;
  }
}
