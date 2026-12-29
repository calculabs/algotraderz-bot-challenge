import { linkedShip, shipHash } from './ship-link.mjs';
import { createOrbitCamera, orbitView } from './orbit-camera.mjs';
import { orbitTransfer, flyTransfer } from './orbit-transfer.mjs';
import { soundtrack } from './soundtrack.mjs';
import { orbitSeats, passingArc, separateShips } from './formation.mjs';
import { createHangar, berth } from './hangar.mjs';
import { levels, arrivalView, deckPose, deckLayout, deckCamera, projectRows, laneAngle } from './levels.mjs';
import { prepareHulls } from './hull-cache.mjs';
import { installFlightViewer } from './flight-viewer.mjs';
import { hoverHeat, makeWorld, unpack } from './babylon.js';
import { Vector2 } from '@babylonjs/core/Maths/math.vector.js';
import { catalog as hulls } from '../../src/fleet.mjs';
import {
  simulation,
  simulate,
  scored,
  active,
  fuelReserve,
  feed,
  clean,
  official,
  rankingFor,
} from './telemetry.mjs';
export async function boot(snapshot, weekend) {
  let board = snapshot,
    sim = !PRODUCTION,
    data = PRODUCTION ? snapshot : simulation(snapshot),
    ranking = scored(data),
    rows = [],
    pollController = null;
  function indexRows() {
    rows = ranking.slice().sort((a, b) => a.id - b.id);
  }
  indexRows();
  let sortMetric = PRODUCTION ? null : 'week_pnl';
  const opening = levels(ranking, sortMetric, data.challenge?.podiumMaxPerPerson);
  const linked = PRODUCTION ? linkedShip(location.hash, rows) : undefined;
  const startOnDeck =
    !opening.orbit.length ||
    (linked && opening.hangar.includes(linked.id)) ||
    (opening.hangar.length > 0 && ['#hangar', '#launch'].includes(location.hash));
  const visible = startOnDeck ? opening.hangar : opening.orbit;
  // Build just the visible formation while the sky and standard hulls unpack.
  await Promise.all([unpack(), prepareHulls(visible.map(id => rows[id])).done]);
  const lerp = (a, b, t) => a + (b - a) * t,
    damp = (a, b, k, t) => lerp(a, b, 1 - Math.exp(-k * t)),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const $ = (q) => document.querySelector(q),
    canvas = $('#flight'),
    { sin, cos, PI, abs, max, min } = Math;
  const world = makeWorld(canvas);
  let ar,
    small,
    deck,
    groups,
    landed = false,
    descent = 0,
    lastLeader,
    lastDocked;
  let scoring = official,
    preset = 0,
    angle = 0,
    change = null,
    arrival = null;
  const hangar = createHangar();
  const orbitCamera = createOrbitCamera();
  let camera, emptyTap, steering;
  const home = $('#orbitHome');
  function resetOrbit() {
    orbitCamera.reset(paused || reduced.matches);
    if (wide) $('#cam').click();
  }
  home.onclick = resetOrbit;
  const focal = 0.5 / Math.tan(world.cam.fov / 2);
  const canMove = () => landed && !travelling() && preset !== 2 && !account.open;
  const veil = $('#veil');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const travelling = () => descent !== (landed ? 1 : 0);
  function size() {
    ar = innerWidth / innerHeight;
    small = ar < 1;
    world.resize(innerWidth, innerHeight);
    if (groups) updateLevels();
  }
  size();
  addEventListener('resize', size);
  let paused = reduced.matches,
    held = false,
    enginePower = 0,
    wide = false,
    selected = 0,
    view = 1,
    elapsed = 0,
    orbit = 0,
    prev = 0;
  const aim = new Vector2(),
    position = new Vector2(),
    attitude = new Vector2();
  const craft = new Map(),
    hitZones = [];
  function pick(x, y) {
    const px = x / innerWidth,
      py = y / innerHeight;
    return hitZones.find((z) => ((px - z.x) / z.w) ** 2 + ((py - z.y) / z.h) ** 2 < 1);
  }
  // Hover is transient. It must never change the selected pilot or a trade event.
  let cursor = null,
    plateHover,
    plateFocus;
  function clearHover() {
    cursor = null;
    plateHover = plateFocus = undefined;
    if (drag) clearTimeout(drag.hold);
  }
  function hoveredPilot() {
    if (!menu.hidden || travelling() || (!landed && (motion || drag?.moved))) return;
    return drag
      ? drag.touch && !drag.held
        ? undefined
        : drag.id
      : (plateHover ?? (cursor && pick(cursor.x, cursor.y)?.i) ?? plateFocus);
  }
  function highlightDeck(dt) {
    const hot = landed && !change ? hoveredPilot() : undefined;
    const readout = deck.eye ? (hot ?? hangar.focused) : undefined;
    for (const [k, slot] of deck.deck.entries()) {
      const lit = slot.id === hot;
      if (lit !== slot.lit) {
        slot.lit = lit;
        slot.label.classList.toggle('ignited', lit);
      }
      slot.label.classList.toggle('readout', slot.id === readout);
      const prev = deck.heat[k];
      deck.heat[k] = hoverHeat(prev, lit, dt, paused || reduced.matches);
      if (deck.heat[k] !== prev) deck.padsDirty = true;
    }
  }
  canvas.onpointerleave = canvas.onpointercancel = () => {
    cursor = null;
  };
  let pending = null;
  function cancelTap() {
    clearTimeout(pending?.timer);
    pending = null;
  }
  canvas.onpointerup = (e) => {
    if (
      !drag ||
      drag.held ||
      drag.moved ||
      travelling() ||
      Math.hypot(drag.x - e.clientX, drag.y - e.clientY) >= 6
    )
      return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) {
      if (!landed && drag.id == null) {
        if (
          emptyTap &&
          e.timeStamp - emptyTap.time < 350 &&
          Math.hypot(e.clientX - emptyTap.x, e.clientY - emptyTap.y) < 25
        ) {
          resetOrbit();
          emptyTap = null;
        } else emptyTap = { x: e.clientX, y: e.clientY, time: e.timeStamp };
      }
      return;
    }
    emptyTap = null;
    if (!landed) {
      hit.i === selected ? details() : select(hit.i);
      return;
    }
    if (!canMove()) {
      select(hit.i);
      details();
      return;
    }
    // Reserve the second tap for a camera flight. Nameplates still open instantly.
    const twice = pending?.id === hit.i;
    cancelTap();
    if (twice) {
      select(hit.i);
      hangar.glide(deck, preset, ar, hit.i);
    } else {
      pending = {
        id: hit.i,
        timer: setTimeout(() => {
          pending = null;
          if (canMove() && deck.deck.some((s) => s.id === hit.i)) {
            select(hit.i);
            details();
          }
        }, 285),
      };
    }
  };

  const signature = (r) => JSON.stringify([r.ship, r.record?.best, r.record?.wins]);
  function dispose(m) {
    m.dispose();
  }
  function model(i) {
    if (!craft.has(i)) {
      const item = world.create(rows[i]);
      item.design = signature(rows[i]);
      craft.set(i, item);
    }
    return craft.get(i);
  }
  const signed = (n, unit = '') =>
    !Number.isFinite(n)
      ? '—'
      : (n > 0 ? '+' : n < 0 ? '−' : '') +
        unit +
        Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cash = (n) => signed(n, '$'),
    percent = (n) => (Number.isFinite(n) ? signed(n) + '%' : '—');
  const dollars = (n) =>
    Number.isFinite(n)
      ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
      : '—';
  const tone = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  const rankText = (r) => (r.rank ? String(r.rank).padStart(2, '0') : '—');
  const status = (r) =>
    r.source === 'error'
      ? 'Data unavailable'
      : !r.account_size
        ? 'Size pending'
        : r.drawdown?.breached
          ? 'Breached'
          : !r.traded
            ? scoring.scope === 'overall'
              ? 'No trades yet'
              : 'No trades ' + scoring.label
            : data.replay ? 'Replay' : data.final ? 'Final' : 'Competing';
  const account = $('#details'),
    menu = $('#menu'),
    pilot = $('#pilot'),
    readout = $('#readout');
  let timerNotice,
    showAt = 0,
    tagTime = 0;
  function announce(text) {
    clearTimeout(timerNotice);
    $('#notice').textContent = text;
    $('#notice').classList.add('show');
    timerNotice = setTimeout(() => $('#notice').classList.remove('show'), 3100);
  }
  function showMenu(v) {
    menu.hidden = !v;
    pilot.setAttribute('aria-expanded', v);
  }
  function drawMenu() {
    menu.replaceChildren();
    for (const id of [...groups.orbit, ...groups.hangar]) {
      const r = rows[id];
      const b = document.createElement('button'),
        label = document.createElement('small');
      b.dataset.slot = r.id;
      b.textContent = rankText(r) + '  ' + r.name;
      label.textContent = active(r)
        ? scoring.metric === 'pnl' || (r.rank > 3 && sortMetric === 'week_pnl')
          ? cash(r.pnl)
          : percent(r.return_pct)
        : status(r);
      label.className = active(r) ? tone(r.pnl) : 'warn';
      b.append(label);
      b.setAttribute('aria-current', r.id === selected);
      b.onclick = () => select(r.id);
      menu.append(b);
    }
  }
  const sessionLabel = () =>
    data.final || data.replay ? ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][data.schedule.currentDay] : 'Today';
  function plateResult(result, r) {
    result.classList.add('plate-result');
    const ranked = active(r);
    const score = document.createElement('span');
    score.textContent = ranked ? percent(r.return_pct) + '  ·  ' + cash(r.pnl) : status(r);
    score.className = ranked ? tone(r.pnl) : 'warn';
    result.replaceChildren(score);
    // Keep no-trade, breach and feed warnings when there is no daily result.
    if (r.source === 'error' || r.drawdown?.breached || !r.account_size || (!ranked && !r.today_trades)) return;
    const day = document.createElement('span');
    const amount = document.createElement('span');
    amount.className = 'daily-cash';
    amount.textContent = cash(r.today_pnl);
    day.append(sessionLabel() + ' · ', amount);
    day.className = tone(r.today_pnl);
    result.append(day);
  }
  function pilotInfo() {
    const r = rows[selected];
    weekend?.pilot(r, data, scoring, landed, inMainOrbit(), switchOrbit);
    $('#name').textContent = hulls[r.ship.hull][0];
    $('#hull').textContent = landed ? 'Hangar' : inMainOrbit() ? 'Main orbit' : 'Top three';
    $('#place').textContent = rankText(r);
    $('#readname').textContent = r.name;
    plateResult($('#result'), r);
    $('#place').className = reserveTone(fuelReserve(r));
    readout.classList.toggle('leader', !landed && r.rank === 1);
    readout.title = 'Click for full stats';
    readout.setAttribute('aria-label', r.name + '. View stats');
    readout.setAttribute('aria-describedby', 'result');
    for (const el of menu.children) el.setAttribute('aria-current', el.dataset.slot == selected);
  }
  const viewer = installFlightViewer(account);
  // The viewer can cross between Orbit and Hangar without moving the scene.
  let preview;
  function reserveTone(reserve) {
    if (reserve?.state === 'critical' || reserve?.state === 'depleted') return 'neg';
    return reserve?.state === 'low' ? 'warn' : '';
  }
  function showFuel(reserve) {
    const meter = $('#fuel');
    meter.hidden = !reserve;
    if (!reserve) return;
    const { state, level } = reserve;
    const label = { nominal: 'Nominal', low: 'Low fuel', critical: 'Critical', depleted: 'Depleted' }[state];
    const percent = level * 100;
    const value = Number(percent.toFixed(1));
    // Don't round a warning up to the next band at the boundary.
    const roundedUp = (state === 'low' && value === 25) || (state === 'critical' && value === 10);
    const text = value === 0 && level > 0 ? '<0.1%' : (roundedUp ? '<' : '') + value + '%';
    meter.dataset.state = state;
    meter.style.setProperty('--fuel', percent + '%');
    meter.querySelector('.fuel-state').textContent = label;
    meter.querySelector('.fuel-level').textContent = text;
    meter.setAttribute('aria-valuenow', percent);
    meter.setAttribute('aria-valuetext', label + ', ' + text + ' remaining');
    meter.title = 'Room to limit as a share of the weekly loss limit. Low below 25%, critical below 10%.';
  }
  const copyShip = $('#copyShip');
  copyShip.hidden = !PRODUCTION;
  const priorHash = location.hash.startsWith('#ship') ? '' : location.hash;
  let feedbackTimer;
  function copyLabel(text) {
    copyShip.querySelector('span').textContent = text;
    copyShip.setAttribute('aria-label', text);
  }
  copyShip.onclick = async () => {
    if (!preview) return;
    const link = new URL(location.pathname, location.origin);
    link.hash = shipHash(preview, rows);
    const current = preview;
    try {
      await navigator.clipboard.writeText(link.href);
      if (preview !== current) return;
      clearTimeout(feedbackTimer);
      copyLabel('Copied!');
      feedbackTimer = setTimeout(() => copyLabel('Copy link'), 1800);
    } catch {
      window.prompt('Copy this ship link', link.href);
    }
  };
  function fillDetails(r, origin) {
    if (PRODUCTION) {
      const hash = shipHash(r, rows);
      if (location.hash !== hash) history.replaceState(history.state, '', hash);
    }
    if (preview?.url !== r.url) {
      clearTimeout(feedbackTimer);
      copyLabel('Copy link');
    }
    preview = r;
    const dd = r.drawdown,
      valid = r.source !== 'error',
      score = active(r);
    const color = dd?.breached
      ? '#ff9a94'
      : { 1: '#ffae6a', 2: '#a8dae6', 3: '#eaa494' }[r.rank] || '#79d8ff';
    account.style.setProperty('--medal', color);
    account.querySelector('.flight-rank').textContent = rankText(r);
    const week = scoring.scope === 'overall';
    const context = sim ? 'Simulation' : scoring.label + (scoring.metric === 'pct' ? ' return' : ' P&L');
    $('#flightPlace').textContent = context + ' · ' + status(r);
    $('#flightName').textContent = r.name;
    account.querySelector('.flight-heading small').textContent = r.account_size
      ? dollars(r.account_size) + ' account'
      : '';
    for (const b of account.querySelectorAll('.cycle')) b.hidden = rows.length < 2;
    viewer.show(r, origin);
    const metrics = $('#metrics');
    metrics.replaceChildren();
    function stat(label, value, color = '') {
      const item = document.createElement('div'),
        dt = document.createElement('dt'),
        dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = valid ? value : '—';
      dd.className = color;
      item.append(dt, dd);
      metrics.append(item);
    }
    const day = (week ? data.final || data.replay ? sessionLabel() : 'Today’s' : scoring.label) + ' ';
    function performance(period, pnl, pct) {
      stat(period + 'P&L', cash(pnl), tone(pnl));
      stat(period + 'return', percent(pct), tone(pct));
    }
    if (!week) performance(day, r.traded ? r.pnl : null, r.traded ? r.return_pct : null);
    performance('Weekly ', r.week_pnl, r.week_return);
    if (week) performance(day, r.today_pnl, r.today_return);
    stat(day + 'MFE', cash(week ? r.today_mfe : r.mfe), tone(week ? r.today_mfe : r.mfe));
    stat(day + 'MAE', cash(week ? r.today_mae : r.mae), tone(week ? r.today_mae : r.mae));
    stat('Weekly trades', data.rows[r.id].overall?.trades ?? 0);
    stat(day + 'trades', week ? r.today_trades : r.trades);
    const reserve = fuelReserve(r);
    stat('Room to limit', dd?.breached ? 'Breached' : dollars(dd?.cushion), reserveTone(reserve));
    stat('Loss limit', dollars(dd?.mll));
    showFuel(reserve);
    const link = $('#venture');
    link.hidden = !r.url.startsWith('https://');
    if (link.hidden) link.removeAttribute('href');
    else link.href = r.url;
    $('#flightDestination').textContent = r.url.startsWith('https://topstepx.com/')
      ? 'TopstepX stats'
      : 'Account stats';
    $('#footnote').textContent = data.replay
      ? 'Week to date through ' + data.schedule.days[data.replay - 1].date
      : sim
      ? link.hidden
        ? 'Demo AlgoShip · Simulated results only.'
        : 'Simulated results. Venture out opens the real account.'
      : (data.label || 'Board snapshot') + ' · ' + new Date(data.generated_at).toLocaleString();
  }
  function details(fromScene = true) {
    queuedPilot = null;
    cancelTap();
    clearHover();
    hangar.keys.clear();
    if (!account.open) {
      account.showModal();
      account.scrollTop = 0;
      account.querySelector('.flight-readouts').scrollTop = 0;
    }
    const origin = !paused && !reduced.matches && !travelling() && {
      slot: fromScene ? sceneSlot(selected) : null,
    };
    if (origin) account.classList.add('boarding');
    fillDetails(rows[selected], origin);
  }
  // Use the rendered position, including hover, banking and the Explore camera.
  function sceneSlot(id) {
    const item = craft.get(id);
    if (!item?.ship.isEnabled()) return;
    const { position: p, scaling, rotationQuaternion } = item.ship;
    const pixels = (innerHeight * focal) / -p.z;
    const x = innerWidth / 2 + p.x * pixels,
      y = innerHeight / 2 - p.y * pixels;
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight || pixels <= 0) return;
    return {
      x,
      y,
      scale: scaling.x * pixels,
      rotation: rotationQuaternion.clone(),
      direction: p.negate().normalize(),
      release() {
        if (craft.get(id) !== item) return;
        item.hide();
        world.scene.render();
      },
    };
  }
  function closeDetails() {
    if (account.classList.contains('returning')) return;
    if (paused || reduced.matches || travelling() || !preview) return account.close();
    queuedSteps = 0;
    // Rebuild the frozen scene with the original ship back in place and
    // only the current preview absent. The camera stays where it was.
    render(performance.now(), true);
    const slot = sceneSlot(preview.id);
    craft.get(preview.id)?.hide();
    world.scene.render();
    if (!viewer.depart(slot, landed, () => account.close())) account.close();
  }
  let cycling = false,
    queuedSteps = 0;
  function cycleShip() {
    if (cycling || !account.open || !queuedSteps || account.classList.contains('returning')) return;
    const order = [...groups.orbit, ...groups.hangar];
    const step = Math.sign(queuedSteps);
    const id = order[mod(order.indexOf(preview.id) + queuedSteps, order.length)];
    queuedSteps = 0;
    if (id === preview.id) return;
    const target = rows[id];
    const commit = () => {
      if (!account.open) return;
      const next = rows.find((r) => r.url === target.url);
      if (next) fillDetails(next);
      else account.close();
    };
    cycling = viewer.fly(target, step, commit, (cancelled) => {
      cycling = false;
      if (cancelled) queuedSteps = 0;
      cycleShip();
    });
    if (!cycling) commit();
  }
  account.addEventListener('close', () => {
    if (account.open) return;
    if (PRODUCTION && location.hash.startsWith('#ship/')) {
      history.replaceState(history.state, '', location.pathname + location.search + priorHash);
    }
    preview = null;
    cycling = false;
    queuedSteps = 0;
  });
  for (const [button, step] of [
    ['.prev', -1],
    ['.next', 1],
  ]) {
    account.querySelector(button).onclick = () => {
      queuedSteps += step;
      cycleShip();
    };
  }
  readout.onclick = () => details();
  bindHover(readout, () => selected);
  $('#close').onclick = closeDetails;
  account.oncancel = (event) => {
    event.preventDefault();
    closeDetails();
  };
  account.onclick = (e) => {
    if (
      e.target === account &&
      (e.clientX < account.offsetLeft ||
        e.clientX > account.offsetLeft + account.offsetWidth ||
        e.clientY < account.offsetTop ||
        e.clientY > account.offsetTop + account.offsetHeight)
    )
      closeDetails();
  };
  function stepPilot(direction) {
    const ids = landed ? groups.hangar : groups.orbit;
    if (!ids.length) return;
    const next = ids[mod(ids.indexOf(queuedPilot ?? selected) + direction, ids.length)];
    if (next !== undefined) select(next);
  }
  function select(i, immediate = false) {
    cancelTap();
    const next = mod(i, rows.length);
    // Complete a crossing before starting another. Keep only the latest
    // destination so repeated taps never build a backlog of turns.
    if (!immediate && !account.open && !landed && motion && !paused && groups.orbit.includes(next)) {
      queuedPilot = next === selected ? null : next;
      showMenu(false);
      return;
    }
    queuedPilot = null;
    if (selected !== next) {
      const old = selected,
        side = lastFrame.has(next) ? Math.sign(lastFrame.get(next).x) || 1 : i > old ? 1 : -1;
      selected = next;
      layout();
      if (landed && hangar.active) hangar.glide(deck, preset, ar, selected);
      if (!landed && !travelling() && groups.orbit.includes(old)) startMove(side, false, old);
      else motion = null;
      showAt = motion ? arrivedAt + holdSeconds + zoomSeconds - 0.22 : 0;
      readout.classList.toggle('fading', !!motion);
      clearTags();
    }
    pilotInfo();
    showMenu(false);
    aim.set(0, 0);
  }
  function clearTags() {
    $('#tags').replaceChildren();
    tagTime = 0;
  }
  function tags(before) {
    clearTags();
    for (const r of ranking) {
      const old = before.get(r.url);
      if (!old?.rank || !r.rank || old.rank === r.rank || r.id === selected) continue;
      const tag = document.createElement('div');
      tag.dataset.id = r.id;
      tag.className = r.rank < old.rank ? 'pos' : 'neg';
      tag.textContent =
        (small ? r.name.replace(/🧊/g, '').trim().slice(0, 10) : r.name) +
        '  ' +
        old.rank +
        ' → ' +
        r.rank;
      $('#tags').append(tag);
      if ($('#tags').childElementCount >= (small ? 1 : 3)) break;
    }
    tagTime = elapsed + 3.1;
  }
  function overlay(frame) {
    if (showAt && elapsed >= showAt) {
      readout.classList.remove('fading');
      showAt = 0;
    }
    const lead = frame.get(selected);
    if (lead) {
      const h = innerHeight;
      let y = 0.581 + 1.77 / max(6.2, (max(8.91, 6.87 / ar) * max(view, small ? 0.855 : 0.7)) / 1.12);
      y = clamp(y, small ? 0.732 : 0.74, max(0.74, 1 - 116 / h));
      let x = innerWidth / 2;
      if (orbitCamera.active) {
        const width = readout.offsetWidth / 2 + 9;
        x = clamp(x + lead.x * h, width, innerWidth - width);
        const span = (1.6 + 0.65 * abs(camera.sp)) / lead.d + 0.055;
        const below = 0.5 - lead.y + span;
        const bottom = 1 - (small ? 148 : 116) / h;
        y = below > bottom + 0.06 ? max(0.24, 0.5 - lead.y - span) : min(bottom, below);
      }
      readout.style.left = x + 'px';
      readout.style.setProperty(
        'top',
        Math.round(h * y) + 'px',
        orbitCamera.active ? 'important' : '',
      );
    }
    if (tagTime && elapsed > tagTime) clearTags();
    for (const tag of $('#tags').children) {
      const p = frame.get(Number(tag.dataset.id));
      tag.hidden = !p;
      if (p) {
        tag.style.left = clamp((0.5 + p.x / ar) * innerWidth, 70, innerWidth - 70) + 'px';
        tag.style.top = (0.5 - p.y - 1.25 / p.d) * innerHeight - 5 + 'px';
      }
    }
  }
  pilot.onclick = () => showMenu(menu.hidden);
  $('#prev').onclick = () => stepPilot(-1);
  $('#next').onclick = () => stepPilot(1);
  $('#cam').onclick = () => {
    wide = !wide;
    if (!motion) startMove(1, true);
    $('#cam').setAttribute('aria-pressed', wide);
    $('#cam').title = wide ? 'Chase view' : 'Wide view';
  };
  $('#fs').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  function togglePause() {
    paused = !paused;
    $('#pause').setAttribute('aria-pressed', paused);
    $('#pause').title = paused ? 'Resume' : 'Pause';
    sync();
  }
  $('#pause').onclick = togglePause;
  $('#pause').setAttribute('aria-pressed', paused);
  function pedal(v) {
    held = v;
    $('#boost').setAttribute('aria-pressed', v);
    if (v && paused) togglePause();
  }
  const turbo = $('#boost');
  turbo.onpointerdown = (e) => {
    turbo.setPointerCapture(e.pointerId);
    pedal(true);
  };
  turbo.onlostpointercapture = () => pedal(false);
  turbo.onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key)) pedal(true);
  };
  turbo.onkeyup = () => pedal(false);
  const touches = new Map();
  let drag = null,
    gap,
    pinchOrigin;
  function spread() {
    const [a, b] = touches.values();
    return max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerdown = (e) => {
    if (travelling() || e.button !== 0 || touches.size >= 2) return;
    if (!menu.hidden) {
      showMenu(false);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      cancelTap();
      clearHover();
      hangar.release(e.timeStamp);
      emptyTap = null;
      aim.set(0, 0);
      gap = spread();
      const [a, b] = touches.values();
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2;
      pinchOrigin = { x, y, id: pick(x, y)?.i ?? (small ? selected : null) };
      drag = null;
      return;
    }
    const id = pick(e.clientX, e.clientY)?.i;
    drag = { x: e.clientX, y: e.clientY, moved: false, id, touch: e.pointerType === 'touch' };
    if (!landed && id != null) steering = id;
    if (drag.touch && id != null) {
      const heldShip = drag;
      drag.hold = setTimeout(() => {
        if (drag !== heldShip) return;
        drag.held = true;
        cancelTap();
      }, 320);
    }
    if (canMove()) hangar.dragStart(id, e.timeStamp);
    else if (!landed && id == null) orbitCamera.start(e.timeStamp);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerType !== 'touch') cursor = { x: e.clientX, y: e.clientY };
    const pt = touches.get(e.pointerId);
    if (!pt) {
      canvas.style.cursor = pick(e.clientX, e.clientY)
        ? 'pointer'
        : landed && !canMove()
          ? 'default'
          : 'grab';
      return;
    }
    const dx = e.clientX - pt.x,
      dy = e.clientY - pt.y;
    if (drag && !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 6) {
      drag.moved = true;
      emptyTap = null;
      clearTimeout(drag.hold);
      cancelTap();
    }
    if (!landed || canMove()) canvas.style.cursor = 'grabbing';
    pt.x = e.clientX;
    pt.y = e.clientY;
    if (touches.size === 2) {
      const d = spread();
      if (canMove()) {
        hangar.zoom(deck, preset, ar, gap / d, pinchOrigin.id);
        const [a, b] = touches.values();
        const x = (a.x + b.x) / 2,
          y = (a.y + b.y) / 2;
        if (Math.hypot(x - pinchOrigin.x, y - pinchOrigin.y) > 5) {
          const scale = 15 / innerHeight;
          hangar.pan((pinchOrigin.x - x) * scale, (y - pinchOrigin.y) * scale);
          pinchOrigin.x = x;
          pinchOrigin.y = y;
        }
      } else if (!landed) orbitCamera.dolly(d / gap);
      gap = d;
    } else if (drag?.moved && canMove()) {
      const gain = 5 / Math.min(innerWidth, innerHeight);
      hangar.dragMove(deck, preset, ar, dx * gain, dy * gain * 0.63, e.timeStamp);
    } else if (drag?.moved && !landed && drag.id == null) {
      orbitCamera.turn((dx * 4.1) / innerWidth, (dy * 2.65) / innerHeight, e.timeStamp);
    } else if (drag?.moved && !landed)
      aim.set(
        clamp(((pt.x - drag.x) / innerWidth) * 3.8, -1, 1),
        clamp(((drag.y - pt.y) / innerHeight) * 4, -1, 1),
      );
  };
  canvas.onlostpointercapture = (e) => {
    hangar.release(e.timeStamp);
    touches.delete(e.pointerId);
    orbitCamera.release(e.timeStamp);
    clearTimeout(drag?.hold);

    drag = null;
    aim.set(0, 0);
    canvas.style.cursor = '';
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (crossing) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      const scale = Math.exp(clamp(delta * (e.ctrlKey ? 0.009 : 0.0015), -1, 1));
      if (canMove()) {
        cancelTap();
        hangar.zoom(deck, preset, ar, scale, pick(e.clientX, e.clientY)?.i);
      } else if (!landed) orbitCamera.dolly(1 / scale);
    },
    { passive: false },
  );
  addEventListener('keydown', (e) => {
    if (
      crossing ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.repeat ||
      e.target.tagName === 'SELECT' ||
      document.body.classList.contains('waiting') ||
      document.querySelector('dialog[open]')
    )
      return;
    if (landed && preset !== 2 && e.key.toLowerCase() === 'v')
      chooseScene((outlook.to + 1) % scenes.length);
    if (e.key === 'Escape' && !$('#windowChoices').hidden) {
      closeWindows();
      windowButton.focus();
      return;
    }
    if (e.key.toLowerCase() === 'h') $('#transfer').click();
    if (travelling()) return;
    if (!landed && (e.key === '0' || (e.key === 'Escape' && menu.hidden))) resetOrbit();
    if (canMove() && ['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
      hangar.start(deck, preset, ar);
      hangar.keys.add(e.key.toLowerCase());
    }
    if (e.key === 'Escape') {
      if (menu.hidden && landed) setCamera(preset);
      showMenu(false);
    }
    if (landed && e.key === 'Enter' && document.activeElement.tagName !== 'BUTTON') details();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') stepPilot(e.key === 'ArrowRight' ? 1 : -1);
    if (!landed && (e.key === 'Shift' || e.key === 'ArrowUp')) pedal(true);
    if (e.key.toLowerCase() === 'c') landed ? setCamera((preset + 1) % 3) : $('#cam').click();
    if (e.key === ' ' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault();
      togglePause();
    }
  });
  addEventListener('keyup', (e) => {
    hangar.keys.delete(e.key.toLowerCase());
    if (e.key === 'Shift' || e.key === 'ArrowUp') pedal(false);
  });
  addEventListener('blur', () => {
    clearHover();
    hangar.keys.clear();
    cancelTap();
    pedal(false);
    aim.set(0, 0);
  });
  let audio,
    score,
    timer,
    live = false;
  function sync() {
    if (!audio) return;
    clearInterval(timer);
    if (live && !paused && !document.hidden) {
      audio.resume();
      score.mix(descent, enginePower);
      score.schedule();
      timer = setInterval(score.schedule, 100);
    } else audio.suspend();
  }
  $('#sound').onclick = () => {
    if (!audio) {
      audio = new AudioContext();
      score = soundtrack(audio);
    }
    live = !live;
    $('#sound').setAttribute('aria-pressed', live);
    if (paused && live) togglePause();
    else sync();
  };
  document.addEventListener('visibilitychange', sync);

  function fly(i, dist, x, y, pitch, roll, yaw, strength, scale = 1, heat = 0) {
    hitZones.push({
      i,
      depth: dist,
      x: 0.5 + x / ar,
      y: 0.5 - y,
      w: max(19 / innerWidth, (2.24 * scale) / dist / ar),
      h: max(18 / innerHeight, (1.18 * scale) / dist),
    });
    // Keep picking, labels and flight paths stable while the ship rises.
    const lift = paused || reduced.matches ? 0 : heat;
    world.fly(
      model(i),
      dist,
      x,
      y + (0.24 * lift) / dist,
      pitch + 0.095 * lift,
      roll,
      yaw,
      strength,
      scale * (1 + 0.055 * lift),
      enginePower,
      elapsed,
      heat,
      !landed && !motion && !reduced.matches && i === selected && rows[i].rank === 1,
    );
  }
  let seats = [],
    motion = null,
    lastFrame = new Map(),
    queuedPilot = null;
  const mod = (n, d) => ((n % d) + d) % d;
  const wingButtons = new Map();
  function bindHover(button, pilotId) {
    button.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') plateHover = pilotId();
    };
    button.onpointerleave = () => {
      if (plateHover === pilotId()) plateHover = undefined;
    };
    button.onfocus = () => {
      if (button.matches(':focus-visible')) plateFocus = pilotId();
    };
    button.onblur = () => {
      if (plateFocus === pilotId()) plateFocus = undefined;
    };
  }
  function nameplate(id, wing) {
    const r = rows[id],
      b = document.createElement('button'),
      name = document.createElement('b'),
      rank = document.createElement('em'),
      result = document.createElement('small');
    b.dataset.pilot = id;
    b.style.setProperty('--ink', { 1: '#ffc47c', 2: '#a4e6ff', 3: '#ffb6a1' }[r.rank] || '#90dcff');
    rank.textContent = rankText(r);
    const text = document.createElement('span');
    const suffix = r.name.match(/ #\d+$/)?.[0] || '';
    text.textContent = r.name.slice(0, r.name.length - suffix.length);
    name.append(rank, text, suffix);
    plateResult(result, r);
    b.append(name, result);
    b.title = r.name + (wing ? ' • Take the lead camera' : ' • View stats');
    b.setAttribute('aria-current', id === selected);
    bindHover(b, () => id);
    b.onclick = () => {
      select(id);
      if (!wing) details();
    };
    return b;
  }
  function updateLevels() {
    const transfer = $('#transfer');
    const dest = landed ? groups.orbit : groups.hangar;
    transfer.querySelector('strong').textContent = landed ? 'Orbit' : 'Hangar';
    transfer.querySelector('span').textContent = dest.length;
    transfer.disabled = dest.length === 0;
    document.body.classList.toggle('travelling', travelling() || !!crossing);
    document.body.classList.toggle('landed', landed);
    const deckIds = groups.hangar;
    deck = deckLayout(deckIds, innerWidth, innerHeight, groups.scored);
    plateFocus = plateHover = undefined;
    deck.heat = new Float32Array(deckIds.length);
    $('#deck').classList.toggle('compact', deck.rows >= 3 || deck.cols > 4);
    const rowPixels = deckCamera(deck, innerWidth, innerHeight, 0).rowHeight * innerHeight;
    $('#deck').classList.toggle('dense', rowPixels < 108 || innerWidth / deck.cols < 170);
    $('#deck').classList.toggle('tight', rowPixels < 78 || innerWidth / deck.cols < 138);
    $('#sortBay').hidden = PRODUCTION;
    $('#sortBay').textContent = sortMetric === 'week_pnl' ? 'Weekly P&L ↓' : 'Return ↓';
    $('#sortBay').disabled = groups.scored < 2;
    deck.selected = deck.deck.findIndex((slot) => slot.id === selected);
    $('#station').textContent = groups.orbit.length
      ? (data.replay ? 'Replay · ' + data.schedule.days[data.replay - 1].date : 'Launch bay · ' + deckIds.length)
      : scoring.scope !== 'overall'
        ? 'No eligible trades · ' + scoring.label
        : data.schedule.phase === 'done'
          ? 'Week closed'
          : data.schedule.phase === 'pre'
            ? 'Awaiting the open'
            : 'Awaiting first trade';
    const labels = deck.deck.map((slot) => {
      const { id } = slot;
      const b = nameplate(id, false);
      slot.label = b;
      b.style.maxWidth = 84 / deck.cols + 'vw';
      return b;
    });
    $('#deck').replaceChildren(...labels);
    wingButtons.clear();
    for (const id of groups.orbit) if (id !== selected) wingButtons.set(id, nameplate(id, true));
    $('#wingmen').replaceChildren(...wingButtons.values());
  }
  const windowPicker = $('#windowPicker');
  const windowButton = $('#windowButton');
  const scenes = [...windowPicker.querySelectorAll('#windowChoices button')];
  const startScene = new URLSearchParams(location.search).get('sky');
  const requested = scenes.findIndex((b) => b.dataset.sky === startScene);
  const initial = requested >= 0 ? requested : scenes.findIndex((b) => b.dataset.sky === 'sunset');
  const outlook = { from: initial, to: initial, mix: 1 };
  function closeWindows() {
    $('#windowChoices').hidden = true;
    windowButton.setAttribute('aria-expanded', 'false');
  }
  function chooseScene(i) {
    if (i !== outlook.to) {
      outlook.from = outlook.mix < 0.5 ? outlook.from : outlook.to;
      outlook.to = i;
      outlook.mix = 0;
    }
    const label = scenes[i].textContent;
    windowButton.dataset.sky = scenes[i].dataset.sky;
    windowButton.querySelector('span').textContent = label;
    windowButton.setAttribute('aria-label', 'Hangar windows, ' + label);
    scenes.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    closeWindows();
  }
  chooseScene(initial);
  windowButton.onclick = () => {
    if (!$('#windowChoices').hidden) return closeWindows();
    $('#windowChoices').hidden = false;
    windowButton.setAttribute('aria-expanded', 'true');
  };
  scenes.forEach(
    (b, i) =>
      (b.onclick = () => {
        chooseScene(i);
        windowButton.focus();
      }),
  );
  document.addEventListener('pointerdown', (e) => {
    if (!windowPicker.contains(e.target)) closeWindows();
  });
  windowPicker.onfocusout = (e) => {
    if (!windowPicker.contains(e.relatedTarget)) closeWindows();
  };
  const cameras = [...document.querySelectorAll('[data-angle]')];
  const explore = $('#explore');
  explore.onclick = () => {
    if (hangar.active) setCamera(preset);
    else if (canMove()) hangar.start(deck, preset, ar);
  };
  function showPreset(next) {
    windowPicker.hidden = next === 2;
    explore.hidden = next === 2;
    preset = next;
    for (const button of cameras) button.setAttribute('aria-pressed', +button.dataset.angle === preset);
  }
  function setCamera(next) {
    arrival = null;
    clearHover();
    cancelTap();
    hangar.reset();
    closeWindows();
    showPreset(next);
    change = { from: angle, elapsed: 0, duration: 0.86 + 0.28 * Math.abs(angle - next) };
  }
  for (const button of cameras) button.onclick = () => setCamera(+button.dataset.angle);
  $('#sortBay').onclick = () => {
    sortMetric = sortMetric === 'week_pnl' ? 'week_return' : 'week_pnl';
    groups = levels(ranking, sortMetric, data.challenge?.podiumMaxPerPerson);
    updateLevels();
    drawMenu();
  };
  // Build the destination on demand, off the render thread. Upload one
  // completed hull per frame, including shaders used only by child meshes.
  let destinationHulls;
  function warmDestination(ids) {
    if (ids.every(i => craft.has(i))) return true;
    destinationHulls ??= prepareHulls(ids.map(id => rows[id]));
    const covered = descent >= 0.54 && descent <= 0.56;
    const id = ids.find(i => !craft.has(i) && destinationHulls.ready(rows[i], covered));
    if (id !== undefined) {
      const item = model(id);
      item.hide();
      item.ship.isReady(true);
      for (const mesh of item.ship.getChildMeshes()) mesh.isReady(true);
    }
    return ids.every(i => craft.has(i));
  }
  $('#transfer').onclick = () => {
    const ids = landed ? groups.orbit : groups.hangar;
    const prior = landed ? lastLeader : lastDocked;
    if (!landed && (paused || reduced.matches)) {
      setCamera(0);
    }
    if (ids.length) select(ids.includes(prior) ? prior : ids[0]);
  };
  function layout(rerank = false, focusLeader = false) {
    const wasEmpty = !groups?.orbit.length;
    groups = levels(ranking, sortMetric, data.challenge?.podiumMaxPerPerson);
    if (rerank) {
      seats = [];
      // Stay on the deck if the user was exploring it. Returning from an
      // empty period should restore the podium as soon as results exist.
      const deckView = !focusLeader && landed && !wasEmpty && groups.hangar.length;
      selected = deckView ? groups.hangar[0] : (groups.orbit[0] ?? groups.hangar[0]);
      lastLeader = groups.orbit[0];
      lastDocked = groups.hangar[0];
      queuedPilot = null;
      hangar.reset(true);
      clearHover();
      showMenu(false);
    }
    const destination = groups.hangar.includes(selected);
    if (destination !== landed) {
      cancelTap();
      hangar.reset(true);
      document.body.classList.remove('exploring');
      closeWindows();
      landed = destination;
      arrival = null;
      $('#transit').textContent = landed ? 'Descending to hangar' : 'Returning to orbit';
      motion = null;
      showAt = 0;
      arrivedAt = -Infinity;
      clearTags();
      readout.classList.remove('fading');
      aim.set(0, 0);
      pedal(false);
      // During flight let the existing steering, boost and zoom filters settle
      // from the last orbit frame instead of snapping the sky back to neutral.
      const instant = account.open || paused || reduced.matches;
      orbitCamera.reset(instant);
      if (instant) {
        attitude.set(0, 0);
        position.set(0, 0);
        enginePower = 0;
        view = wide ? 1.52 : 1;
        descent = landed ? 1 : 0;
      }
    }
    if (landed) lastDocked = selected;
    else lastLeader = selected;
    seats = landed ? groups.orbit : orbitSeats(groups.orbit, selected, seats);
    if (landed || !groups.orbit.includes(queuedPilot)) queuedPilot = null;
    updateLevels();
  }
  let jumpStart = 0,
    mainOrbit = false,
    crossing = null;
  function inMainOrbit() {
    return mainOrbit && scoring.scope === 'overall' && scoring.metric === 'pct';
  }
  function enterOrbit(main) {
    mainOrbit = main;
    motion = null;
    arrivedAt = -Infinity;
    layout(true, true);
    drawMenu();
    pilotInfo();
  }
  function switchOrbit() {
    if (crossing || landed || travelling() || !data.champion || data.replay) return;
    clearHover();
    cancelTap();
    showMenu(false);
    aim.set(0, 0);
    pedal(false);
    orbitCamera.reset(paused || reduced.matches);
    queuedPilot = null;
    jumpStart = -Infinity;
    if (paused || reduced.matches) return enterOrbit(!mainOrbit);
    crossing = { toMain: !mainOrbit, start: elapsed };
    document.body.classList.add('switching-orbit', 'travelling');
  }
  function advanceOrbit(t) {
    if (!crossing) return;
    // Finish a pilot swap before the runners split off.
    if (motion) {
      crossing.start = t;
      return;
    }
    const flight = orbitTransfer(t - crossing.start, crossing.toMain);
    if (mainOrbit !== flight.main) enterOrbit(flight.main);
    if (flight.seconds < flight.duration && !reduced.matches) return flight;
    if (mainOrbit !== crossing.toMain) enterOrbit(crossing.toMain);
    crossing = null;
    document.body.classList.remove('switching-orbit');
  }
  function apply(next, reset = false, viewBy = scoring, focusLeader = false) {
    const newlyFinal = next.champion && !data.champion;
    const changedWeek = next.week.start !== data.week.start;
    if (newlyFinal) jumpStart = elapsed;
    if (focusLeader || newlyFinal || changedWeek || !next.champion) {
      mainOrbit = false;
      crossing = null;
      document.body.classList.remove('switching-orbit');
    }
    const rerank = focusLeader || newlyFinal || changedWeek || next.replay !== data.replay ||
      viewBy.scope !== scoring.scope || viewBy.metric !== scoring.metric;
    scoring = viewBy;
    const current = rows[selected],
      old = new Map(rows.map((r) => [r.url, r])),
      prior = seats.join(',');
    const replace = next.rows.length !== rows.length || next.rows.some((r, i) => r.url !== rows[i].url);
    ranking =
      next.final || (rerank && next === data)
        ? rankingFor(next, scoring)
        : scored(next, reset ? null : data, Date.now(), scoring);
    data = next;
    indexRows();
    const match = rows.find((r) => r.url === current.url && r.name === current.name);
    selected = match?.id ?? ranking[0].id;
    cancelTap();
    if (replace) {
      queuedPilot = null;
      seats = [];
      hangar.reset(true);
      lastFrame = new Map();

      motion = null;
      showAt = 0;
      arrivedAt = -Infinity;
      readout.classList.remove('fading');
      for (const m of craft.values()) dispose(m);
      craft.clear();
    }
    for (const [i, m] of craft) {
      const r = rows[i];
      if (m.design !== signature(r)) {
        dispose(m);
        craft.delete(i);
      } else m.setTelemetry(r);
    }
    layout(rerank, focusLeader || newlyFinal || changedWeek);
    if (
      !replace &&
      !landed &&
      !travelling() &&
      (prior !== seats.join(',') || !!current.drawdown?.breached !== !!rows[selected].drawdown?.breached)
    ) {
      startMove(1, true, current.id);
      if (motion) {
        motion.keepLead =
          selected === current.id &&
          !!current.drawdown?.breached === !!rows[selected].drawdown?.breached &&
          showAt <= elapsed;
        motion.reorder = true;
        motion.duration = 1.68;
        motion.promoted = new Set(
          ranking.filter((r) => r.rank && old.get(r.url)?.rank > r.rank).map((r) => r.id),
        );
      }
    }
    if (rerank) {
      showAt = 0;
      readout.classList.remove('fading');
    }
    if (rerank || reset || landed || travelling()) clearTags();
    else tags(old);
    drawMenu();
    pilotInfo();
    if (account.open && !account.classList.contains('returning')) {
      const refreshed = rows.find((r) => r.url === preview.url);
      if (refreshed) fillDetails(refreshed);
      else account.close();
    }
  }
  if (!PRODUCTION) {
    function scenario(event) {
      if (!sim) return;
      if (paused && !reduced.matches) togglePause();
      if (event === 'reset') {
        apply(simulation(board), true);
        announce('Simulation reset');
        return;
      }
      let id = selected;
      if (event === 'pass') {
        const wingmen = ranking.filter((r) => r.id !== selected && active(r));
        const passer = wingmen.find((r) => r.rank > 3) || wingmen.at(-1);
        if (!passer || passer.rank === 1) {
          announce('Reset to restore the field for an overtake');
          return;
        }
        id = passer.id;
      }
      const old = rows[id],
        next = simulate(data, id, event);
      if (event === 'idle') next.rows[id].flight = undefined;
      apply(next, event === 'idle');
      const r = rows[id];
      const label = {
        trade: 'Trade recorded',
        gain: 'New weekly high',
        loss: 'Losing trade',
        risk: '12% room remaining',
        breach: 'Limit breached · Engines off',
        pass: 'Overtake',
        idle: 'Awaiting first trade',
      }[event];
      const rank = old.rank && r.rank && old.rank !== r.rank ? ' · #' + old.rank + ' → #' + r.rank : '';
      announce(r.name + ' · ' + label + rank);
    }
    for (const b of document.querySelectorAll('[data-sim]')) b.onclick = () => scenario(b.dataset.sim);
    function asOf(s = '') {
      $('#asof').textContent = 'Board snapshot · ' + new Date(board.generated_at).toLocaleString() + s;
    }
    async function refresh() {
      if (sim || document.hidden || pollController) return;
      const controller = new AbortController();
      pollController = controller;
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(feed, {
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!res.ok) throw Error(res.status);
        const incoming = clean(await res.json());
        if (sim || controller !== pollController) return;
        if (Date.parse(incoming.generated_at) > Date.parse(board.generated_at)) {
          board = incoming;
          apply(structuredClone(board));
        }
        asOf();
      } catch (e) {
        if (!sim && controller === pollController) asOf(' · Refresh unavailable');
      } finally {
        clearTimeout(timeout);
        if (controller === pollController) pollController = null;
      }
    }
    function mode(on) {
      if (sim === on) return;
      pollController?.abort();
      pollController = null;
      sim = on;
      $('#sim').setAttribute('aria-pressed', on);
      $('#board').setAttribute('aria-pressed', !on);
      $('#tools').hidden = !on;
      $('#asof').hidden = on;
      $('#notice').classList.remove('show');
      showMenu(false);
      apply(sim ? simulation(board) : structuredClone(board), true);
      if (!sim) {
        asOf(' · Checking…');
        refresh();
      }
    }
    $('#sim').onclick = () => mode(true);
    $('#board').onclick = () => mode(false);
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
  }
  // Time the lead close-up from the end of the turn, on the same paused clock.
  const holdSeconds = 0.1,
    zoomSeconds = 1.12;
  let arrivedAt = -Infinity;
  function startMove(side, camera = false, old = null) {
    motion =
      paused || !lastFrame.size
        ? null
        : {
            from: lastFrame,
            side,
            camera,
            old,
            start: elapsed,
            duration: camera ? 0.92 : 1.48,
          };
    if (!camera) arrivedAt = motion ? elapsed + motion.duration : -Infinity;
  }
  function victory() {
    return !mainOrbit && data.champion && scoring.scope === 'overall' && scoring.metric === 'pct';
  }
  function jump(t) {
    return !victory() || data.replay || paused || reduced.matches ? 1 : clamp((t - jumpStart) / 3.3, 0, 1);
  }
  function formation(t, x, y, sp) {
    const frame = new Map();
    const sep = min(0.84, ar / 1.65);
    const wing = steering !== selected && seats.includes(steering);
    const bank = wing ? 0 : 1;
    // Settle at the wider framing first. Only the lead moves toward the camera.
    const since = t - arrivedAt;
    const closeUp = ease(clamp((since - holdSeconds) / zoomSeconds, 0, 1));
    const magnification = 1.12 / (1.16 - 0.16 * closeUp);
    const d =
      max(5.8, (max(8.91, 6.87 / ar) * max(view, small ? 0.855 : 0.7)) / magnification) *
      (1 + 0.16 * sp);
    // Only the camera waits. The lead keeps its gentle drift and bank.
    const lead = rows[selected].rank === 1 && !reduced.matches ? closeUp : 0;
    frame.set(selected, {
      d,
      x: bank * x * min(ar * 0.105, 0.166) + 0.009 * sin(0.62 * t),
      y: -0.081 + 0.009 * cos(t * 0.93) + bank * y * 0.111 + sp * 0.04,
      pitch: 0.311 + 0.025 * sin(t * 0.72) + bank * attitude.y * 0.135 + sp * 0.033,
      roll: -0.041 + (0.053 + 0.115 * lead) * sin(0.65 * t) - bank * attitude.x * 0.48,
      yaw: -0.034 - (0.024 + 0.14 * lead) * cos(t * 0.49) - bank * 0.18 * x,
      thrust: 0.88 + 0.74 * sp,
    });
    for (let k = 0; k < seats.length - 1; k++) {
      const side = k === 0 ? -1 : 1,
        flow = k * 1.67 + t * 0.43;
      const depth = max(16, 10 / ar) * (1 + 0.07 * sin(flow) + sp * 0.18) * min(1.15, view);
      const steer = steering === seats[k + 1] ? 1 : 0;
      frame.set(seats[k + 1], {
        d: depth,
        x:
          side * (min(ar * 0.303, 0.64) + 0.019 * sep * cos(flow * 0.84)) +
          x * (steer * 0.09 - bank * 0.052) * sep,
        y: (small ? 0.108 : 0.046) + 0.014 * sin(flow) + y * (steer * 0.07 - bank * 0.04),
        pitch: 0.18 + 0.04 * sin(flow) + steer * attitude.y * 0.14,
        roll: side * (0.09 + 0.21 * sin(flow * 0.72)) - steer * attitude.x * 0.48,
        yaw: -side * 0.14 - steer * x * 0.18,
        thrust: 0.79 + sp * 0.48,
      });
    }
    if (victory()) {
      const p = jump(t), surge = sin(PI * p) ** 2;
      const ship = frame.get(selected);
      ship.d *= (small ? 0.92 : 0.88) + 0.72 * surge;
      ship.y += (small ? 0.023 : 0.066) + 0.09 * surge;
      ship.pitch += 0.12;
      ship.roll += 0.32 * surge;
      ship.thrust += 0.35 + 1.75 * surge;
      for (const id of seats.slice(1)) {
        const escort = frame.get(id);
        escort.y += small ? -0.029 : -0.055;
        escort.d *= 1 + 0.38 * surge;
        escort.thrust += 0.75 * surge;
      }
    }
    return frame;
  }
  function outside(p, side, lead) {
    return {
      ...p,
      d: max(26, p.d * 1.08),
      x: side * ar * (lead ? 0.68 : 0.83),
      y: lead ? -0.025 : 0.32,
      roll: side * 0.48,
      yaw: side * 0.2,
    };
  }
  const ease = (t) => t * t * (3 - 2 * t);
  function maneuver(frame) {
    if (!motion) return;
    const { from, side, start, duration, camera } = motion;
    const progress = clamp((elapsed - start) / duration, 0, 1);
    if (progress >= 1) {
      motion = null;
      return;
    }
    const width = min(0.84, ar / 1.65);
    for (const [i, p] of from)
      if (!frame.has(i)) frame.set(i, outside(p, p.x < -0.04 ? -1 : p.x > 0.04 ? 1 : -side, false));
    for (const [i, b] of frame) {
      const leader = i === selected;
      if (leader && motion.keepLead) continue;
      const a = from.get(i) ?? outside(b, leader ? side : Math.sign(b.x) || side, leader);
      const wasLead = i === motion.old;
      const lag = camera ? 0 : wasLead ? 0 : leader ? 0.065 : 0.035 + 0.055 * clamp(a.y + 0.15, 0, 1);
      const t = clamp((progress - lag) / (1 - lag), 0, 1);
      const f = ease(t),
        arc = 4 * f * (1 - f);
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const large = leader || wasLead;
      const passing = motion.promoted?.has(i);
      const strength = motion.reorder ? 1 : camera ? 0.3 : 1;
      const bank = clamp((dx / width) * 1.9, -1, 1);
      const bow = !camera
        ? passingArc(leader, wasLead, frame.size, small)
        : motion.reorder
          ? large
            ? -0.02
            : passing
              ? 0.093
              : -0.039
          : 0;
      const bend = !small && from.has(i) ? (a.x + b.x) * 0.17 * min(1, abs(dy) * 7) : 0;
      const carry = t * (1 - t) ** 3 * duration;
      const at = (k) => lerp(a[k], b[k], f) + (a.v?.[k] ?? 0) * carry;
      // Let the outgoing ship shrink early. The crossing wing takes a
      // wider, more distant arc so its wings clear the other two ships.
      const pull = camera ? f : wasLead ? f + 0.21 * arc : leader ? f - 0.18 * arc : f;
      const retreat = large ? 0.14 : small ? 0.52 : 0.39;
      const inv =
        ((lerp(1 / a.d, 1 / b.d, pull) + (a.v?.inv ?? 0) * carry) *
          (1 + (passing && !large ? 0.19 * arc : 0))) /
        (camera ? 1 : 1 + arc * retreat);
      frame.set(i, {
        d: 1 / clamp(inv, 1 / 176, 1 / 5.8),
        x: at('x') + bend * arc * strength,
        y: at('y') + bow * arc * strength,
        pitch: at('pitch') + clamp(dy * 1.1, -0.17, 0.23) * arc * strength,
        roll: at('roll') - bank * (large ? 0.63 : 0.46) * arc * strength,
        yaw: at('yaw') - bank * (large ? 0.31 : 0.23) * arc * strength,
        thrust: at('thrust') + (passing ? 1 : large ? 0.68 : 0.36) * arc * strength,
      });
    }
  }
  function paintFormation(frame, dt, hot) {
    maneuver(frame);
    separateShips(frame, focal);
    const screen = new Map();
    for (const [i, p] of frame) {
      const old = lastFrame.get(i);
      if (old && dt > 0) {
        const v = (p.v = {});
        for (const k of ['x', 'y', 'pitch', 'yaw', 'roll', 'thrust']) {
          const limit = k === 'x' ? ar * 0.77 : k === 'y' ? 0.38 : 1.45;
          v[k] = clamp((p[k] - old[k]) / dt, -limit, limit);
        }
        v.inv = clamp((1 / p.d - 1 / old.d) / dt, -0.057, 0.057);
      }
      const lit = hot === i;
      (i === selected ? readout : wingButtons.get(i))?.classList.toggle('ignited', lit);
      const item = model(i);
      item.orbitHeat = hoverHeat(item.orbitHeat ?? 0, lit, dt, paused || reduced.matches);
      const q = camera.project(p);
      if (q.d < 2.7) continue;
      screen.set(i, q);
      fly(i, q.d, q.x, q.y, p.pitch, p.roll, p.yaw, p.thrust, 1, item.orbitHeat);
    }
    hitZones.sort((a, b) => a.depth - b.depth);
    overlay(screen);
    const plates = orbitCamera.active ? [readout.getBoundingClientRect()] : [];
    // Reserve the projected hulls before positioning the two wing labels.
    if (orbitCamera.active && !motion) {
      for (const p of screen.values()) {
        const x = innerWidth / 2 + innerHeight * p.x;
        const y = (0.5 - p.y) * innerHeight;
        const unit = innerHeight / p.d;
        const radius = (1.1 + abs(camera.sp) * 0.87) * unit;
        plates.push({
          left: x - 1.8 * unit,
          right: x + 1.8 * unit,
          top: y - radius,
          bottom: y + radius,
        });
      }
    }
    for (const [id, button] of wingButtons) {
      const p = screen.get(id);
      button.hidden = !p || !!motion;
      if (button.hidden) continue;
      const margin = (button.plateWidth ??= button.offsetWidth) / 2 + 9;
      const x = clamp((0.5 + p.x / ar) * innerWidth, margin, innerWidth - margin);
      let y = (0.5 - p.y - 1.26 / p.d) * innerHeight - 23;
      if (orbitCamera.active) {
        const top = Math.min(innerHeight * 0.31, small ? 172 : 115);
        y = clamp(y, top, innerHeight - (small ? 148 : 112));
        const occupied = plates.filter((box) => x + margin >= box.left && x - margin <= box.right);
        const choices = [y, ...occupied.flatMap((box) => [box.top - 33, box.bottom + 33])];
        y =
          choices
            .filter(
              (v) =>
                v >= top &&
                v <= innerHeight - (small ? 148 : 112) &&
                occupied.every((box) => v <= box.top - 33 || v >= box.bottom + 33),
            )
            .sort((a, b) => abs(a - y) - abs(b - y))[0] ?? y;
        plates.push({ left: x - margin, right: x + margin, top: y - 28, bottom: y + 28 });
      }
      button.classList.toggle('below', y > (0.5 - p.y) * innerHeight);
      button.style.left = x + 'px';
      button.style.top = y + 'px';
    }
    lastFrame = frame;
    if (!motion && queuedPilot !== null) select(queuedPilot);
  }

  function projectDeck(dt) {
    if (arrival !== null && (hangar.active || drag)) {
      // Give an interactive gesture priority over the remaining camera moves.
      arrival = null;
      change = { from: angle, elapsed: 0, duration: 0.24 };
    }
    if (arrival !== null) {
      if (descent >= 0.7) arrival += dt; // Tip forward as the veil clears at 0.69.
      const view = arrivalView(paused || reduced.matches ? 2 : arrival);
      angle = view.angle;
      if (preset !== view.preset) showPreset(view.preset);
      if (view.done) arrival = null;
    } else if (change) {
      change.elapsed += dt;
      const u = paused || reduced.matches ? 1 : min(1, change.elapsed / change.duration);
      angle = lerp(change.from, preset, ease(u));
      if (u === 1) change = null;
    }
    // Return to the deck horizon before climbing out through the clouds.
    const step = arrival !== null ? angle : angle * ease(clamp((descent - 0.7) / 0.3, 0, 1));
    deck.eye = hangar.step(deck, dt, paused || reduced.matches);
    if (deck.eye) deck.eye.focal = focal;
    if (!!deck.eye !== (explore.getAttribute('aria-pressed') === 'true')) {
      document.body.classList.toggle('exploring', !!deck.eye);
      explore.setAttribute('aria-pressed', !!deck.eye);
      explore.querySelector('span').textContent = deck.eye ? 'Reset' : 'Explore';
      explore.title = deck.eye
        ? 'Restore this view (Esc)'
        : 'Explore the hangar · Drag to orbit, scroll to zoom, WASD to move';
    }
    outlook.mix = paused || reduced.matches ? 1 : min(1, outlook.mix + dt / 0.82);
    deck.outlook = outlook;
    highlightDeck(dt);
    if (deck.angle === step) return;
    deck.angle = step;
    const tilt = step * 0.5;
    deck.camera = deckCamera(deck, innerWidth, innerHeight, tilt);
    deck.lines = projectRows(deck, deck.camera, innerWidth, innerHeight);
    const titleY = min(0.25, deck.camera.top - 0.073);
    if (innerWidth > 680 && innerHeight > 510) {
      $('#terminal').style.top = titleY * 100 + '%';
      $('#bayTools').style.top = (titleY + 0.006) * 100 + '%';
    } else {
      $('#terminal').style.top = '';
      $('#bayTools').style.top = '';
    }
    for (const slot of deck.deck) {
      const line = deck.lines[slot.row];
      slot.horizontal = ((slot.x - 0.5) * deck.cols) / 0.94;
      slot.cx = 0.5 + slot.horizontal * line.spacing;
      slot.label.style.left = slot.cx * 100 + '%';
      slot.label.style.top = line.label * 100 + '%';
    }
  }
  function drawDeck(t) {
    const brake = 1 - ease(clamp((descent - 0.57) / 0.43, 0, 1));
    const factor = 1 + 0.72 * brake;
    const { launch, above, pitch } = deckPose(deck.angle, small);
    for (const [k, slot] of deck.deck.entries()) {
      const { id, cx, row, horizontal } = slot,
        line = deck.lines[row];
      const a = sin(t * 0.54 + k * 1.25);
      const depth = (5.82 * factor) / line.size;
      const lateral = ((cx - 0.5) * ar) / factor;
      const elevation = 0.165 + (0.335 - line.center - 0.19 * brake) / factor + 0.003 * a * (1 - above);
      const lane = laneAngle((cx - 0.5) * ar, line.center, focal, 0.445);
      const yaw = PI + lerp(lane, horizontal * 0.18 * (1 - above), launch);
      const item = model(id),
        camera = deck.eye;
      const spin = hangar.spin(id) * (1 - above);
      const heat = deck.heat[k];
      const lift = paused || reduced.matches ? 0 : heat * (1 - above) * 0.31;
      world.dock(
        item,
        depth,
        lateral,
        elevation + lift / depth,
        yaw + spin,
        PI + spin + launch * horizontal * 0.18 * (1 - above),
        t,
        pitch,
        camera,
        berth(deck, slot),
        1.16 + 0.036 * a + lift,
        heat,
        lift,
      );
      if (!item.ship.isEnabled()) continue;
      const p = item.ship.position;
      const ratio = focal / -p.z;
      const r = (ratio * item.ship.scaling.x) / item.model.fit.scale;
      if (camera) {
        hitZones.push({
          i: id,
          depth: -p.z,
          x: 0.5 + (p.x * ratio) / ar,
          y: 0.5 - (p.y - lift * camera.level) * ratio,
          w: (1.88 * r) / ar,
          h: (0.94 + camera.down) * r,
        });
        continue;
      }
      hitZones.push({
        i: id,
        x: 0.5 + lateral / ar,
        y: 0.5 - elevation,
        w: preset === 2 ? line.spacing * 0.46 : min(line.spacing * 0.46, (2.15 * r) / ar),
        h: min(line.radius, deck.camera.rowHeight * 0.43),
      });
    }
    if (deck.eye) hitZones.sort((a, b) => a.depth - b.depth);
  }
  // The same lead model dives through the atmosphere and reappears on ascent.
  function passage(t, dt) {
    if (descent > 0.55) {
      drawDeck(t);
      return;
    }
    const progress = ease(clamp(descent / 0.55, 0, 1));

    // Start from the last rendered attitude, including a camera change mid-turn.
    // On ascent, interpolate back into the live formation at its current phase.
    const frame = landed ? lastFrame : formation(t, position.x, position.y, enginePower);
    const arc = sin(progress * PI);
    for (const [id, slot] of frame) {
      if (!rows[id]) continue;
      const p = camera.project(slot);
      if (p.d < 2.7) continue;
      const item = model(id);
      item.orbitHeat = hoverHeat(item.orbitHeat ?? 0, false, dt, false);
      if (id === lastLeader) {
        fly(
          id,
          p.d * (1 + 1.15 * progress),
          lerp(p.x, 0, progress) + 0.1 * arc * min(ar, 1),
          lerp(p.y, -0.33, progress) + 0.087 * arc,
          p.pitch - 0.41 * arc,
          p.roll - 0.64 * arc,
          p.yaw + 0.2 * arc,
          p.thrust + arc,
          1,
          item.orbitHeat,
        );
      } else {
        const side = Math.sign(p.x) || 1;
        fly(
          id,
          p.d * (1 + progress),
          p.x + side * progress * ar,
          p.y + progress,
          p.pitch,
          p.roll + side * arc,
          p.yaw,
          p.thrust + arc,
          1,
          item.orbitHeat,
        );
      }
    }
  }
  if (location.hash === '#launch') {
    angle = 1;
    setCamera(1);
  }
  selected = linked?.id ?? visible[0];
  layout();
  descent = landed ? 1 : 0;
  document.body.classList.remove('travelling');
  drawMenu();
  pilotInfo();
  function render(now, prepareReturn = false) {
    const dt = prev && !prepareReturn ? clamp((now - prev) * 0.001, 0, 0.064) : 0;
    prev = now;
    if (
      document.hidden ||
      (!prepareReturn && document.querySelector('dialog[open]')) ||
      document.body.classList.contains('waiting')
    )
      return;
    if (!prepareReturn && !travelling()) weekend?.tick(paused ? 0 : dt);
    if (!paused) {
      enginePower = damp(enginePower, held ? 1 : 0, held ? 3.35 : 2.6, dt);
      elapsed += dt;
      orbit += dt * (1 + enginePower * 8);

      // Roll into the turn a little before the chase camera catches up.
      // Both filters converge on the same steering input without overshooting.
      Vector2.LerpToRef(attitude, aim, 1 - Math.exp(-6.5 * dt), attitude);
      Vector2.LerpToRef(position, aim, 1 - Math.exp(-4.77 * dt), position);
    }
    view = paused ? (wide ? 1.52 : 1) : damp(view, wide ? 1.52 : 1, 5.3, dt);
    camera = orbitView(orbitCamera.tick(dt, paused || reduced.matches), ar, focal);
    home.hidden = !orbitCamera.active && !wide;
    const t = elapsed,
      x = position.x,
      y = position.y,
      sp = enginePower;
    const flight = advanceOrbit(t);
    const target = landed ? 1 : 0;
    const previous = descent;
    if (paused || reduced.matches) descent = target;
    else if (travelling()) {
      const crossed = landed ? descent > 0.55 : descent <= 0.55;
      const ready = crossed || warmDestination(landed ? groups.hangar : groups.orbit);
      const next = descent + clamp(target - descent, -dt / 2.6, dt / 2.6);
      // On slower machines wait under full cloud cover for the final upload.
      descent = ready ? next : landed ? min(next, 0.54) : max(next, 0.56);
    }
    if (destinationHulls && !travelling()) {
      destinationHulls.stop();
      destinationHulls = null;
    }
    // Switch to the overhead camera under cloud cover. Direct links and
    // stats navigation skip the flight and keep their chosen perspective.
    if (previous <= 0.55 && descent > 0.55) {
      change = null;
      arrival = 0;
    }
    const transit = travelling();
    document.body.classList.toggle('travelling', transit || !!crossing);
    if (transit || veil.style.opacity !== '0') {
      veil.style.opacity = String(ease(clamp((0.14 - abs(descent - 0.55)) / 0.12, 0, 1)));
    }
    const rush = sin(descent * PI);
    if (descent > 0 || landed) projectDeck(dt);
    const sky = flight?.sky ?? (victory() ? jump(t) : -1);
    world.sky(ar, t, sp + rush * 0.86, orbit, x, y, view, descent, deck, 1, camera, sky);
    world.orient(camera);
    craft.forEach((item) => item.hide());
    const hot = landed ? undefined : hoveredPilot();
    hitZones.length = 0;
    if (live && !paused) score.mix(descent, sp);
    if (transit) passage(t, dt);
    else if (landed) drawDeck(t);
    else {
      const frame = formation(t, x, y, sp);
      if (flight) flyTransfer(frame, groups.orbit[0], ar, flight);
      paintFormation(frame, paused ? 0 : dt, crossing ? undefined : hot);
    }
    if (!prepareReturn) world.scene.render();
  }
  world.engine.runRenderLoop(() => render(performance.now()));
  function inspect(url) {
    const target = rows.find((r) => r.url === url);
    if (!target) return;
    select(target.id, true);
    descent = landed ? 1 : 0;
    details(false);
  }
  function openLinkedShip() {
    if (location.hash === '#ship') return details(false);
    if (!PRODUCTION) return;
    if (!location.hash.startsWith('#ship/')) {
      if (account.open) account.close();
      return;
    }
    const target = linkedShip(location.hash, rows);
    if (target) inspect(target.url);
    else {
      if (account.open) account.close();
      announce('Ship unavailable in the current fleet');
    }
  }
  if (location.hash.startsWith('#ship')) requestAnimationFrame(openLinkedShip);
  window.addEventListener('hashchange', openLinkedShip);

  return {
    apply,
    inspect,
  };
}
