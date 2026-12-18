import { boot } from './app.js';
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
import { safe } from './telemetry.mjs';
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
  const json = await request('./participants.json');
  const base = Array.isArray(json) ? json : json.participants;
  const participants = await fetchRoster(base, undefined, {
    strict: true,
    signal: AbortSignal.timeout(8000),
  });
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
          const metrics = computeMetrics(stats, schedule.days, { currentDay: schedule.currentDay });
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

const scores = standings((url) => world?.inspect(url));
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
  $('asof').hidden = false;
  $('asof').textContent = phase + '  ·  ' + board.label + ' ' + time(board.generated_at);
  scores.update(board, !!world);
}
async function publish(next) {
  for (const r of next.rows) r.ship = designOf(r);
  board = next;
  if (!board.rows.length) {
    updateStatus();
    $('details').close();
    message('Waiting for pilots');
    return;
  }
  try {
    if (world) world.apply(board);
    else {
      const initial = board;
      world = await boot(initial);
      if (initial !== board) world.apply(board);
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
      world?.apply(board);
      updateStatus();
    }
  },
  viewer,
);
editor.resume();
async function snapshot() {
  const data = await request('./data/leaderboard.json');
  const { schedule } = resolveWeek(data.challenge);
  if (data.week.start !== schedule.weekStart) throw Error('Previous week');
  data.rows = data.rows.filter((r) => safe(r.url));
  data.label = 'Snapshot';
  data.schedule = { ...schedule, ...data.schedule };
  return data;
}
async function refresh() {
  if (busy || document.hidden) return;
  busy = true;
  try {
    if (
      !CONFIG ||
      Date.now() - rosterAt >= 300000 ||
      board?.week.start !== resolveWeek(CONFIG.challenge).schedule.weekStart
    ) {
      CONFIG = await loadRoster();
      rosterAt = Date.now();
    }
    await publish(await buildLive(CONFIG));
  } catch {
    if (board && board.week.start === resolveWeek(CONFIG?.challenge).schedule.weekStart) {
      board.label = 'Last update';
      updateStatus();
    } else {
      try {
        await publish(await snapshot());
      } catch {
        board = null;
        $('asof').hidden = true;
        scores.update(null, false);
        message('Standings unavailable');
      }
    }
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
        <h2>Customize your ship</h2>
        <p class="hint">Select Edit ship, sign in with Discord, choose your account and select <strong>Save design</strong>. You can also use <code>/ship</code> in Discord.</p>
        <h2>Returning traders</h2>
        <p class="hint">Accounts that traded last week carry over automatically. Inactive ones drop off at Sunday’s rollover. Use <code>/join</code> to bring one back.</p>
        <div class="cmds">
          <div class="cmd"><code>/mylink</code><span class="cmd-h">Check your entries</span></div>
          <div class="cmd"><code>/link</code><span class="cmd-h">Swap an account. Use <code>replace</code> to choose which one.</span></div>
          <div class="cmd"><code>/leave</code><span class="cmd-h">Include a link to drop one account. Omit it to leave with all accounts.</span></div>
        </div>
        <p class="hint">Only accounts with zero trades this week can be swapped or dropped individually. Replacements follow the same entry rules. Leaving and rejoining restores all your accounts.</p>
        <p class="hint">The board freezes from Friday’s close until Sunday’s rollover. Your public share link shows account size, P&amp;L and return.</p>

        <div class="divider"></div>
        <h2 style="font-size:16px; margin-bottom:10px;">On the board now · ${ps.length}</h2>
        <div class="roster">${rosterHtml}</div>`;

  $('closeBtn').onclick = closePanel;
}
