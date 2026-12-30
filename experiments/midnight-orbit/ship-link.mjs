import { afterglowHull, mobiusHull, zandoHull, hulls } from '../../src/fleet.mjs';

// Public ship names stay independent of rank and account display names.
function slug(row) {
  const hull = row.ship.hull;
  if (hull === mobiusHull) return 'foldwalker';
  if (hull === afterglowHull) return 'stealthscape';
  if (hull === zandoHull) return 'event-horizon';
  return hull;
}

// Separate duplicate hulls without putting a Discord ID or stats URL in the link.
// This is a routing key only. Ambiguous matches must never open a different pilot.
function slotKey(row) {
  const key = row.owner && row.slot ? row.owner + '/' + row.slot : row.url;
  let hash = 2166136261;
  for (const c of key) hash = Math.imul(hash ^ c.codePointAt(0), 16777619);
  return (hash >>> 0).toString(36);
}

export function shipHash(row, rows) {
  const base = '#ship/' + slug(row);
  const shared = Object.hasOwn(hulls, row.ship.hull) ||
    rows.some(other => other.url !== row.url && slug(other) === slug(row));
  return shared ? base + '/' + slotKey(row) : base;
}

export function linkedShip(hash, rows) {
  const match = /^#ship\/([a-z0-9-]+)(?:\/([a-z0-9]+))?$/.exec(hash);
  if (!match) return;
  // Keep previously shared Möbius links working.
  const name = match[1] === mobiusHull ? 'foldwalker' : match[1];
  const matches = rows.filter(row =>
    slug(row) === name && (!match[2] || slotKey(row) === match[2]));
  if (matches.length === 1) return matches[0];
}
