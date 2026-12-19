import assert from 'node:assert/strict';
import test from 'node:test';
import { weekSchedule } from '../../src/calendar.mjs';
import { rankingFor, official } from './telemetry.mjs';
import { finalBoard, replayFrames, untilRollover } from './victory.mjs';
import { flyTransfer, orbitTransfer } from './orbit-transfer.mjs';
import { levels } from './levels.mjs';

const close = new Date('2026-12-18T22:00:00Z');
const schedule = weekSchedule(close);
function pilot(name, profits, extra = {}) {
  const pnl = profits.reduce((a, b) => a + b, 0);
  const days = {};
  for (const [i, value] of profits.entries()) {
    days[i + 1] = { pnl: value, trades: Number(!!value), traded: !!value };
  }
  return {
    name,
    url: name,
    account_size: 50000,
    days,
    days_traded: profits.filter(Boolean).length,
    overall: { pnl, return_pct: pnl / 500, trades: profits.filter(Boolean).length },
    ...extra,
  };
}
const snapshot = {
  week: { start: schedule.weekStart },
  generated_at: close.toISOString(),
  rows: [
    pilot('Comeback', [100, -125, 0, 0, 800]),
    pilot('Early', [400, 0, 0, 0, 200]),
    pilot('Out', [500, 0, 0, 0, 500], {
      drawdown: { breached: true, breach_date: '2026-12-16', cushion: -10, mll: 2000 },
    }),
    pilot('Idle', [0, 0, 0, 0, 0], { days_traded: 1 }),
  ],
};

test('Friday waits for a complete, current-week post-close board', () => {
  assert.equal(finalBoard(snapshot, weekSchedule(new Date(+close - 1))), null);
  assert.equal(
    finalBoard({ ...snapshot, generated_at: new Date(+close - 1).toISOString() }, schedule),
    null,
  );
  assert.equal(finalBoard({ ...snapshot, week: { start: 'old' } }, schedule), null);
  for (const bad of [{ source: 'error' }, { stale: true }]) {
    assert.equal(finalBoard({ ...snapshot, rows: [...snapshot.rows, bad] }, schedule), null);
  }
  assert.equal(finalBoard(snapshot, schedule).champion, 'Comeback');
  const none = finalBoard({ ...snapshot, rows: snapshot.rows.slice(2) }, schedule);
  assert.equal(none.champion, undefined);
  assert.deepEqual(replayFrames(none), []);
});

test('cumulative closes respect breach dates, inactive days and final standings', () => {
  const copy = structuredClone(snapshot);
  const board = finalBoard(snapshot, schedule);
  const frames = replayFrames(board);
  const ranks = frames.map((frame) => rankingFor(frame, official));
  assert.deepEqual(
    ranks.map((r) => r[0].name),
    ['Out', 'Out', 'Early', 'Early', 'Comeback'],
  );
  assert.equal(ranks[3].find((r) => r.name === 'Comeback').pnl, -25);
  assert.equal(ranks[3].find((r) => r.name === 'Comeback').return_pct, -0.05);
  assert.equal(ranks[3].find((r) => r.name === 'Comeback').trades, 2);
  assert.equal(ranks[0][0].drawdown.cushion, undefined);
  assert.deepEqual(ranks[4], rankingFor(board, official));
  assert.deepEqual(snapshot, copy);
});

test('owner limit applies to the replay and the largest dollar result need not win', () => {
  const rows = [
    pilot('A', [0, 1000], { owner: 'a' }),
    pilot('B', [0, 900], { owner: 'a' }),
    pilot('C', [0, 800]),
    pilot('D', [0, 700]),
    pilot('E', [0, 1200], {
      account_size: 150000,
      overall: { pnl: 1200, trades: 1, return_pct: 0.8 },
    }),
  ];
  const board = finalBoard({ ...snapshot, rows }, schedule);
  assert.equal(board.champion, 'A');
  for (const frame of replayFrames(board)) {
    assert.notEqual(frame.replay, 1);
    assert.deepEqual(levels(rankingFor(frame, official), null, 1).orbit, [0, 2, 3]);
  }
});

test('celebration ends when registration reopens, two hours before Sunday open', () => {
  const sunday = Date.parse('2026-12-20T21:00:00Z');
  assert.equal(untilRollover(schedule, sunday - 1000), '0h 1m');
  assert.equal(untilRollover(schedule, sunday), '');
  assert.equal(weekSchedule(new Date(sunday)).phase, 'pre');
  assert.equal(finalBoard(snapshot, weekSchedule(new Date(sunday))), null);
});

test('the champion leads the full podium through the jump and settles first', () => {
  const pose = (x, d) => ({ x, y: -0.08, d, pitch: 0.3, yaw: 0, roll: 0, thrust: 1 });
  const formation = () => new Map([[6, pose(0, 9)], [0, pose(-0.3, 17)], [4, pose(0.3, 17)]]);
  for (const toMain of [true, false]) {
    const { cut, duration } = orbitTransfer(0, toMain);
    const frameAt = (t) => {
      const frame = formation();
      flyTransfer(frame, 6, 1, orbitTransfer(t, toMain));
      return frame;
    };
    const lead = frameAt(cut).get(6);
    assert.equal(lead.d, 44);
    assert.ok(lead.thrust > 3);
    assert.ok(Math.abs(frameAt(cut - 0.001).get(6).d - lead.d) < 0.01);
    const arriving = frameAt(cut + 1.05);
    assert.deepEqual(arriving.get(6), formation().get(6));
    assert.ok(arriving.get(0).x < -0.3 && arriving.get(4).x > 0.3);
    assert.deepEqual(frameAt(duration), formation());
  }
});

test('both runners bank outward, leaving the champion alone before the jump', () => {
  for (const aspect of [0.46, 1.8]) {
    const pose = (x) => ({ x, y: 0, d: 18, pitch: 0, yaw: 0, roll: 0, thrust: 1 });
    const frame = new Map([[6, pose(0)], [0, pose(-0.3 * aspect)], [4, pose(0.3 * aspect)]]);
    flyTransfer(frame, 6, aspect, orbitTransfer(1.54, true));
    assert.deepEqual(frame.get(6), pose(0));
    assert.ok(frame.get(0).yaw > 2.5 && frame.get(4).yaw < -2.5);
    assert.ok(frame.get(0).x < -aspect / 2 && frame.get(4).x > aspect / 2);
  }
});

test('sky and formation switch together under the flash in both directions', () => {
  for (const toMain of [true, false]) {
    const start = orbitTransfer(0, toMain);
    assert.equal(start.main, !toMain);
    assert.equal(orbitTransfer(start.duration, toMain).main, toMain);
    for (let t = 0; t <= start.duration; t += 1 / 60) {
      const flight = orbitTransfer(t, toMain);
      assert.equal(flight.sky < 0.51, flight.main);
      assert.ok(flight.sky >= 0 && flight.sky <= 1);
    }
  }
});
