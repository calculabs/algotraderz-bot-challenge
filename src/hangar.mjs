import { finishLogin, hangarRequest, signIn } from './hangar-auth.mjs';
import { designOf, catalog, hullsFor, isIceHull, icePaint, isPandaHull, nightwatchHull, afterglowHull, afterglowDefault, zandoHull, finishes, options, titleCase, recordKey } from './fleet.mjs';

const local =
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
export function installHangar(getRows, apply, { icons, showModel, hideModel, turnModel }) {
  const login = !local && finishLogin();
  const dialog = document.querySelector('#hangar');
  const button = document.querySelector('#hangarBtn');
  const q = (selector) => dialog.querySelector(selector);
  const colors = (key, label = titleCase(key)) =>
    `<div class="paint-row" data-palette="${key}"><span>${label}${key === 'underbelly' ? '<small></small>' : ''}</span><div>${Object.entries(
      options[key],
    )
      .map(
        ([k, hex]) =>
          `<button data-key="${key}" data-value="${k}" style="--paint:${hex}" aria-label="${label} ${titleCase(k)}" title="${titleCase(k)}"></button>`,
      )
      .join('')}</div></div>`;
  dialog.innerHTML = `
    <header><h2 id="hangarTitle">AlgoShip hangar</h2>
    <select aria-label="Your account" class="pilot" hidden></select>
    <button class="flight-close" aria-label="Close hangar">×</button></header>
    <div class="hangar-login">
      <p role="status"></p>
      <button class="sign-in">Sign in with Discord</button>
      <small>New here? Enter an account with <code>/join</code> in Discord.</small>
    </div>
    <div class="workbench" hidden>
      <div class="showroom">
        <div class="model-title"><small></small><h3></h3></div>
        <div class="ship-view"></div>
        <div class="spin"><button data-turn="-1" aria-label="Rotate left">‹</button><button class="flip"></button><button data-turn="1" aria-label="Rotate right">›</button></div>
        <div class="simulation"><label for="effect">Test flight</label>
          <select id="effect">
            <option value="live">Account stats</option><option value="profit">Profitable</option>
            <option value="loss">Losing</option><option value="trade">New trade</option>
            <option value="peak">Weekly high</option><option value="low">Low shield</option>
            <option value="off">Breached</option><option value="gold">Champion streak</option>
          </select>
        </div>
      </div>
      <div class="builder">
        <h3>Hull class</h3>
        <div class="hulls"></div>
        <p class="spec"></p>
        <button class="sunset" hidden>Restore sunset</button>
        <h3 class="paint-title">Colors</h3>
        <div class="finishes" hidden></div>
        <div class="palettes"></div>
        <div class="cloud-control" hidden>
          <label for="cloudIntensity">Cloud intensity</label>
          <input id="cloudIntensity" type="range" min="0" max="10" step="1">
          <output for="cloudIntensity"></output>
        </div>
        <div class="save-row"><button class="reset">Reset</button>
        <button class="apply"></button></div>
        <div class="account-tools" ${local ? 'hidden' : ''}>
          <button class="copy">Copy /ship command</button>
          <button class="logout">Sign out</button>
        </div>
        <p class="save-note" role="status"></p>
      </div>
    </div>`;
  // Local files get a standalone model, never a copy of another entry.
  let session = local ? { accounts: [{ name: 'Demo AlgoShip', url: 'demo' }] } : null;
  let row, design, rows, expiry;
  const drafts = new Map();
  let underside = false;
  const submit = q('.apply'),
    note = q('.save-note'),
    gate = q('.hangar-login');
  const bench = q('.workbench'),
    connect = q('.sign-in');
  function controls() {
    submit.textContent = local ? 'Keep demo design' : 'Save design';
    q('.copy').hidden = !!session.fleet || isIceHull(design.hull) || isPandaHull(design.hull) || [nightwatchHull, afterglowHull, zandoHull].includes(design.hull);
    note.textContent = local
      ? 'Local demo only. No leaderboard account is connected.'
      : 'Saving to ' + row.name + (row.slot ? ' · Slot ' + row.slot : '') + '. Only the design changes.';
  }
  const effect = q('#effect'),
    pilot = q('.pilot');
  const clouds = q('#cloudIntensity');
  clouds.oninput = () => {
    if (design.hull === afterglowHull) preview({ ...design, cloudIntensity: clouds.valueAsNumber });
  };
  function render() {
    const [name, style, description] = catalog[design.hull];
    const custom = design.hull === zandoHull;
    const fixed = isPandaHull(design.hull) || design.hull === nightwatchHull;
    const sunset = design.hull === afterglowHull;
    q('.sunset').hidden = !sunset;
    q('.cloud-control').hidden = !sunset;
    if (sunset) {
      clouds.value = design.cloudIntensity;
      const value = design.cloudIntensity === 0 ? '0 · Off' : design.cloudIntensity + ' / 10';
      clouds.setAttribute('aria-valuetext', value);
      q('.cloud-control output').value = value;
    }
    const palettes = q('.palettes');
    if (palettes.dataset.hull !== design.hull) {
      palettes.dataset.hull = design.hull;
      palettes.innerHTML = sunset
        ? colors('primary', 'Liquid hull') + colors('accent', 'Cloud highlights') + colors('lights', 'Cloud shadows') +
          colors('canopy') + colors('engine', 'Engine & comet tail')
        : colors('primary') + colors('accent') + colors('underbelly') + colors('canopy') +
          colors('lights', 'Running lights') + colors('engine');
    }
    q('.paint-title').hidden = fixed;
    q('.paint-title').textContent = custom ? 'Finish' : 'Colors';
    q('.finishes').hidden = !custom;
    for (const palette of dialog.querySelectorAll('[data-palette]')) {
      palette.hidden = fixed || custom || (isIceHull(design.hull) && !icePaint(design.hull, palette.dataset.palette));
    }
    q('.model-title small').textContent = custom ? finishes[design.finish][0] : style;
    q('.model-title h3').textContent = name;
    q('.spec').textContent = description;
    dialog
      .querySelectorAll('[data-key]')
      .forEach((b) => b.setAttribute('aria-pressed', design[b.dataset.key] === b.dataset.value));
    const demo = { ...row, ship: { ...design } };
    if (effect.value !== 'live') {
      demo.traded = true;
      demo.drawdown = null;
      demo.week_return = 0;
      demo.flight = {};
      switch (effect.value) {
        case 'profit':
          demo.week_return = 2;
          break;
        case 'loss':
          demo.week_return = -1;
          break;
        case 'off':
          demo.drawdown = { breached: true };
          break;
        case 'low':
          demo.drawdown = { mll: 2000, cushion: 240 };
          break;
        case 'trade':
          demo.flight.ignition = Date.now();
          break;
        case 'peak':
          demo.flight.pulse = Date.now();
          break;
        case 'gold':
          demo.record = { wins: 3, best: 3 };
          break;
      }
    }
    q('.flip').textContent = underside ? 'View top' : 'View underside';
    q('.ship-view').classList.toggle('underside', underside);
    if (!sunset) q('[data-palette=underbelly] small').textContent = titleCase(design.underbelly);
    showModel(q('.ship-view'), demo);
    controls();
  }
  function select() {
    underside = false;
    row = rows[pilot.selectedIndex];
    const available = hullsFor(row.owner, row.url);
    q('.hulls').innerHTML = Object.entries(available).map(([k, [name]]) =>
      `<button data-key="hull" data-value="${k}"${isIceHull(k) ? ' data-ice' : ''}><svg viewBox="0 0 40 32" aria-hidden="true"><path fill="currentColor" d="${icons[k]}"/></svg>${name}</button>`
    ).join('');
    q('.finishes').innerHTML = Object.hasOwn(available, zandoHull)
      ? Object.entries(finishes).map(([key, [label]]) =>
          `<button data-key="finish" data-value="${key}">${label}</button>`
        ).join('')
      : '';
    design = drafts.get(recordKey(row))?.current ?? designOf(row);
    effect.value = 'live';
    render();
  }
  function open(message) {
    gate.hidden = !!session;
    bench.hidden = !session;
    pilot.hidden = !session || local;
    dialog.classList.toggle('locked', !session);
    if (!session) {
      gate.querySelector('p').textContent = message || 'Sign in to customize your AlgoShips.';
    } else {
      // The public roster can enrich a permitted ship's stats, never grant access.
      const all = getRows() || [];
      rows = session.accounts.map((a) => ({ ...all.find((r) => recordKey(r) === recordKey(a)), ...a }));
      const selected = pilot.value;
      pilot.setAttribute('aria-label', session.fleet ? 'Fleet account' : 'Your account');
      pilot.replaceChildren(
        ...rows.map((r) => {
          const label = r.slot ? r.name + ' · Slot ' + r.slot : r.name;
          return new Option(label, recordKey(r), false, recordKey(r) === selected);
        }),
      );
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (session) select();
  }
  button.onclick = () => open();
  pilot.onchange = select;
  effect.onchange = render;
  q('.flip').onclick = () => {
    underside = !underside;
    render();
  };
  q('.reset').onclick = () => {
    drafts.delete(recordKey(row));
    select();
  };
  function preview(next) {
    const key = recordKey(row);
    const draft = drafts.get(key) ?? {};
    draft.current = design = next;
    if (next.hull === afterglowHull) draft.sunset = next;
    else draft.standard = next;
    drafts.set(key, draft);
    render();
  }
  q('.sunset').onclick = () => {
    if (design.hull !== afterglowHull) return;
    preview({ ...afterglowDefault });
  };
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.classList.contains('flight-close')) dialog.close();
    if (!session) return;
    if (b?.dataset.turn) turnModel((Number(b.dataset.turn) * Math.PI) / 4);
    if (b?.dataset.key) {
      if (b.dataset.key === 'underbelly') underside = true;
      if (['primary', 'canopy'].includes(b.dataset.key)) underside = false;
      const { key, value } = b.dataset;
      if (key === 'hull') {
        if (!Object.hasOwn(hullsFor(row.owner, row.url), value) || design.hull === value) return;
        // Keep the cloud palette independent while trying standard hulls.
        const draft = drafts.get(recordKey(row));
        if (value === afterglowHull) {
          return preview(draft?.sunset ?? (row.ship?.hull === value ? designOf(row) : { ...afterglowDefault }));
        }
        if (design.hull === afterglowHull) {
          const standard = draft?.standard ?? designOf(row.ship?.hull === afterglowHull ? { ...row, ship: { hull: value } } : row);
          return preview({ ...standard, hull: value });
        }
      }
      preview({ ...design, [key]: value });
    }
  });
  function signOut(message) {
    const previous = session;
    clearTimeout(expiry);
    session = row = design = rows = null;
    drafts.clear();
    pilot.replaceChildren();
    note.textContent = '';
    hideModel(q('.ship-view'));
    if (dialog.open) open(message);
    else {
      bench.hidden = pilot.hidden = true;
    }
    if (previous?.token) hangarRequest('logout', {}, previous.token).catch(() => {});
  }
  q('.logout').onclick = () => signOut('Signed out of Hangar.');
  connect.onclick = async () => {
    connect.disabled = true;
    gate.querySelector('p').textContent = 'Connecting to Discord…';
    try {
      await signIn();
    } catch {
      gate.querySelector('p').textContent = 'Couldn’t connect to Discord. Try again or use /ship.';
    } finally {
      connect.disabled = false;
    }
  };
  submit.onclick = async () => {
    if (!session) return;
    const current = session;
    const account = current.accounts.find((a) => recordKey(a) === recordKey(row));
    button.disabled = bench.inert = pilot.disabled = true;
    note.textContent = 'Saving…';
    try {
      const { slot, url, owner } = account;
      const body = { slot, url, ship: design };
      if (current.fleet) body.target = owner;
      const { ship } = local
        ? { ship: { ...design } }
        : await hangarRequest('save', body, current.token);
      if (current !== session) return;
      account.ship = row.ship = ship;
      drafts.delete(recordKey(row));
      if (!local) apply(row, ship);
      note.textContent = local
        ? 'Demo design kept on this page.'
        : 'Saved to ' + row.name + '. Other viewers will see it after refresh.';
    } catch (error) {
      if (current !== session) return;
      if ([401, 403, 409].includes(error.status)) {
        signOut(
          error.status === 409
            ? 'This entry changed. Sign in again to choose an account.'
            : 'Session expired. Sign in again to continue.',
        );
      } else {
        note.textContent = 'Couldn’t save. Please try again.';
      }
    } finally {
      button.disabled = bench.inert = pilot.disabled = false;
    }
  };
  q('.copy').onclick = async () => {
    const cmd =
      '/ship slot:' +
      row.slot +
      ' ' +
      Object.keys(options)
        .map((k) => k + ':' + design[k])
        .join(' ');
    try {
      await navigator.clipboard.writeText(cmd);
      note.textContent = 'Copied. Use /ship in Discord to apply this design.';
    } catch {
      note.textContent = cmd;
    }
  };
  dialog.onclose = () => {
    hideModel(q('.ship-view'));
  };
  return {
    async resume() {
      const result = await login;
      if (!result) return;
      session = result.session;
      if (session)
        expiry = setTimeout(
          () => signOut('Session expired. Sign in again.'),
          (session.ttl || 3600) * 1000,
        );
      open(result.message);
    },
  };
}
