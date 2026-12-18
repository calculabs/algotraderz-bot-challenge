// Per-day + overall weekly metrics and ranking — all derived from the public API.
// Untiered account names can use an organizer-confirmed size keyed by public account ID.
//
// Standings can be viewed per day (each session's isolated P&L) or "overall"
// (cumulative across the week). The current, unfinished day shows in-motion P&L:
// its daily row updates as trades land, and `todaystats` overlays it live.

function toNum(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const n = Number(String(value ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
const round2 = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
// Percentage returns can be tiny (-$5 on $150k = -0.0034%); keep extra precision.
const round4 = (n) => (Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null);

// Account size drives the % return. Combine accounts encode it in their name
// ("50KTC-…", "100KTC-…", "150KTC-…"); practice ("PRAC-…") accounts are always 150k.
export function accountSizeFromName(name) {
  if (/^PRAC(?:-|$)/i.test(name)) return 150000;
  const m = String(name ?? "").match(/(\d+)\s*K/i);
  if (m) {
    const k = Number(m[1]);
    if (Number.isFinite(k) && k > 0) return k * 1000;
  }
  return null;
}

const pctOf = (pnl, size) => (size ? round4((pnl / size) * 100) : null);

// The API's totalPnL is GROSS; the account balance (and TopstepX's own calendar)
// use NET = gross - fees - commissions. On high-frequency, large-size days the fees
// are large, so we always rank on net P&L.
const netPnl = (r) => toNum(r.totalPnL) - toNum(r.totalFees) - toNum(r.totalCommissions);

// Net realized P&L of one trade row (TopstepX's /Statistics/trades shape, which a feed mirrors).
export const tradeNet = (t) => toNum(t.profitAndLoss) - toNum(t.fees) - toNum(t.commissions);

// The running net P&L over a window's closed trades in order, from 0 at the window's open: the
// highest it reached (MFE, >= 0) and the lowest (MAE, <= 0). Realized P&L only — TopstepX's public
// trades carry no prices, so no source here can see an open position's swing.
export function excursion(nets) {
  let cum = 0;
  let mfe = 0;
  let mae = 0;
  for (const n of nets) {
    cum += n;
    mfe = Math.max(mfe, cum);
    mae = Math.min(mae, cum);
  }
  return { mfe: round2(mfe), mae: round2(mae) };
}
const NO_EXCURSION = { mfe: null, mae: null };

// Challenge limits. The $25k Static Combine and XFA (LABS001) have a fixed floor.
export const MLL_BY_SIZE = { 25000: 1000, 50000: 2000, 100000: 3000, 150000: 4500 };

// Weekly-reset drawdown. To level old and new accounts, every account starts
// each competition week at its account size — prior-week balance never carries in — so
// everyone gets exactly MLL of room below their size when the week opens on Sunday.
//
// For trailing accounts, the loss-limit THRESHOLD trails the highest END-OF-DAY equity: it steps up only at a
// day's close on a new EOD high, and locks at the starting size once the account is up
// by the MLL. But a BREACH fires the instant INTRADAY equity touches the threshold,
// not at the close — an account can plunge past the line intraday and still close
// green (dr.feelgood, Day 1: -$25k intraday, closed +$4k). So we test each day's
// intraday equity low (`intradayLows[date]`, <= 0, relative to that day's open, from
// the realized trade stream) against the threshold set at the PRIOR end of day. A
// breach is PERMANENT: the account keeps trading (effectively a practice account) but
// is never "active" again, so a later recovery does NOT clear it.
//
// `weekDays` is the schedule's [{day, date}]; `days` is computeMetrics' per-day map
// (net P&L per day, including the live current-day overlay). Returns
// { mll, threshold, balance, cushion, breached, breach_date } in week-normalized terms
// (balance/threshold are "as if the week opened at the account size"), or null when
// the account size has no known MLL.
export function weeklyDrawdown(weekDays = [], days = {}, intradayLows = {}, accountSize, accountName = "") {
  const fixed = accountSize === 25000;
  // Other Labs products can share the $25k tier but have different limits.
  const program = fixed && accountName?.match(/\bLABS(\d+)\b/i);
  if (program && program[1] !== "001") return null;
  const mll = MLL_BY_SIZE[accountSize];
  if (!mll || !accountSize) return null;
  const start = accountSize;
  let cum = 0; // cumulative week net P&L as of the prior day's close
  let peak = start; // highest END-OF-DAY equity (never intraday)
  let threshold = start - mll;
  let breached = false;
  let breachDate = null;
  let traded = false;
  for (const { day, date } of weekDays) {
    const d = days[day];
    if (!d || !d.traded) continue;
    traded = true;
    const net = round2(d.pnl);
    // The limit doesn't trail intraday, so check the day's intraday equity low against
    // the threshold carried in from the prior end of day.
    const low = intradayLows[date] != null ? intradayLows[date] : Math.min(0, net);
    if (!breached && start + cum + low <= threshold + 0.005) {
      breached = true;
      breachDate = date;
    }
    cum = round2(cum + net);
    if (!fixed) {
      peak = Math.max(peak, start + cum);
      threshold = Math.min(start, peak - mll);
    }
  }
  if (!traded) {
    return { mll, threshold: round2(start - mll), balance: round2(start), cushion: round2(mll), breached: false, breach_date: null };
  }
  const equity = round2(start + cum);
  return { mll, threshold: round2(threshold), balance: equity, cushion: round2(equity - threshold), breached, breach_date: breachDate };
}

// todaystats may arrive as [] , [ {...} ] or {...}; pull the live current-day P&L.
function normalizeToday(t) {
  const row = Array.isArray(t) ? t[0] : t && typeof t === "object" ? t : null;
  return row && row.totalPnL != null ? row : null;
}

// weekDays: [{ day, date, state }] from the schedule. currentDay drives the live overlay.
// stats.trades is the window's trade rows in fill order, or null when they couldn't be read; a
// window without them shows no MFE/MAE rather than a made-up one.
export function computeMetrics(stats, weekDays = [], { currentDay = 0, confirmedAccountSizes } = {}) {
  const daily = [...(stats.daily || [])].filter((r) => r && r.tradeDay);
  const byDate = new Map(daily.map((r) => [String(r.tradeDay).slice(0, 10), r]));
  const balances = daily
    .sort((a, b) => String(a.tradeDay).localeCompare(String(b.tradeDay)))
    .map((r) => toNum(r.balance))
    .filter((b) => b > 0);
  const latestBalance = balances.length ? round2(balances[balances.length - 1]) : null;
  // An Express balance tracks gains and withdrawals, not the buying-power tier.
  // Never transfer a confirmation to another link, even for the same player.
  const confirmed = stats.accountId != null ? confirmedAccountSizes?.[stats.accountId] : null;
  const accountSize = accountSizeFromName(stats.accountName) ??
    (Number.isSafeInteger(confirmed) && confirmed > 0 ? confirmed : null);
  const today = normalizeToday(stats.todaystats);
  let netsByDate = null;
  if (Array.isArray(stats.trades)) {
    netsByDate = new Map();
    for (const t of stats.trades) {
      const date = String(t.tradeDay ?? "").slice(0, 10);
      if (!netsByDate.has(date)) netsByDate.set(date, []);
      netsByDate.get(date).push(tradeNet(t));
    }
  }

  const days = {};
  let daysTraded = 0;
  for (const { day, date } of weekDays) {
    let row = byDate.get(date) || null;
    // Live overlay: if the current day has no settled row yet but todaystats has
    // in-motion P&L, use it.
    if (!row && day === currentDay && today) row = today;
    const traded = !!row;
    if (traded) daysTraded++;
    const pnl = row ? round2(netPnl(row)) : 0;
    const nets = traded && netsByDate ? netsByDate.get(date) : null;
    const { mfe, mae } = nets ? excursion(nets) : NO_EXCURSION;
    const wins = row ? toNum(row.winningTrades) : 0;
    const losses = row ? toNum(row.losingTrades) : 0;
    days[day] = {
      day,
      date,
      traded,
      live: day === currentDay,
      pnl,
      return_pct: accountSize ? pctOf(pnl, accountSize) : null,
      trades: row ? toNum(row.totalTrades) : 0,
      mfe,
      mae,
      win_rate: wins + losses ? round2((wins / (wins + losses)) * 100) : null,
      balance: row && row.balance != null ? round2(toNum(row.balance)) : null
    };
  }

  const weekRows = weekDays.map((d) => days[d.day]).filter((d) => d.traded);
  const overallPnl = round2(weekRows.reduce((a, d) => a + d.pnl, 0));
  const overallTrades = weekRows.reduce((a, d) => a + d.trades, 0);
  const weekKnown = weekRows.length && netsByDate && weekRows.every((d) => netsByDate.has(d.date));
  const overallExcursion = weekKnown ? excursion(weekRows.flatMap((d) => netsByDate.get(d.date))) : NO_EXCURSION;

  return {
    account_size: accountSize,
    balance: latestBalance,
    days_traded: daysTraded,
    drawdown: weeklyDrawdown(weekDays, days, stats.intradayLows ?? {}, accountSize, stats.accountName),
    overall: {
      pnl: overallPnl,
      return_pct: pctOf(overallPnl, accountSize),
      trades: overallTrades,
      ...overallExcursion,
      balance: latestBalance
    },
    days
  };
}

// One rich leaderboard row (carries every scope). Shared by scrape + browser.
export function buildRow(participant, accountId, metrics, { source, shared = null, error = null } = {}) {
  return {
    name: participant.name ?? participant.discord ?? String(accountId ?? "Unknown"),
    // Who entered it: the Discord id for bot entries (one person can enter several accounts),
    // null for seed entries, which each stand alone.
    owner: participant.owner ?? null,
    ship: participant.ship, slot: participant.slot, record: participant.record,
    account_id: accountId ?? null,
    url: participant.url ?? (accountId != null ? `https://topstepx.com/share/stats?share=${accountId}` : null),
    source,
    shared,
    error,
    account_size: metrics.account_size ?? null,
    balance: metrics.balance ?? null,
    days_traded: metrics.days_traded ?? 0,
    drawdown: metrics.drawdown ?? null,
    overall: metrics.overall ?? { pnl: 0, return_pct: null, trades: 0, ...NO_EXCURSION, balance: null },
    days: metrics.days ?? {}
  };
}

// Flatten a rich row to a single scope ("overall" or a day number) for rendering.
// Always carries week-to-date and today's figures alongside the selected scope.
export function flattenScope(row, scope, currentDay = 0) {
  const scopeM = scope === "overall" ? row.overall : row.days?.[scope] ?? null;
  const todayM = row.days?.[currentDay] ?? null;
  const zero = row.account_size != null ? 0 : null;
  return {
    rank: null,
    name: row.name,
    owner: row.owner ?? null,
    ship: row.ship, slot: row.slot, record: row.record, flight: row.flight,
    account_id: row.account_id,
    url: row.url,
    account_size: row.account_size,
    source: row.source,
    drawdown: row.drawdown ?? null,
    days_traded: row.days_traded ?? 0,
    pnl: scopeM ? scopeM.pnl : zero,
    return_pct: scopeM ? scopeM.return_pct : zero,
    // Did they actually compete in the selected window? row.overall carries no `traded`
    // flag, so for the overall scope derive it from days_traded — defaulting to true would
    // mark someone who never placed a trade as a competitor.
    traded: scope === "overall" ? (row.days_traded ?? 0) > 0 : !!(scopeM && scopeM.traded),
    trades: scopeM ? scopeM.trades ?? 0 : 0,
    mfe: scopeM?.mfe ?? null,
    mae: scopeM?.mae ?? null,
    today_trades: todayM ? todayM.trades : 0,
    today_mfe: todayM?.mfe ?? null,
    today_mae: todayM?.mae ?? null,
    week_pnl: row.overall?.pnl ?? zero,
    week_return: row.overall?.return_pct ?? zero,
    today_pnl: todayM ? todayM.pnl : zero,
    today_return: todayM ? todayM.return_pct : zero
  };
}

// Rank the rows: highest wins, rows with no data sink to the bottom. `metric`
// picks the sort key:
//   "pct"   — % return on account size for the selected day/overall window (default)
//   "pnl"   — net dollar P&L for the selected day/overall window
//   "wpl"   — week-to-date dollar P&L
//   "today" — today's dollar P&L
//
// Rows sort in three tiers, because a raw metric sort ranks not-competing above competing:
//   0  competing   — traded in this window, still alive
//   1  not started — no trades in this window. Their 0.00% is the absence of a result, not
//                    a good one; sorting on the metric alone would float them above anyone
//                    down on the day and hand an untouched account the leader's spot.
//   2  breached    — out of the competition (they become practice accounts), so always last
// Within a tier, the metric decides.
const METRIC_KEY = { pct: "return_pct", pnl: "pnl", wpl: "week_pnl", today: "today_pnl" };
const rankTier = (r) => (r.drawdown?.breached ? 2 : r.traded ? 0 : 1);
export function rankRows(rows, metric = "pct") {
  const key = METRIC_KEY[metric] ?? "return_pct";
  rows.sort((a, b) => rankTier(a) - rankTier(b) || (b[key] ?? -Infinity) - (a[key] ?? -Infinity));
  // Raw dollar comparisons still work while an account awaits size confirmation.
  rows.forEach((row, i) => (row.rank = Number.isFinite(row[key]) ? i + 1 : null));
  return rows;
}

export function rankByScope(rows, scope, currentDay = 0, metric = "pct") {
  return rankRows(rows.map((r) => flattenScope(r, scope, currentDay)), metric);
}

export function challengeInfo(challenge = {}) {
  return {
    title: challenge.title ?? "Bot Challenge",
    org: challenge.org ?? "Algo Traderz",
    rules: challenge.rules ?? ["Highest % return wins", "No manual trades", "Max loss limit"],
    podiumMaxPerPerson: challenge.podiumMaxPerPerson ?? 1
  };
}

// The podium from rows already in rank order: the top `places`, taking at most `perOwner` from
// one person, so someone with several accounts can't fill it alone. Rows without an owner
// (seed entries) each count as their own person. The board and the bot's champion post both
// pick through here.
export function podiumOf(rows, perOwner, places = 3) {
  const taken = new Map();
  const podium = [];
  for (const row of rows) {
    if (podium.length >= places) break;
    const owner = row.owner ?? `name:${row.name}`;
    const n = taken.get(owner) ?? 0;
    if (n >= perOwner) continue;
    taken.set(owner, n + 1);
    podium.push(row);
  }
  return podium;
}

export function toCsv(rows) {
  const columns = ["rank", "name", "account_size", "week_pnl", "return_pct", "today_pnl", "account_id"];
  const escape = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((row) => columns.map((c) => escape(row[c])).join(","))].join("\n");
}
