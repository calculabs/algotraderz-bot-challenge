import { installFlightViewer } from './flight-viewer.mjs';
import { makeWorld, unpack } from './babylon.js';
import { Vector2 } from '@babylonjs/core/Maths/math.vector.js';
import { hulls } from '../../src/fleet.mjs';
import snapshot from './snapshot.json';
import { simulation, simulate, scored, active, feed, clean } from './telemetry.mjs';
async function boot() {
  await unpack();
  const lerp = (a, b, t) => a + (b - a) * t,
    damp = (a, b, k, t) => lerp(a, b, 1 - Math.exp(-k * t)),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const $ = (q) => document.querySelector(q),
    canvas = $('#flight'),
    { sin, cos, PI, abs, max, min } = Math;
  const world = makeWorld(canvas);
  let ar, small;
  function size() {
    ar = innerWidth / innerHeight;
    small = ar < 1;
    world.resize(innerWidth, innerHeight);
  }
  size();
  addEventListener('resize', size);
  let paused = matchMedia('(prefers-reduced-motion:reduce)').matches,
    held = false,
    enginePower = 0,
    wide = false,
    selected = 0,
    zoom = 1,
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
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(drag[0] - e.clientX, drag[1] - e.clientY) < 6) {
      const hit = pick(e.clientX, e.clientY);
      if (hit) hit.i === selected ? details() : select(hit.i);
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
  let board = snapshot,
    sim = true,
    data = simulation(snapshot),
    ranking = scored(data),
    rows = [],
    pollController = null;
  function indexRows() {
    rows = ranking.slice().sort((a, b) => a.id - b.id);
  }
  indexRows();
  const signed = (n, unit = '') =>
    !Number.isFinite(n)
      ? '—'
      : (n > 0 ? '+' : n < 0 ? '−' : '') +
        unit +
        Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cash = (n) => signed(n, '$'),
    percent = (n) => (Number.isFinite(n) ? signed(n) + '%' : '—');
  const dollars = (n) =>
    Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—';
  const tone = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  const rankText = (r) => (r.rank ? String(r.rank).padStart(2, '0') : '—');
  const status = (r) =>
    r.source === 'error'
      ? 'Data unavailable'
      : r.drawdown?.breached
        ? 'Breached'
        : !r.traded
          ? 'No trades yet'
          : 'Competing';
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
    for (const r of ranking) {
      const b = document.createElement('button'),
        label = document.createElement('small');
      b.dataset.slot = r.id;
      b.textContent = rankText(r) + '  ' + r.name;
      label.textContent = active(r) ? percent(r.week_return) : status(r);
      label.className = active(r) ? tone(r.week_return) : 'warn';
      b.append(label);
      b.setAttribute('aria-current', r.id === selected);
      b.onclick = () => select(r.id);
      menu.append(b);
    }
  }
  function pilotInfo() {
    const r = rows[selected];
    $('#name').textContent = hulls[r.ship.hull][0];
    $('#hull').textContent = 'Fleet';
    $('#place').textContent = rankText(r);
    $('#readname').textContent = r.name;
    const low =
      r.drawdown?.mll > 0 && r.drawdown.cushion != null && r.drawdown.cushion < r.drawdown.mll * 0.25;
    $('#result').textContent = active(r)
      ? percent(r.week_return) + '   ·   ' + cash(r.week_pnl)
      : status(r);
    $('#result').className = active(r) ? tone(r.week_return) : 'warn';
    $('#place').className = low ? 'warn' : '';
    readout.title = 'Weekly return and P&L · Click for full stats';
    readout.setAttribute('aria-label', r.name + ', ' + $('#result').textContent + '. View stats');
    for (const el of menu.children) el.setAttribute('aria-current', el.dataset.slot == selected);
    if (account.open) fillDetails();
  }
  const showShip = installFlightViewer(account);
  function fillDetails() {
    const r = rows[selected],
      dd = r.drawdown,
      valid = r.source !== 'error',
      score = active(r);
    const color = dd?.breached
      ? '#ff9a94'
      : { 1: '#ffae6a', 2: '#a8dae6', 3: '#eaa494' }[r.rank] || '#79d8ff';
    account.style.setProperty('--medal', color);
    account.querySelector('.flight-rank').textContent = rankText(r);
    $('#flightPlace').textContent = (sim ? 'Simulation' : 'Board') + ' · ' + status(r);
    $('#flightName').textContent = r.name;
    account.querySelector('.flight-heading small').textContent = r.account_size
      ? dollars(r.account_size) + ' account'
      : '';
    for (const b of account.querySelectorAll('.cycle')) b.hidden = rows.length < 2;
    showShip(r);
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
    stat('Weekly P&L', cash(r.week_pnl), tone(r.week_pnl));
    stat('Weekly return', percent(r.week_return), tone(r.week_return));
    stat('Today’s P&L', cash(r.today_pnl), tone(r.today_pnl));
    stat('Today’s return', percent(r.today_return), tone(r.today_return));
    stat('Today’s MFE', cash(r.today_mfe), tone(r.today_mfe));
    stat('Today’s MAE', cash(r.today_mae), tone(r.today_mae));
    stat('Weekly trades', r.trades);
    stat('Today’s trades', r.today_trades);
    stat(
      'Room to limit',
      dd?.breached ? 'Breached' : dollars(dd?.cushion),
      dd?.breached ? 'neg' : dd?.cushion != null && dd.cushion < dd.mll * 0.25 ? 'warn' : '',
    );
    stat('Loss limit', dollars(dd?.mll));
    const link = $('#venture');
    link.hidden = !r.url.startsWith('https://');
    if (link.hidden) link.removeAttribute('href');
    else link.href = r.url;
    $('#flightDestination').textContent = r.url.startsWith('https://topstepx.com/')
      ? 'TopstepX stats'
      : 'Account stats';
    $('#footnote').textContent = sim
      ? link.hidden
        ? 'Demo ship · Simulated results only.'
        : 'Simulated results. Venture out opens the real account.'
      : 'Board snapshot · ' + new Date(data.generated_at).toLocaleString();
  }
  function details() {
    if (!account.open) {
      account.showModal();
      account.scrollTop = 0;
      account.querySelector('.flight-readouts').scrollTop = 0;
    }
    fillDetails();
  }
  for (const [button, step] of [
    ['.prev', -1],
    ['.next', 1],
  ]) {
    account.querySelector(button).onclick = () => {
      const current = ranking.findIndex((r) => r.id === selected);
      select(ranking[mod(current + step, ranking.length)].id);
    };
  }
  readout.onclick = details;
  $('#close').onclick = () => account.close();
  account.onclick = (e) => {
    if (
      e.target === account &&
      (e.clientX < account.offsetLeft ||
        e.clientX > account.offsetLeft + account.offsetWidth ||
        e.clientY < account.offsetTop ||
        e.clientY > account.offsetTop + account.offsetHeight)
    )
      account.close();
  };
  function select(i) {
    const next = mod(i, rows.length);
    if (selected !== next) {
      const old = selected,
        side = lastFrame.has(next) ? Math.sign(lastFrame.get(next).x) || 1 : i > old ? 1 : -1;
      selected = next;
      flipped = !flipped;
      layout();
      startMove(side, false, old);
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
      readout.style.top = Math.round(h * y) + 'px';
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
  $('#prev').onclick = () => select(selected - 1);
  $('#next').onclick = () => select(selected + 1);
  $('#cam').onclick = () => {
    wide = !wide;
    zoom = 1;
    startMove(1, true);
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
    gap;
  function spread() {
    const [a, b] = touches.values();
    return max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || touches.size >= 2) return;
    if (!menu.hidden) {
      showMenu(false);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      gap = spread();
      drag = null;
      return;
    }
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    const pt = touches.get(e.pointerId);
    if (!pt) {
      canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    canvas.style.cursor = 'grabbing';
    pt.x = e.clientX;
    pt.y = e.clientY;
    if (touches.size === 2) {
      const d = spread();
      zoom = clamp((zoom * gap) / d, 0.7, 1.34);
      gap = d;
    } else if (drag)
      aim.set(
        clamp(((pt.x - drag[0]) / innerWidth) * 3.8, -1, 1),
        clamp(((drag[1] - pt.y) / innerHeight) * 4, -1, 1),
      );
  };
  canvas.onlostpointercapture = (e) => {
    touches.delete(e.pointerId);
    drag = null;
    aim.set(0, 0);
    canvas.style.cursor = '';
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.0015)), 0.7, 1.34);
    },
    { passive: false },
  );
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || account.open) return;
    if (e.key === 'Escape') showMenu(false);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      select(selected + (e.key === 'ArrowRight' ? 1 : -1));
    if (e.key === 'Shift' || e.key === 'ArrowUp') pedal(true);
    if (e.key === 'c') $('#cam').click();
    if (e.key === ' ' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault();
      togglePause();
    }
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'Shift' || e.key === 'ArrowUp') pedal(false);
  });
  addEventListener('blur', () => {
    pedal(false);
    aim.set(0, 0);
  });
  // Eight-bar analogue pad with a delayed glass lead.
  let audio,
    bus,
    echo,
    motor,
    hum,
    live = false,
    beat = 0,
    next = 0,
    timer;
  function voice(key, duration, gain, at, type = 'sine', detune = 0, attack = 0.05) {
    const osc = audio.createOscillator(),
      amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
    osc.detune.value = detune;
    amp.gain.setValueAtTime(0.00001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + attack);
    amp.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    osc.connect(amp);
    amp.connect(bus);
    osc.start(at);
    osc.stop(at + duration + 0.01);
  }
  function music() {
    if (next < audio.currentTime) next = audio.currentTime + 0.02;
    while (next < audio.currentTime + 0.15) {
      const chord = [
        [38, 53, 57, 60, 64],
        [34, 53, 57, 60, 62],
        [41, 53, 55, 57, 60],
        [36, 52, 55, 60, 62],
      ][(beat >> 4) % 4];
      if (beat % 16 === 0)
        for (let m of chord.slice(1))
          for (let i of [-5, 5]) voice(m, 9, 0.026, next, 'triangle', i, 0.89);
      if (beat % 2 === 0)
        voice(chord[0] - 12 + (beat % 4 ? 12 : 0), 1.6, 0.105, next, 'triangle', 0, 0.032);
      if (beat % 8 === 0 || beat % 8 === 3 || beat % 8 === 6)
        voice(chord[[3, 4, 2, 3, 1, 3, 4, 2][(beat >> 1) % 8]] + 12, 2.7, 0.041, next);
      if (beat % 4 === 0) {
        const o = audio.createOscillator(),
          v = audio.createGain();
        o.frequency.setValueAtTime(129, next);
        o.frequency.exponentialRampToValueAtTime(43, next + 0.12);
        v.gain.setValueAtTime(0.115, next);
        v.gain.exponentialRampToValueAtTime(0.0001, next + 0.42);
        o.connect(v);
        v.connect(bus);
        o.start(next);
        o.stop(next + 0.43);
      }
      next += 0.32;
      beat++;
    }
  }
  function sync() {
    if (!audio) return;
    clearInterval(timer);
    if (live && !paused && !document.hidden) {
      audio.resume();
      music();
      timer = setInterval(music, 77);
    } else audio.suspend();
  }
  $('#sound').onclick = () => {
    if (!audio) {
      audio = new AudioContext();
      bus = audio.createBiquadFilter();
      bus.type = 'lowpass';
      bus.frequency.value = 1320;
      echo = audio.createDelay(2);
      echo.delayTime.value = 0.48;
      const feedback = audio.createGain();
      feedback.gain.value = 0.28;
      motor = audio.createBiquadFilter();
      motor.type = 'lowpass';
      motor.frequency.value = 85;
      hum = audio.createGain();
      hum.gain.value = 0.029;
      motor.connect(hum);
      hum.connect(audio.destination);
      for (const hz of [42, 42.64, 84.08]) {
        const oscillator = audio.createOscillator();
        oscillator.type = 'triangle';
        oscillator.frequency.value = hz;
        oscillator.connect(motor);
        oscillator.start();
      }
      bus.connect(audio.destination);
      bus.connect(echo);
      echo.connect(feedback);
      feedback.connect(echo);
      feedback.connect(audio.destination);
    }
    live = !live;
    $('#sound').setAttribute('aria-pressed', live);
    if (paused && live) togglePause();
    else sync();
  };
  document.addEventListener('visibilitychange', sync);

  function fly(i, dist, x, y, pitch, roll, yaw, strength, scale = 1) {
    hitZones.push({
      i,
      depth: dist,
      x: 0.5 + x / ar,
      y: 0.5 - y,
      w: max(19 / innerWidth, (2.24 * scale) / dist / ar),
      h: max(18 / innerHeight, (1.18 * scale) / dist),
    });
    world.fly(model(i), dist, x, y, pitch, roll, yaw, strength, scale, enginePower, elapsed);
  }
  let seats = [],
    motion = null,
    lastFrame = new Map(),
    visitor = null,
    flipped = false;
  const mod = (n, d) => ((n % d) + d) % d;
  function layout() {
    const crew = ranking
      .filter(
        (r) => r.id !== selected && !r.drawdown?.breached && (!r.url.startsWith('demo:') || r.traded),
      )
      .map((r) => r.id);
    // The closest pair is the highest-ranked pair. Flip the lanes on a new focus.
    if (flipped)
      for (let k = 0; k + 1 < crew.length; k += 2) [crew[k], crew[k + 1]] = [crew[k + 1], crew[k]];
    seats = [selected, ...crew];
    if (visitor && seats.indexOf(visitor.id) < 5) visitor.id = null;
  }
  function apply(next, reset = false) {
    const current = rows[selected],
      old = new Map(rows.map((r) => [r.url, r])),
      prior = seats.join(',');
    const replace = next.rows.length !== rows.length || next.rows.some((r, i) => r.url !== rows[i].url);
    ranking = scored(next, reset ? null : data);
    data = next;
    indexRows();
    const match = rows.find((r) => r.url === current.url && r.name === current.name);
    if (!match && account.open) account.close();
    selected = match?.id ?? 0;
    if (replace) {
      lastFrame = new Map();
      visitor = null;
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
    layout();
    if (
      !replace &&
      (prior !== seats.join(',') || !!current.drawdown?.breached !== !!rows[selected].drawdown?.breached)
    ) {
      startMove(1, true);
      if (motion) {
        motion.keepLead =
          !!current.drawdown?.breached === !!rows[selected].drawdown?.breached && showAt <= elapsed;
        motion.reorder = true;
        motion.duration = 1.68;
        motion.promoted = new Set(
          ranking.filter((r) => r.rank && old.get(r.url)?.rank > r.rank).map((r) => r.id),
        );
      }
    }
    if (reset) clearTags();
    else tags(old);
    drawMenu();
    pilotInfo();
  }
  function scenario(event) {
    if (!sim) return;
    if (paused && !matchMedia('(prefers-reduced-motion:reduce)').matches) togglePause();
    if (event === 'reset') {
      apply(simulation(board), true);
      announce('Simulation reset');
      return;
    }
    let id = selected;
    if (event === 'pass') {
      const wingmen = ranking.filter((r) => r.id !== selected && active(r));
      const passer = wingmen[2] || wingmen.at(-1);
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
  function formation(t, x, y, sp) {
    const frame = new Map();
    const sep = min(0.84, ar / 1.65);
    // Settle at the wider framing first. Only the lead moves toward the camera.
    const since = t - arrivedAt;
    const closeUp = ease(clamp((since - holdSeconds) / zoomSeconds, 0, 1));
    const magnification = 1.12 / (1.16 - 0.16 * closeUp);
    const d =
      max(5.8, (max(8.91, 6.87 / ar) * max(view, small ? 0.855 : 0.7)) / magnification) *
      (1 + 0.16 * sp);
    // Only the camera waits. The lead keeps its gentle drift and bank.
    frame.set(selected, {
      d,
      x: x * min(ar * 0.105, 0.166) + 0.009 * sin(0.62 * t),
      y: -0.081 + 0.009 * cos(t * 0.93) + y * 0.111 + sp * 0.04,
      pitch: 0.311 + 0.025 * sin(t * 0.72) + attitude.y * 0.135 + sp * 0.033,
      roll: -0.041 + 0.053 * sin(0.65 * t) - attitude.x * 0.48,
      yaw: -0.034 - 0.024 * cos(t * 0.49) - 0.18 * x,
      thrust: 0.88 + 0.74 * sp,
    });
    const lead = frame.get(selected);
    if (rows[selected].drawdown?.breached) {
      Object.assign(lead, {
        x: ar * 0.19,
        y: -0.015,
        d: 28 / min(1, ar * 1.4),
        roll: 0.54 + 0.06 * sin(t * 0.5),
        pitch: 0.09,
      });
    }
    for (let k = 0; k < min(wide ? 10 : 4, seats.length - 1); k++) {
      const side = k % 2 === 0 ? -1 : 1,
        j = k >> 1;
      let dx = (small ? [0.61, 0.29, 0.69, 0.33, 0] : [0.585, 0.32, 0.788, 0.44, 0])[j] * sep;
      let dy = [0.024, 0.115, 0.17, 0.247, 0.28][j] + (small ? 0.041 : 0);
      const r = rows[seats[k + 1]];
      const depth =
        ([25, 46, 57, 71, 83][j] * (active(r) ? 1 + 0.066 * (k % 2) : 1.29)) / min(1, ar * 1.38);
      const flow = k * 1.67 + t * 0.43;
      frame.set(seats[k + 1], {
        d: depth * (1 + 0.07 * sin(flow) + sp * 0.18) * min(1.3, view),
        x: (side * (dx + 0.037 * sep * cos(flow * 0.84))) / max(0.91, view ** 0.43) - x * 0.066 * sep,
        y: dy + 0.022 * sin(flow) - y * 0.052,
        pitch: 0.14 + 0.04 * sin(flow),
        roll: side * (0.09 + 0.23 * sin(flow * 0.72)),
        yaw: -side * 0.09,
        thrust: 0.79 + sp * 0.48,
      });
    }
    // A passing pilot keeps the same identity through the flyby, unless recruited.
    const cycle = Math.floor(t / 15),
      q = t % 15;
    if (!wide && q > 5 && seats.length > 5) {
      if (visitor?.cycle !== cycle) visitor = { cycle, id: seats[5 + (cycle % (seats.length - 5))] };
      const i = visitor.id;
      if (frame.has(i)) visitor.id = null;
      if (visitor.id != null) {
        const a = (q - 5) / 10,
          side = cycle % 2 === 0 ? -1 : 1;
        frame.set(i, {
          d: (6.6 + 82 * a) / min(1, 1.3 * ar),
          x: side * (0.16 + 0.36 * (1 - a) ** 2 + 0.99 * a ** 4) * ar,
          y: (1 - a) ** 12 * 0.71 + 0.19 + 0.06 * sin(a * PI) + 0.06 * a,
          pitch: 0.16,
          roll: side * 0.39 * cos(a * PI),
          yaw: side * 0.11,
          thrust: 1 + sp * 0.6,
        });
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
      const cross = abs(dx) / width;
      const large = leader || wasLead;
      const passing = motion.promoted?.has(i);
      const strength = motion.reorder ? 1 : camera ? 0.3 : 1;
      // Bow toward the outside of the turn. The lead pair passes low while
      // ships exchanging sides on the upper deck clear the others overhead.
      const bank = clamp((dx / width) * 1.9, -1, 1);
      const overhead = a.y > 0.14 && b.y > 0.14;
      const bow = motion.reorder
        ? large
          ? -0.02
          : passing
            ? 0.093
            : -0.039
        : large
          ? -0.092
          : overhead && cross > 1.02
            ? 0.196
            : overhead && cross > 0.5
              ? 0.008
              : cross > 1.02
                ? 0.166
                : cross > 0.76
                  ? 0.065
                  : 0.028;
      const bend = from.has(i) ? (a.x + b.x) * 0.17 * min(1, abs(dy) * 7) : 0;
      const carry = t * (1 - t) ** 3 * duration;
      const at = (k) => lerp(a[k], b[k], f) + (a.v?.[k] ?? 0) * carry;
      // Interpolate apparent size in inverse depth, giving the outgoing craft
      // room to peel off before the incoming craft fills the foreground.
      const pull = camera ? f : wasLead ? f + 0.21 * arc : leader ? f - 0.18 * arc : f;
      const inv =
        (lerp(1 / a.d, 1 / b.d, pull) + (a.v?.inv ?? 0) * carry) *
        (1 + (passing && !large ? 0.19 * arc : 0));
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
  function paintFormation(frame, dt) {
    maneuver(frame);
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
      fly(i, p.d, p.x, p.y, p.pitch, p.roll, p.yaw, p.thrust);
    }
    hitZones.sort((a, b) => a.depth - b.depth);
    overlay(frame);
    lastFrame = frame;
  }

  layout();
  drawMenu();
  select(0);
  function render(now) {
    let dt = prev ? clamp((now - prev) * 0.001, 0, 0.064) : 0;
    prev = now;
    if (document.hidden || account.open) return;
    if (!paused) {
      enginePower = damp(enginePower, held ? 1 : 0, held ? 3.35 : 2.6, dt);
      elapsed += dt;
      orbit += dt * (1 + enginePower * 8);

      // Roll into the turn a little before the chase camera catches up.
      // Both filters converge on the same steering input without overshooting.
      Vector2.LerpToRef(attitude, aim, 1 - Math.exp(-6.5 * dt), attitude);
      Vector2.LerpToRef(position, aim, 1 - Math.exp(-4.77 * dt), position);
    }
    view = paused ? (wide ? 1.52 : 1) / zoom : damp(view, (wide ? 1.52 : 1) / zoom, 5.3, dt);
    const t = elapsed,
      x = position.x,
      y = position.y,
      sp = enginePower;
    world.sky(ar, t, sp, orbit, x, y, view);
    craft.forEach(({ ship }) => ship.setEnabled(false));
    hitZones.length = 0;
    if (live && !paused) {
      motor.frequency.setTargetAtTime(72 + sp * 284, audio.currentTime, 0.09);
      hum.gain.setTargetAtTime(0.022 + sp * 0.059, audio.currentTime, 0.09);
    }
    paintFormation(formation(t, x, y, sp), paused ? 0 : dt);
    world.scene.render();
  }
  world.engine.runRenderLoop(() => render(performance.now()));
  // Let a local preview link open directly to the showcase.
  if (location.hash === '#ship') requestAnimationFrame(details);
}
boot().catch((e) => {
  document.querySelector('#notice').textContent =
    'Unable to start the flight. Check WebGL 2 in this browser.';
  document.querySelector('#notice').classList.add('show');
  throw e;
});
