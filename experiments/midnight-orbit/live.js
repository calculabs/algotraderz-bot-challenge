import { boot } from './app.js';
import { unpack } from './babylon.js';
import * as viewer from './flight-viewer.mjs';
import { installHangar } from '../../src/hangar.mjs';
import { fetchShareStats, shareOf, shareAccountId, shareLabel } from '../../src/share.mjs';
import { resolveWeek, weekSchedule } from '../../src/calendar.mjs';
import { computeMetrics, buildRow, challengeInfo, flattenScope } from '../../src/leaderboard.mjs';
import { designOf, recordKey } from '../../src/fleet.mjs';
import {
  fetchRoster,
  eligibleForWeek,
  DISCORD_INVITE,
  MAX_ACCOUNTS_PER_PERSON,
} from '../../src/roster.mjs';
import { finalBoard } from './victory.mjs';
import { victoryOrbit } from './victory.js';
import { safe, official, feed } from './telemetry.mjs';
import { standings, esc } from './standings.mjs';

const $ = (id) => document.getElementById(id);
const loading = $('loading');
document.body.classList.add('waiting');
let CONFIG,
  rosterAt = 0,
  board,
  world,
  busy = false;
const time = (s) => new Date(s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const request = async (url) => {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Error('Board unavailable');
  return res.json();
};
async function loadRoster() {
  const config = request('./participants.json');
  const base = config.then((json) => (Array.isArray(json) ? json : json.participants));
  const [json, participants] = await Promise.all([
    config,
    fetchRoster(base, undefined, { strict: true, signal: AbortSignal.timeout(8000) }),
  ]);
  return { challenge: json.challenge ?? {}, participants };
}

async function buildLive(config) {
  const { schedule, range } = resolveWeek(config.challenge);
  const previous =
    board?.week.start === range.start && board.schedule.currentDay === schedule.currentDay
      ? board.rows
      : [];
  let partial = false;
  const rows = await Promise.all(
    eligibleForWeek(config.participants, schedule)
      .filter((p) => shareOf(p) && safe(p.url))
      .map(async (p) => {
        const share = shareOf(p),
          id = shareAccountId(share);
        const timeout = AbortSignal.timeout(12000);
        try {
          const stats = await Promise.race([
            fetchShareStats(share, range, { lean: true }),
            new Promise((_, reject) => (timeout.onabort = () => reject(Error('Timed out')))),
          ]);
          const metrics = computeMetrics(stats, schedule.days, {
            currentDay: schedule.currentDay,
            confirmedAccountSizes: config.challenge.confirmedAccountSizes,
          });
          if (
            !stats.feed &&
            !stats.accountName &&
            !stats.daily.length &&
            !stats.todaystats &&
            !stats.trades
          )
            throw Error('No account data');
          return buildRow(p, id, metrics, { source: 'live' });
        } catch {
          partial = true;
          const prior = previous.find((r) => recordKey(p) === recordKey(r));
          return prior ? { ...prior, ...p, stale: true } : buildRow(p, id, {}, { source: 'error' });
        }
      }),
  );
  if (rows.length && rows.every((r) => r.source === 'error')) throw Error('All feeds unavailable');
  return {
    generated_at: new Date().toISOString(),
    week: range,
    schedule,
    challenge: challengeInfo(config.challenge),
    rows,
    label: partial ? 'Partial update' : 'Live',
  };
}

let view = official;
const weekend = victoryOrbit(
  (frame) => {
    view = official;
    world.apply(frame, false, view, true);
    updateStatus();
  },
  () => {
    $('details').close();
    message('Loading algos', false);
    refresh();
  },
);
function displayBoard() {
  return weekend.current() ?? board;
}
const scores = standings((url) => world?.inspect(url), changeRanking);
const bar = $('rankBar');
$('rankControls').append(bar);
document.querySelector('body > header nav').prepend($('modes'));
function changeRanking(scope, metric) {
  if (!board || (!displayBoard().replay && scope === view.scope && metric === view.metric)) return;
  const day = board.schedule.days.find((d) => String(d.day) === scope && d.state !== 'future');
  if (scope !== 'overall' && !day) return;
  weekend.cancel();
  view = { scope, metric, label: day ? weekday(day.date) : 'Week' };
  world?.apply(board, false, view);
  updateStatus();
}
const weekday = (date) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
bar.onclick = (e) => {
  const b = e.target.closest('button');
  if (b) changeRanking(b.dataset.day ?? view.scope, b.dataset.sort ?? view.metric);
};
$('period').onchange = (e) => changeRanking(e.target.value, view.metric);
function updateRanking(schedule) {
  const days = [
    { day: 'overall', label: 'Week' },
    ...schedule.days.map((d) => ({ ...d, label: weekday(d.date) })),
  ];
  const signature = days.map((d) => d.label + d.state).join();
  if (bar.dataset.days !== signature) {
    bar.dataset.days = signature;
    const buttons = [],
      options = [];
    for (const d of days) {
      const b = document.createElement('button');
      const option = new Option(d.label, d.day);
      b.textContent = d.label;
      b.dataset.day = d.day;
      b.disabled = option.disabled = d.state === 'future';
      if (d.date) b.title = d.date + (d.state === 'live' ? ' · In progress' : '');
      buttons.push(b);
      options.push(option);
    }
    $('flightDays').replaceChildren(...buttons);
    $('period').replaceChildren(...options);
  }
  $('period').value = view.scope;
  for (const b of bar.querySelectorAll('button'))
    b.setAttribute(
      'aria-pressed',
      b.dataset.day ? b.dataset.day === view.scope : b.dataset.sort === view.metric,
    );
  bar.hidden = !world || !board.rows.length;
}
function message(text, join = true) {
  document.body.classList.add('waiting');
  loading.querySelector('strong').textContent = text;
  loading.querySelector('button').hidden = !join;
}
function updateStatus() {
  if (!board) return;
  const s = board.schedule;
  const phase = {
    active: 'Session ' + s.currentDay + ' / ' + s.totalDays,
    pre: 'Opens ' + time(s.weekStart),
    done: 'Final standings',
    break: 'Session break',
  }[s.phase];
  updateRanking(s);
  $('session').textContent = displayBoard().replay
    ? 'Replay · ' + weekday(s.days[displayBoard().replay - 1].date)
    : board.label + ' ' + time(board.generated_at);
  $('session').title = phase;
  scores.update(displayBoard(), !!world, view);
}
async function publish(next) {
  for (const r of next.rows) r.ship = designOf(r);
  if (board?.week.start !== next.week.start || (!board.final && next.final)) view = official;
  board = next;
  weekend.setBoard(board);
  if (!board.rows.length) {
    updateStatus();
    $('details').close();
    message('Waiting for pilots');
    return;
  }
  try {
    if (world) world.apply(displayBoard(), false, view);
    else {
      const initial = board;
      world = await boot(initial, weekend);
      if (initial !== board || view !== official) world.apply(board, false, view);
    }
    document.body.classList.remove('waiting');
  } catch (error) {
    console.error(error);
    updateStatus();
    message('3D view unavailable');
    if (!document.querySelector('dialog[open]')) scores.open();
    return;
  }
  updateStatus();
}
const editor = installHangar(
  () => board?.rows.map((r) => flattenScope(r, 'overall', board.schedule.currentDay)),
  (row, ship) => {
    const matches = (r) => recordKey(r) === recordKey(row);
    for (const p of CONFIG?.participants ?? []) if (matches(p)) p.ship = ship;
    if (board?.rows.some(matches)) {
      board = { ...board, rows: board.rows.map((r) => (matches(r) ? { ...r, ship } : r)) };
      weekend.setBoard(board);
      world?.apply(displayBoard());
      updateStatus();
    }
  },
  viewer,
);
editor.resume();
async function snapshot() {
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
  const data = await request(local ? feed : './data/leaderboard.json');
  const { schedule } = resolveWeek(CONFIG?.challenge ?? data.challenge);
  if (data.week.start !== schedule.weekStart) throw Error('Previous week');
  const rows = data.rows.filter((r) => safe(r.url));
  const final = rows.length === data.rows.length && finalBoard(data, schedule);
  if (final) return final;
  return { ...data, rows, schedule, label: schedule.phase === 'done' ? 'Finalizing' : 'Snapshot' };
}
async function refresh() {
  if (busy || document.hidden) return;
  busy = true;
  // Start the one-time graphics work alongside the first network requests.
  // boot() awaits the same promise and handles any 3D failure with standings.
  if (!world) unpack().catch(() => {});
  try {
    if (
      !CONFIG ||
      Date.now() - rosterAt >= 300000 ||
      board?.week.start !== resolveWeek(CONFIG.challenge).schedule.weekStart
    ) {
      CONFIG = await loadRoster();
      rosterAt = Date.now();
    }
    const { schedule } = resolveWeek(CONFIG.challenge);
    if (schedule.phase === 'done') {
      // Freeze results through rollover. Permit fresh paint and updated honors
      // from the roster without re-scoring the finished week.
      const pinned = board?.final && board.week.start === schedule.weekStart;
      const result = pinned ? board : await snapshot();
      if (result.final) {
        const designs = new Map(CONFIG.participants.map((p) => [recordKey(p), p]));
        const rows = result.rows.map((r) => {
          const p = designs.get(recordKey(r));
          return p ? { ...r, ship: p.ship ?? r.ship, record: p.record ?? r.record } : r;
        });
        if (
          world &&
          pinned &&
          rows.every(
            (r, i) =>
              JSON.stringify([designOf(r), r.record]) ===
              JSON.stringify([board.rows[i].ship, board.rows[i].record]),
          )
        )
          return;
        await publish({ ...result, rows });
        return;
      }
      if (!board || board.week.start !== schedule.weekStart) await publish(result);
      else {
        board.label = 'Finalizing';
        updateStatus();
      }
      return;
    }
    await publish(await buildLive(CONFIG));
  } catch {
    const { schedule } = resolveWeek(CONFIG?.challenge);
    const sameWeek = board?.week.start === schedule.weekStart;
    // A roster outage needn't delay a verified Friday result.
    if (!sameWeek || (schedule.phase === 'done' && !board.final)) {
      try {
        await publish(await snapshot());
        return;
      } catch {
        if (!sameWeek) {
          weekend.reset();
          board = null;
          bar.hidden = true;
          scores.update(null, false);
          message('Standings unavailable');
          return;
        }
      }
    }
    if (!board.final) board.label = 'Last update';
    updateStatus();
  } finally {
    busy = false;
  }
}
$('standingsBtn').onclick = scores.open;
$('manageBtn').onclick =
  $('how').onclick =
  loading.querySelector('button').onclick =
    () => {
      renderPanel();
      $('panel').showModal();
    };
function closePanel() {
  $('panel').close();
}
for (const d of document.querySelectorAll('.space-panel,#hangar'))
  d.addEventListener('click', (e) => {
    const r = d.getBoundingClientRect();
    if (
      e.target === d &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      d.close();
  });
setInterval(refresh, 60000);
document.addEventListener('visibilitychange', refresh);
refresh();
function renderPanel() {
  const ps = CONFIG?.participants ?? board?.rows ?? [];
  const podiumCap = challengeInfo(CONFIG?.challenge ?? board?.challenge).podiumMaxPerPerson;
  const sched = weekSchedule();
  const localClose = new Date(sched.mondayClose).toLocaleString(undefined, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  const entryStatus =
    sched.phase === 'done'
      ? '<b>Entries are closed.</b> Joining and changes reopen at Sunday’s rollover, two hours before the open.'
      : sched.requiresZeroTrades
        ? '<b>You can still join.</b> Monday’s session has closed. Only accounts with zero trades this week can enter before Friday’s close.'
        : `<b>Already traded?</b> Enter before Monday’s close (${esc(localClose)}). After that, only accounts with zero trades this week can enter.`;
  const rosterHtml = ps.length
    ? ps
        .map((p) => {
          const share = shareOf(p);
          return `<div class="rrow">
          <span class="rn">${esc(p.name || p.discord || '—')}</span>
          <span class="rm">${share != null ? esc(shareLabel(share)) : 'no link'}</span>
        </div>`;
        })
        .join('')
    : `<div class="hint">No entries yet.</div>`;

  $('panel').innerHTML = `
        <button class="dismiss" id="closeBtn" aria-label="Close">×</button>
        <h2 id="joinTitle">Join the weekly challenge</h2>
        <ol class="join-steps">
          <li>Open your account’s <b>Stats</b> page in TopstepX.</li>
          <li>Turn on <b>Share</b> and copy the public link.</li>
          <li>Type <code>/join</code> in Discord and select the command. Paste the URL into the <code>link</code> field and send.</li>
        </ol>
        <a class="btn primary linkbtn" href="${esc(DISCORD_INVITE)}" target="_blank" rel="noreferrer">Open Discord →</a>
        <p class="entry-status">${entryStatus}</p>
        <p class="hint">Use <code>/join</code> once per account, up to <b>${MAX_ACCOUNTS_PER_PERSON}</b> total. Leave the link blank for private help. All P&amp;L since Sunday’s open counts. Each account ranks separately. You can hold up to ${podiumCap} podium spot${podiumCap === 1 ? '' : 's'}.</p>
        <div class="divider"></div>
        <h2>Customize your AlgoShip</h2>
        <p class="hint">Select Edit AlgoShip, sign in with Discord, choose your account and select <strong>Save design</strong>. You can also use <code>/ship</code> in Discord.</p>
        <h2>Returning traders</h2>
        <p class="hint">Accounts that traded last week carry over automatically. Inactive ones drop off at Sunday’s rollover. Use <code>/join</code> to bring one back.</p>
        <div class="cmds">
          <div class="cmd"><code>/mylink</code><span class="cmd-h">Check your entries</span></div>
          <div class="cmd"><code>/link</code><span class="cmd-h">Swap an account. Use <code>replace</code> to choose which one.</span></div>
          <div class="cmd"><code>/leave</code><span class="cmd-h">Include a link to drop one account. Omit it to leave with all accounts.</span></div>
        </div>
        <p class="hint">Only accounts with zero trades this week can be swapped or dropped individually. Replacements follow the same entry rules. Leaving and rejoining restores all your accounts.</p>
        <p class="hint">The board freezes from Friday’s close until Sunday’s rollover. If you see “Size pending”, confirm your account size with an organizer in Discord to enter the return rankings.</p>

        <div class="divider"></div>
        <h2 style="font-size:16px; margin-bottom:10px;">On the board now · ${ps.length}</h2>
        <div class="roster">${rosterHtml}</div>`;

  $('closeBtn').onclick = closePanel;
}
