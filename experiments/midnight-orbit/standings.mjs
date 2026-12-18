import { options } from '../../src/fleet.mjs';
import { icons } from './flight-viewer.mjs';
import { rankingFor } from './telemetry.mjs';

export function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
const signed = (n, pct = false) => {
  if (!Number.isFinite(n)) return '—';
  const value = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (
    '<span class="' +
    (n < 0 ? 'neg' : n > 0 ? 'pos' : '') +
    '">' +
    (n < 0 ? '−' : n > 0 ? '+' : '') +
    (pct ? value + '%' : '$' + value) +
    '</span>'
  );
};
const money = (n) =>
  Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—';
const label = (key, value) => '<div><small>' + key + '</small>' + value + '</div>';
const date = (d, format) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...format });
export function standings(inspect, changeRanking) {
  const $ = (id) => document.getElementById(id);
  const panel = $('standings'),
    scores = $('scores');
  let data, ready, view;
  panel.querySelector('.dismiss').onclick = () => panel.close();
  function draw() {
    if (!data) {
      scores.textContent = 'Waiting for standings';
      for (const id of ['boardCount', 'days', 'timestamp', 'rules']) $(id).textContent = '';
      return;
    }
    const { scope, metric } = view;
    const { schedule, rows } = data,
      week = scope === 'overall';
    const current = data.final ? date(schedule.days[schedule.currentDay-1].date, {weekday:'short'}) : 'Today';
    const ranked = rankingFor(data, view);
    const staleLinks = new Set(rows.filter((r) => r.stale).map((r) => r.url));
    const opened = new Set([...scores.querySelectorAll('details[open]')].map((d) => d.dataset.url));
    const tabs = [
      { day: 'overall', name: 'Week' },
      ...schedule.days.map((d) => ({ ...d, name: date(d.date, { weekday: 'short' }) })),
    ];
    $('days').innerHTML = tabs
      .map(
        (d) =>
          '<button data-day="' +
          d.day +
          '" aria-pressed="' +
          (scope === String(d.day)) +
          '" ' +
          (d.state === 'future' ? 'disabled' : '') +
          '>' +
          d.name +
          '</button>',
      )
      .join('');
    for (const b of panel.querySelectorAll('.metrics button'))
      b.setAttribute('aria-pressed', b.dataset.sort === metric);
    $('boardCount').textContent =
      rows.length +
      ' accounts · ' +
      (week && metric === 'pct'
        ? data.replay ? 'Replay · Through ' + date(schedule.days[data.replay - 1].date, {weekday:'short'}) : 'Official'
        : view.label + (metric === 'pct' ? ' return' : ' P&L') + ' preview');
    const stamp = (d) => date(d.date, { month: 'short', day: 'numeric' });
    $('timestamp').textContent =
      stamp(schedule.days[0]) +
      ' – ' +
      stamp(schedule.days.at(-1)) +
      '   ·   ' +
      data.label +
      ' ' +
      new Date(data.generated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('rules').textContent =
      data.challenge.rules.join('   ·   ') +
      '   ·   ' +
      data.challenge.podiumMaxPerPerson +
      ' podium spots per player';
    const head = (key, text) =>
      '<button data-sort="' +
      key +
      '" aria-pressed="' +
      (metric === key) +
      '">' +
      text +
      (metric === key ? ' ↓' : '') +
      '</button>';
    const heading =
      '<div class="line labels"><span>#</span><span>Competitor</span>' +
      head('pct', 'Return') +
      head('pnl', week ? 'Week P&L' : 'Day P&L') +
      (week && !schedule.currentDay
        ? '<span>Today</span>'
        : '<button data-jump="' +
          (week ? schedule.currentDay : 'overall') +
          '">' +
          (week ? current : 'Week P&L') +
          '</button>') +
      '<span>Trades</span><span>Room to limit</span></div>';
    scores.innerHTML =
      heading +
      ranked
        .map((r) => {
          const rank = r.rank ? String(r.rank).padStart(2, '0') : '—';
          const dd = r.drawdown,
            ship = r.ship;
          const stale = staleLinks.has(r.url);
          const status =
            r.source === 'error'
              ? 'Unavailable'
              : !r.account_size
                ? 'Size pending'
                : stale
                  ? 'Last known'
                  : dd?.breached
                    ? 'Breached'
                    : r.traded
                      ? 'Competing'
                      : 'No trades';
          const room = dd?.breached ? 'Breached' : money(dd?.cushion);
          const width = dd?.mll ? Math.min(100, Math.max(0, (100 * dd.cushion) / dd.mll)) : 0;
          const url = esc(r.url);
          const color = options.accent[ship.accent];
          return `<details data-url="${url}" ${opened.has(r.url) ? 'open' : ''}>
     <summary class="line">
      <em data-rank="${rank}">${rank}</em>
      <div class="callsign"><svg viewBox="0 0 40 32" aria-hidden="true" style="color:${color}"><path d="${icons[ship.hull]}" fill="currentColor"/></svg>
      <div><strong>${esc(r.name)}</strong><span>${r.account_size ? money(r.account_size / 1000) + 'k · ' : ''}${status}</span></div></div>
      <div>${signed(r.traded ? r.return_pct : null, true)}</div>
      <div>${signed(r.traded ? r.pnl : null)}</div>
      <div>${signed(r.days_traded ? (week ? r.today_pnl : r.week_pnl) : null)}</div>
      <div>${r.source === 'error' ? '—' : r.trades}</div>
      <div class="reserve">${room}<i style="--width:${width}%;--tint:${width < 25 ? '#ffad78' : '#7edbfa'}"></i></div>
     </summary>
     <div class="expanded">
       ${!r.account_size && r.source !== 'error' ? '<div class="size-note">Confirm your account size with an organizer in Discord to enter the return rankings.</div>' : ''}
       ${label('Week P&L', signed(r.week_pnl))}${label('Week return', signed(r.week_return, true))}
       ${label(week ? current : 'Day P&L', signed(week ? r.today_pnl : r.pnl))}${label(week ? current + ' return' : 'Day return', signed(week ? r.today_return : r.return_pct, true))}
       ${label(week ? current + ' MFE' : 'Day MFE', signed(week ? r.today_mfe : r.mfe))}${label(week ? current + ' MAE' : 'Day MAE', signed(week ? r.today_mae : r.mae))}
       ${label(week ? current + ' trades' : 'Day trades', r.source === 'error' ? '—' : week ? r.today_trades : r.trades)}
       ${label('Room to limit', room)}
       <div class="destinations">${ready ? '<button data-ship>View AlgoShip ↗</button>' : ''}<a href="${url}" target="_blank" rel="noreferrer">Account stats ↗</a></div>
     </div></details>`;
        })
        .join('') +
      (rows.length ? '' : '<p>No entries this week yet.</p>');
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ship')) {
      panel.close();
      inspect(b.closest('details').dataset.url);
      return;
    }
    const { day, sort, jump } = b.dataset;
    if (!day && !sort && !jump) return;
    const header = b.closest('.labels');
    changeRanking(day ?? jump ?? view.scope, jump ? 'pnl' : (sort ?? view.metric));
    if (day || header)
      panel
        .querySelector(day ? '[data-day="' + day + '"]' : '.labels [data-sort="' + view.metric + '"]')
        ?.focus({ preventScroll: true });
  });
  return {
    update(next, canView, selection) {
      view = selection;
      data = next;
      ready = canView;
      if (panel.open) draw();
    },
    open() {
      draw();
      panel.showModal();
      panel.scrollTop = 0;
    },
  };
}
