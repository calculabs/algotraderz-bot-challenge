import { official, rankingFor } from './telemetry.mjs';

// Same acceptance criteria as the Friday bot. A live browser refresh, stale
// fallback or partial snapshot must never decide the weekend champion.
export function finalBoard(snapshot, schedule) {
  if (
    schedule.phase !== 'done' ||
    snapshot?.week?.start !== schedule.weekStart ||
    !(Date.parse(snapshot.generated_at) >= Date.parse(schedule.close)) ||
    !snapshot.rows?.length ||
    snapshot.rows.some((r) => r.source === 'error' || r.stale)
  )
    return null;
  const board = { ...snapshot, schedule, final: true, label: 'Final' };
  const winner = rankingFor(board, official).find((r) => r.rank === 1);
  if (winner) board.champion = winner.url;
  return board;
}

// Reconstruct cumulative closes using integer cents,
// the actual breach day, and the same percent precision as the live board.
// Don't leak Friday's excursions or remaining loss allowance into past days.
export function replayBoard(board, day) {
  const days = board.schedule.days.slice(0, day);
  const date = days.at(-1).date;
  const rows = board.rows.map((r) => {
    if (day === board.schedule.totalDays) return { ...r };
    const sessions = days.map((d) => r.days[d.day]).filter((d) => d?.traded);
    const pnl = sessions.reduce((n, d) => n + Math.round(d.pnl * 100), 0) / 100;
    const trades = sessions.reduce((n, d) => n + d.trades, 0);
    const dd = r.drawdown;
    return {
      ...r,
      flight: undefined,
      overall: {
        pnl,
        trades,
        return_pct: r.account_size ? Math.round((pnl / r.account_size) * 1e6) / 1e4 : null,
      },
      days_traded: sessions.length,
      drawdown: dd && {
        mll: dd.mll,
        breached: dd.breached && (!dd.breach_date || dd.breach_date <= date),
      },
    };
  });
  return { ...board, rows, replay: day, schedule: { ...board.schedule, currentDay: day } };
}

export function replayFrames(board) {
  if (!board.champion) return [];
  const frames = [];
  for (const d of board.schedule.days) {
    const frame = replayBoard(board, d.day);
    // A session before the first qualifying trade has no formation to show.
    if (rankingFor(frame, official).some((r) => r.rank === 1)) frames.push(frame);
  }
  return frames;
}

export function untilRollover(schedule, now = Date.now()) {
  const remaining = Date.parse(schedule.rollover) + 7 * 86400000 - now;
  const minutes = Math.ceil(remaining / 60000);
  if (minutes <= 0) return '';
  const days = Math.floor(minutes / 1440);
  return (days ? days + 'd ' : '') + (Math.floor(minutes / 60) % 24) + 'h ' + (minutes % 60) + 'm';
}
