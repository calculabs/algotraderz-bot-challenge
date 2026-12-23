import { designOf, trackFlights } from '../../src/fleet.mjs';
import { rankByScope } from '../../src/leaderboard.mjs';
export const feed = 'https://calculabs.github.io/algotraderz-bot-challenge/data/leaderboard.json';
const money = (n) => Math.round(n * 100) / 100;
const pct = (v, s) => Math.round((v * 1e6) / s) / 1e4;
export const safe = (url) => {
  try {
    const a = new URL(url);
    return (
      ((a.origin === 'https://calculabs.github.io' &&
        a.pathname === '/algotraderz-bot-challenge/share.html') ||
        (a.origin === 'https://topstepx.com' && a.pathname === '/share/stats')) &&
      !a.username &&
      !a.password
    );
  } catch {
    return false;
  }
};
// Only import the public display fields and each account's public stats link.
export function clean(d) {
  if (!d.week?.start || !d.schedule || !Number.isFinite(Date.parse(d.generated_at)))
    throw Error('Invalid timestamp');
  const seen = new Set();
  const day = d.schedule.currentDay;
  const metrics = (m) =>
    m &&
    Object.fromEntries(['pnl', 'return_pct', 'trades', 'mfe', 'mae', 'traded'].map((k) => [k, m[k]]));
  const rows = d.rows
    .filter((r) => safe(r.url) && !seen.has(r.url) && seen.add(r.url))
    .map((r) => ({
      name: r.name,
      url: r.url,
      ship: designOf(r),
      record: r.record || {},
      account_size: r.account_size,
      source: r.source,
      drawdown: r.drawdown
        ? { mll: r.drawdown.mll, cushion: r.drawdown.cushion, breached: !!r.drawdown.breached }
        : null,
      overall: metrics(r.overall) || {},
      days_traded: r.days_traded,
      days: { [day]: metrics(r.days?.[day]) },
    }));
  if (!rows.length) throw Error('No current entries');
  return {
    week: { start: d.week.start },
    generated_at: d.generated_at,
    schedule: { currentDay: day },
    rows,
  };
}
export function simulation(snapshot) {
  const s = structuredClone(snapshot);
  for (const [i, r] of s.rows.entries()) {
    r.source = 'simulation';
    if (!r.account_size) r.account_size = 150000;
    if (!r.drawdown?.mll) r.drawdown = { mll: 2000, cushion: 2000, breached: false };
    if (i === 1) r.record = { wins: 3, best: 2, weeks: 5 };
  }
  for (const hull of ['phantom', 'spectre']) {
    const r = {
      name: 'Demo • ' + hull[0].toUpperCase() + hull.slice(1),
      url: 'demo:' + hull,
      source: 'simulation',
      account_size: 150000,
      record: {},
      ship:
        hull === 'phantom'
          ? {
              hull,
              primary: 'graphite',
              accent: 'iris',
              canopy: 'smoke',
              lights: 'iris',
              engine: 'iris',
            }
          : { hull, primary: 'cobalt', accent: 'solar', lights: 'solar', engine: 'solar' },
    };
    resetIdle(r, s.schedule.currentDay);
    s.rows.push(r);
  }
  return s;
}
function resetIdle(r, day) {
  const mll = r.drawdown?.mll || 4500;
  r.overall = { pnl: 0, return_pct: 0, trades: 0, mfe: 0, mae: 0 };
  r.days = { [day]: { ...r.overall, traded: false } };
  r.drawdown = { cushion: mll, mll, breached: false };
  r.days_traded = 0;
}
export const active = (r) => r.rank > 0 && r.traded && !r.drawdown?.breached && r.source !== 'error';
// The tank represents one loss limit. Gains can add more room than that,
// and a recovered balance cannot undo a breach earlier in the week.
export function fuelReserve({ drawdown: dd, source }) {
  if (source === 'error' || !Number.isFinite(dd?.mll) || dd.mll <= 0) return null;
  if (dd.breached) return { level: 0, state: 'depleted' };
  if (!Number.isFinite(dd.cushion)) return null;
  const level = Math.min(1, Math.max(0, dd.cushion / dd.mll));
  return { level, state: level < 0.1 ? 'critical' : level < 0.25 ? 'low' : 'nominal' };
}
export const official = { scope: 'overall', metric: 'pct', label: 'Week' };
export function scored(data, previous, now = Date.now(), view = official) {
  trackFlights(data, previous, now);
  return rankingFor(data, view);
}
export function rankingFor(data, { scope, metric }) {
  const byURL = new Map(data.rows.map((r, i) => [r.url, i]));
  // Match Discord's positive-trade rule even if a feed sent an empty daily record.
  const rows = data.final && scope === 'overall'
    ? data.rows.map(r => r.overall?.trades > 0 ? r : { ...r, days_traded: 0 })
    : data.rows;
  const sorted = rankByScope(rows, scope, data.schedule.currentDay, metric);
  return sorted.map((r) => ({ ...r, id: byURL.get(r.url), rank: active(r) ? r.rank : null }));
}
export function simulate(data, id, event) {
  const next = structuredClone(data),
    r = next.rows[id],
    day = next.schedule.currentDay;
  if (event === 'idle') {
    resetIdle(r, day);
    return next;
  }
  if (r.drawdown?.breached) resetIdle(r, day);
  const dd = r.drawdown,
    week = r.overall,
    session = (r.days[day] ??= {});
  const size = r.account_size,
    old = week.pnl ?? 0;
  let change = 0;
  switch (event) {
    case 'trade':
      break;
    case 'gain':
      change = Math.max(old, r.flight?.peak || 0, week.mfe || 0) + size * 0.0035 - old;
      break;
    case 'loss':
      change = -Math.max(size * 0.0032, old + size * 0.0024);
      break;
    case 'pass': {
      const best = Math.max(
        0,
        ...next.rows.filter((s) => !s.drawdown?.breached).map((s) => s.overall.return_pct || 0),
      );
      change = ((best + 0.18) * size) / 100 - old;
      break;
    }
    case 'risk':
      change = dd.mll * 0.12 - dd.cushion;
      break;
    case 'breach':
      change = -dd.cushion;
      break;
    default:
      throw Error('unknown scenario');
  }
  if (event === 'loss') change = Math.max(-dd.cushion * 0.92, change);
  const delta = money(change);
  for (const m of [week, session]) {
    m.pnl = money((m.pnl || 0) + delta);
    m.return_pct = pct(m.pnl, size);
    m.trades = (m.trades || 0) + 1;
    m.mfe = Math.max(m.mfe || 0, m.pnl);
    m.mae = Math.min(m.mae || 0, m.pnl);
  }
  if (!session.traded) r.days_traded = (r.days_traded || 0) + 1;
  session.traded = true;
  dd.cushion = money(Math.min(dd.mll, Math.max(0, dd.cushion + delta)));
  dd.breached = event === 'breach' || dd.cushion === 0;
  return next;
}
