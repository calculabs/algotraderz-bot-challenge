import { official, rankingFor } from './telemetry.mjs';
import { replayFrames, untilRollover } from './victory.mjs';

const dayDuration = 4.6;
const weekday = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const $ = (id) => document.getElementById(id);
const funds = (n) =>
  (n < 0 ? '−' : n > 0 ? '+' : '') +
  '$' +
  Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function victoryOrbit(show, rollover) {
  let final,
    frames,
    index = -1,
    elapsed = 0,
    onDeck = false;
  const timeline = $('timeline'),
    panel = $('victory'),
    replay = $('watchWeek');
  function progress() {
    if (index < 0) return;
    timeline.children[index].style.setProperty('--progress', Math.min(1, elapsed / dayDuration));
  }
  function go(i) {
    index = i;
    elapsed = 0;
    show(i < 0 ? final : frames[i]);
    progress();
  }
  function updateClock() {
    if (!final) return;
    const remaining = untilRollover(final.schedule);
    if (!remaining) {
      reset();
      rollover();
      return;
    }
    const text = 'Entries reopen in ' + remaining;
    if ($('rollover').textContent !== text) $('rollover').textContent = text;
  }
  function reset() {
    final = null;
    frames = [];
    index = -1;
    document.body.classList.remove('celebrating', 'replaying');
    panel.hidden = true;
  }
  function setBoard(board) {
    if (!board.champion) return reset();
    final = board;
    frames = replayFrames(board);
    if (index >= frames.length) index = -1;
    const steps = frames.map((frame, i) => {
      const b = document.createElement('button');
      b.textContent = weekday[frame.replay].slice(0, 3);
      b.onclick = () => go(i);
      return b;
    });
    const close = document.createElement('button');
    close.textContent = '×';
    close.setAttribute('aria-label', 'End replay');
    close.onclick = () => go(-1);
    timeline.replaceChildren(...steps, close);
    updateClock();
  }
  function pilot(r, data, view, landed, main, switchOrbit) {
    if (!final) return;
    onDeck = landed;
    const playing = !!data.replay;
    const leading =
      !main &&
      r.rank === 1 &&
      view.metric === 'pct' &&
      view.scope === 'overall' &&
      (playing || r.url === final.champion);
    panel.hidden = false;
    document.body.classList.toggle('celebrating', leading && !landed);
    document.body.classList.toggle('replaying', playing);
    $('finish').hidden = !leading;
    timeline.hidden = !playing;
    replay.hidden = playing;
    replay.querySelector('span').textContent = leading ? 'Replay the week' : 'Victory Orbit';
    replay.onclick = main ? switchOrbit : () => go(leading ? 0 : -1);
    $('orbitActions').hidden = playing;
    $('mainOrbit').hidden = !leading || playing;
    $('mainOrbit').onclick = switchOrbit;
    $('climb').hidden = true;
    for (const [i, step] of [...timeline.children].entries())
      if (i < frames.length) step.setAttribute('aria-pressed', i === index);
    if (!leading) return;
    $('honor').textContent = playing
      ? weekday[data.replay] + ' · Week to date'
      : 'Champion of the week';
    $('finish').setAttribute('aria-label', r.name + ' · View performance');
    $('champName').textContent = r.name;
    $('champResult').textContent =
      (r.return_pct > 0 ? '+' : '') + r.return_pct.toFixed(2) + '%   ·   ' + funds(r.pnl);
    $('champResult').className = r.pnl < 0 ? 'neg' : 'pos';
    $('champAccount').textContent =
      r.trades +
      (r.trades === 1 ? ' trade' : ' trades') +
      '   ·   $' +
      r.account_size / 1000 +
      'K account';
    const day = data.schedule.currentDay;
    const previous = frames.find((f) => f.replay === day - 1);
    const prior = previous && rankingFor(previous, official).find((p) => p.url === r.url)?.rank;
    const result = final.rows[r.id].days[day];
    const gain = prior ? prior - r.rank : 0;
    const movement = gain > 0 ? '↑ ' + gain + (gain === 1 ? ' place' : ' places') + '  ·  ' : '';
    $('climb').hidden = !result?.traded && !gain;
    $('climb').textContent =
      movement + weekday[day] + (result?.traded ? '  ' + funds(result.pnl) : '');
  }
  $('finish').onclick = () => $('readout').click();
  setInterval(updateClock, 1000);
  document.addEventListener('visibilitychange', updateClock);
  return {
    setBoard,
    pilot,
    reset,
    cancel() {
      index = -1;
    },
    current() {
      return frames?.[index] ?? final;
    },
    tick(dt) {
      if (index < 0 || onDeck || !dt) return;
      elapsed += dt;
      progress();
      if (elapsed >= dayDuration) go(index + 1 < frames.length ? index + 1 : -1);
    },
  };
}
