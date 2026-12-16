import { craftKey } from './fleet.mjs';
// A day tab can be empty long after the first weekly result. Only the whole
// roster and the competition clock decide whether the fleet is still waiting.
export function awaitingTrade({ schedule, rows }, scope) {
  return (
    ['pre', 'active', 'break'].includes(schedule?.phase) &&
    (scope === 'overall' || scope === schedule.currentDay) &&
    rows.length > 0 &&
    rows.every((r) => !r.days_traded && !r.overall?.trades && !r.drawdown?.breached) &&
    (schedule.phase === 'pre' || rows.some((r) => r.source !== 'error'))
  );
}

export function countdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

// Limit simultaneous detailed 3D models. Distribute accounts evenly so the
// last group is never a single leftover ship.
export function fleetGroups(rows) {
  // Group before paging. Losses and flat results still count as trades.
  const ordered = [...rows.filter((r) => r.figures), ...rows.filter((r) => !r.figures)];
  const count = Math.ceil(rows.length / 9);
  return Array.from({ length: count }, (_, i) =>
    ordered.slice(Math.round((i * rows.length) / count), Math.round(((i + 1) * rows.length) / count)),
  );
}

// Start the untraded ships on their own row, even when the last row of
// results has space. Keep each row centered in the hangar.
export function fleetRows(total, scored, wide) {
  const sizes = [];
  for (const count of [scored, total - scored]) {
    if (!count) continue;
    const columns = wide ? (count <= 4 ? count : Math.ceil(count / 2)) : 3;
    for (let left = count; left > 0; left -= columns) sizes.push(Math.min(left, columns));
  }
  return sizes;
}

// Filter by account, not owner. One trader can have both a podium ship and
// another entry waiting in the bay, including when the podium cap applies.
export function remainingFleet(rows, podium) {
  const occupied = new Set(podium.map((r) => r.name));
  return rows.filter((r) => !occupied.has(r.name) && !r.drawdown?.breached);
}

export function createLaunchBay(slot, data, onOpen, compact = false) {
  const week = data.week.start;
  const opensAt = Date.parse(week);
  const rosterKey = (rows) => JSON.stringify(rows.map((r) => [...craftKey(r), !!r.figures]));
  let key, groups;
  let page = 0,
    scene,
    timer,
    disposed = false,
    launching = false,
    phase;
  const element = document.createElement('section');
  element.className = compact ? 'arena bay compact' : 'arena bay';
  element.setAttribute('aria-label', compact ? 'Launch bay, off-podium contenders' : 'Launch bay');
  element.innerHTML = `<div class="stage">
    <div class="arena-tools"><h2 class="arena-title">Launch bay <span class="fleet-count"></span></h2>
      <div class="camera"><span>Drag to orbit</span><button aria-label="Orbit left">‹</button><button aria-label="Orbit right">›</button></div>
    </div>
    <div class="bay-head"><h2></h2><div><i></i><span class="session"></span><b>·</b><span class="registered"></span></div></div>
    <span class="scene-loading" role="status">Loading fleet</span>
    <div class="idents"></div><div class="flare"></div>
  </div>
  <div class="bay-bottom">
    <div><span class="radar"></span><span class="tracking">Fleet ready</span><strong></strong></div>
    <span class="hint">Hover to ignite · Click for full stats</span>
    <button class="next-fleet"></button>
  </div>`;
  const heading = element.querySelector('.bay-head h2'),
    status = element.querySelector('.session');
  const next = element.querySelector('.next-fleet');
  function setRoster(rows) {
    const signature = rosterKey(rows);
    groups = fleetGroups(rows);
    // Values change on a poll even when the same ships remain in the bay.
    if (key === signature) {
      scene?.setFigures(groups[page]);
      return;
    }
    key = signature;
    next.hidden = groups.length === 1;
    const count = rows.length;
    element.querySelector('.registered').textContent =
      count + (count === 1 ? ' account' : ' accounts') + ' registered';
    if (compact)
      element.querySelector('.fleet-count').textContent =
        count + (count === 1 ? ' contender' : ' contenders');
    showGroup(Math.min(page, groups.length - 1));
  }
  function showGroup(i) {
    page = i;
    next.textContent = `Fleet ${page + 1} / ${groups.length} →`;
    next.setAttribute('aria-label', `Show next fleet, viewing ${page + 1} of ${groups.length}`);
    scene?.setFleet(groups[page]);
  }
  next.onclick = () => showGroup((page + 1) % groups.length);
  function tick() {
    const left = opensAt - Date.now();
    if (left <= 0) {
      update('active');
      onOpen();
      return;
    }
    heading.textContent = 'Market opens in ' + countdown(left);
    timer = setTimeout(tick, left % 1000 || 1000);
  }
  function update(value) {
    // A fallback snapshot can still say pre-open after the clock has rolled
    // over. Only the running countdown should request a refresh at the open.
    if (value === 'pre' && !(opensAt > Date.now())) value = 'active';
    if (phase === value || launching) return;
    clearTimeout(timer);
    phase = value;
    element.classList.toggle('pre', phase === 'pre');
    status.textContent = phase === 'pre' ? 'Pre-open' : phase === 'break' ? 'Session break' : 'Market open';
    scene?.setPhase(phase);
    if (phase === 'pre') tick();
    else heading.textContent = 'Awaiting first trade';
  }

  setRoster(data.rows);
  slot.replaceWith(element);
  update(data.schedule.phase);
  import('./launch-scene.mjs')
    .then(({ createScene }) => {
      if (disposed) return;
      scene = createScene(element, phase);
      element.classList.add('rendered');
      showGroup(page);
    })
    .catch((error) => {
      console.warn('Launch bay unavailable', error);
      scene?.dispose();
      scene = null;
      element.classList.remove('rendered');
      element.classList.add('unavailable');
    });

  return {
    element,
    compact,
    week,
    update,
    setRoster,
    launch(leader, multiple, done) {
      if (!scene?.canLaunch() || launching) return false;
      const group = groups.findIndex((list) =>
        list.some((r) => r.name === leader.name && r.url === leader.url),
      );
      if (group < 0) return false;
      if (group !== page) showGroup(group);
      launching = true;
      clearTimeout(timer);
      next.hidden = true;
      element.classList.remove('pre');
      element.classList.add('firing');
      heading.textContent = multiple ? 'Trading underway' : 'First trade';
      status.textContent = leader.name;
      scene.launch(
        groups[group].findIndex((r) => r.name === leader.name && r.url === leader.url),
        done,
      );
      return true;
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      scene?.dispose();
      element.remove();
    },
  };
}
