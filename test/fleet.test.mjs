import assert from 'node:assert/strict';
import test from 'node:test';
import { awardWeek, designOf, recordKey, trackFlights } from '../src/fleet.mjs';
import { buildRow, rankByScope } from '../src/leaderboard.mjs';
import { fetchRoster } from '../src/roster.mjs';

const pilot = { name: 'Pilot', url: 'https://example.org/stats?share=11', owner: 'u1' };
const weekly = (trades, pnl) => ({ trades, pnl, return_pct: pnl / 500 });

test('design follows the same account through day tabs, rank and name changes', () => {
  const original = designOf(pilot);
  assert.deepEqual(designOf({ ...pilot, name: 'Other', rank: 3 }), original);
  const ship = { hull: 'oracle', underbelly: 'midnight', engine: 'iris', lights: 'pearl', canopy: 'amber', primary: 'midnight', accent: 'ice' };
  const row = buildRow(
    { ...pilot, ship },
    11,
    { overall: weekly(3, 300), days_traded: 1 },
    { source: 'live' },
  );
  for (const scope of ['overall', 1, 2]) assert.deepEqual(designOf(rankByScope([row], scope)[0]), ship);
  assert.deepEqual(designOf({ ...pilot, ship: { hull: 'constructor', engine: '__proto__' } }), original);
});

test('dark hull finishes and canopy tints are independent of the accent palette', () => {
  const old = designOf({ ...pilot, ship: { primary: 'graphite' } });
  assert.equal(old.canopy, 'ocean');
  assert.equal(old.underbelly, 'midnight-steel');
  assert.deepEqual(designOf({ ...pilot, ship: { ...old, underbelly: 'constructor' } }), old);
  const ship = { ...old, primary: 'obsidian', canopy: 'jade' };
  assert.deepEqual(designOf({ ...pilot, ship: { ...ship, accent: 'obsidian' } }), ship);
  assert.equal(designOf({ ...pilot, ship: { ...ship, canopy: 'invalid' } }).canopy, 'ocean');
});

test('legacy lights inherit the saved engine until the two colors are edited independently', () => {
  const old = designOf({ ...pilot, ship: { engine: 'rose' } });
  assert.equal(old.lights, 'rose');
  assert.equal(designOf({ ...pilot, ship: { ...old, engine: 'ice' } }).lights, 'rose');
  assert.equal(designOf({ ...pilot, ship: { ...old, lights: 'graphite' } }).engine, 'rose');
  assert.equal(designOf({ ...pilot, ship: { ...old, lights: '__proto__' } }).lights, 'rose');
});

test('trade and high effects require fresh observations of the same account in the same week', () => {
  let previous;
  const poll = (trades, pnl, now, week = 'week1', source = 'live') => {
    const data = { week: { start: week }, rows: [{ ...pilot, overall: weekly(trades, pnl), source }] };
    trackFlights(data, previous, now);
    previous = data;
    return data.rows[0].flight;
  };
  assert.equal(poll(3, 80, 1).ignition, undefined);
  assert.equal(poll(4, 40, 2).ignition, 2);
  assert.equal(poll(4, 40, 3).pulse, undefined);
  assert.equal(poll(0, 0, 4, 'week1', 'error').peak, 80);
  assert.equal(poll(5, 65, 5).pulse, undefined);
  assert.equal(poll(6, 95, 6).pulse, 6);
  assert.equal(poll(6, 95, 7).ignition, 6);
  assert.equal(poll(1, 10, 8, 'week2').pulse, undefined);
});

test('wins are idempotent, consecutive across DST, and retained after missing a week', () => {
  const row = { ...pilot, overall: weekly(1, 30) };
  const key = recordKey(row);
  let records = awardWeek({}, [row], row, '2026-03-01T23:00:00Z');
  records = awardWeek(records, [row], row, '2026-03-01T23:00:00Z');
  assert.equal(records[key].wins, 1);
  records = awardWeek(records, [row], row, '2026-03-08T22:00:00Z');
  assert.equal(records[key].streak, 2);
  records = awardWeek(records, [row], row, '2026-03-22T22:00:00Z');
  assert.equal(records[key].streak, 1);
  assert.equal(records[key].best, 2);
  assert.equal(records[recordKey({ ...row, owner: 'someone-else' })], undefined);
  assert.equal(records[recordKey({ ...row, url: 'another-link' })], undefined);
});

test('roster accepts current and legacy bot responses and decorates seeded feeds', async (t) => {
  const seed = { name: 'Seed', url: 'https://example.org/share.html?feed=a' };
  const entry = { ...pilot, ship: { hull: 'phantom' }, slot: 2 };
  let data = [entry];
  t.mock.method(globalThis, 'fetch', async () => Response.json(data));
  assert.equal((await fetchRoster([seed])).length, 2);
  data = { roster: [entry], designs: { [recordKey(seed)]: { hull: 'oracle' } }, seeds: { [recordKey(seed)]: { wins: 3 } } };
  const [feed, account] = await fetchRoster([seed]);
  assert.equal(feed.record.wins, 3);
  assert.equal(feed.ship.hull, 'oracle');
  assert.equal(account.ship.hull, 'phantom');
  assert.equal(account.slot, 2);
});

test('the live roster downloads while the seed loads and still honors seed and outage rules', async (t) => {
  const seed = { name: 'Seed', url: 'https://example.org/share.html?feed=a' };
  let resolveSeed;
  const pending = new Promise((resolve) => { resolveSeed = resolve; });
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json([pilot]));
  const roster = fetchRoster(pending);
  assert.equal(request.mock.callCount(), 1);
  resolveSeed([seed]);
  assert.deepEqual((await roster).map((p) => p.name), ['Seed', pilot.name]);
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.deepEqual(await fetchRoster(pending), [seed]);
  await assert.rejects(fetchRoster(pending, undefined, { strict: true }), /Roster unavailable/);
  await assert.rejects(fetchRoster(Promise.reject(Error('No seed'))), /No seed/);
});
