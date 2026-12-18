import { finishLogin, hangarRequest, signIn } from './hangar-auth.mjs';
import { designOf, hulls, options, titleCase, recordKey } from './fleet.mjs';

let viewer, loading, active;
function showModel(target, row) {
  active = target;
  if (viewer) {
    viewer.show(target, row);
    return;
  }
  loading ??= import('./ship-viewer.mjs').then((m) => m.createViewer());
  loading
    .then((v) => {
      if (active !== target || !target.isConnected) return;
      viewer = v;
      v.show(target, row);
    })
    .catch(() => {
      target.classList.add('offline');
    });
}
function hideModel() {
  active = null;
  viewer?.hide();
}
export function installFlightViewer(dialog) {
  const host = dialog.querySelector('.ship-view');
  dialog.querySelectorAll('[data-view]').forEach((button) => {
    button.onclick = () => {
      if (active === host) viewer?.adjust(button.dataset.view);
    };
  });
  dialog.onkeydown = (event) => {
    if (active !== host) return;
    const action = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
      '+': 'in', '=': 'in', '-': 'out', '0': 'reset' }[event.key];
    if (!action || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    viewer?.adjust(action);
  };
  dialog.addEventListener('close', () => {
    if (active === host && !dialog.open) hideModel();
  });
  return (row) => {
    const design = designOf(row);
    dialog.querySelector('.ship-spec path').setAttribute('d', icons[design.hull]);
    dialog.querySelector('.class-label').textContent = hulls[design.hull][0];
    const r = row.record;
    dialog.querySelector('.honors').textContent = r?.weeks
      ? [
          r.weeks + ' ' + (r.weeks === 1 ? 'week' : 'weeks'),
          r.wins + ' ' + (r.wins === 1 ? 'win' : 'wins'),
          r.best >= 2 ? r.best + ' in a row' : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : titleCase(design.primary) + ' / ' + titleCase(design.accent);
    showModel(host, row);
  };
}

const icons = {
  interceptor: 'M20 1 25 14 31 19 37 5 36 23 29 24 28 30 23 30 20 26 17 30 12 30 11 24 4 23 3 5 9 19 15 14Z',
  vanguard:
    'M20 0 24 10 28 14 24 13 Q37 23 39 31 L28 23 27 29 23 29 20 26 17 29 13 29 12 23 1 31 Q3 23 16 13 L12 14 16 10Z',
  phantom:
    'M20 2 Q14 11 6 15 Q2 17 0 28 Q8 21 12 23 L13 28 17 28 20 26 23 28 27 28 28 23 Q32 21 40 28 Q38 17 34 15 Q26 11 20 2Z',
  titan:
    'M20 3 25 8 Q36 1 38 15 L38 26 33 26 31 23 30 30 24 30 20 26 16 30 10 30 9 23 7 26 2 26 2 15 Q4 1 15 8Z',
  spectre:
    'M20 0 24 15 31 21 Q31 13 27 2 Q37 13 35 30 L30 26 26 30 20 26 14 30 10 26 5 30 Q3 13 13 2 Q9 13 9 21 L16 15Z',
  oracle:
    'M20 3 25 10 28 19 27 28 20 25 13 28 12 19 15 10Z M13 3 Q1 10 3 25 L8 20 Q7 12 13 3 M27 3 Q39 10 37 25 L32 20 Q33 12 27 3 M5 19 Q20 -4 35 19 Q20 3 5 19',
};
const local =
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
export function installHangar(getRows, apply) {
  const login = !local && finishLogin();
  const dialog = document.querySelector('#hangar');
  const button = document.querySelector('#hangarBtn');
  const q = (selector) => dialog.querySelector(selector);
  const colors = (key, label = titleCase(key)) =>
    `<div class="paint-row" data-palette="${key}"><span>${label}${key === 'underbelly' ? '<small></small>' : ''}</span><div>${Object.entries(options[key])
      .map(
        ([k, hex]) =>
          `<button data-key="${key}" data-value="${k}" style="--paint:${hex}" aria-label="${label} ${titleCase(k)}" title="${titleCase(k)}"></button>`,
      )
      .join('')}</div></div>`;
  dialog.innerHTML = `
    <header><h2 id="hangarTitle">Ship hangar</h2>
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
        <div class="hulls">${Object.entries(hulls)
          .map(
            ([k, [name]]) =>
              `<button data-key="hull" data-value="${k}"><svg viewBox="0 0 40 32" aria-hidden="true"><path fill="currentColor" d="${icons[k]}"/></svg>${name}</button>`,
          )
          .join('')}</div>
        <p class="spec"></p>
        <h3>Colors</h3>
        ${colors('primary')}${colors('accent')}${colors('underbelly')}${colors('canopy')}${colors('lights', 'Running lights')}${colors('engine')}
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
  let session = local ? { accounts: [{ name: 'Demo ship', url: 'demo' }] } : null;
  let row, design, rows, expiry;
  const drafts = new Map();
  let underside = false;
  const submit = q('.apply'), note = q('.save-note'), gate = q('.hangar-login');
  const bench = q('.workbench'), connect = q('.sign-in');
  function controls() {
    submit.textContent = local ? 'Keep demo design' : 'Save design';
    q('.copy').hidden = !!session.fleet;
    note.textContent = local ? 'Local demo only. No leaderboard account is connected.'
      : 'Saving to ' + row.name + (row.slot ? ' · Slot ' + row.slot : '') + '. Only the design changes.';
  }
  const effect = q('#effect'),
    pilot = q('.pilot');
  function render() {
    const [name, style, description] = hulls[design.hull];
    q('.model-title small').textContent = style;
    q('.model-title h3').textContent = name;
    q('.spec').textContent = description;
    dialog
      .querySelectorAll('[data-key]')
      .forEach((b) => b.setAttribute('aria-pressed', design[b.dataset.key] === b.dataset.value));
    const demo = { ...row, ship: { ...design } };
    if (effect.value !== 'live') {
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
    q('[data-palette=underbelly] small').textContent = titleCase(design.underbelly);
    showModel(q('.ship-view'), demo);
    controls();
  }
  function select() {
    underside = false;
    row = rows[pilot.selectedIndex];
    design = drafts.get(recordKey(row)) ?? designOf(row);
    effect.value = 'live';
    render();
  }
  function open(message) {
    gate.hidden = !!session;
    bench.hidden = !session;
    pilot.hidden = !session || local;
    dialog.classList.toggle('locked', !session);
    if (!session) {
      gate.querySelector('p').textContent = message || 'Sign in to customize your ships.';
    } else {
      // The public roster can enrich a permitted ship's stats, never grant access.
      const all = getRows() || [];
      rows = session.accounts.map((a) => ({ ...all.find((r) => recordKey(r) === recordKey(a)), ...a }));
      const selected = pilot.value;
      pilot.setAttribute('aria-label', session.fleet ? 'Fleet account' : 'Your account');
      pilot.replaceChildren(...rows.map((r) => {
        const label = r.slot ? r.name + ' · Slot ' + r.slot : r.name;
        return new Option(label, recordKey(r), false, recordKey(r) === selected);
      }));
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
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.classList.contains('flight-close')) dialog.close();
    if (!session) return;
    if (b?.dataset.turn) viewer?.turn((Number(b.dataset.turn) * Math.PI) / 4);
    if (b?.dataset.key) {
      if (b.dataset.key === 'underbelly') underside = true;
      if (['primary', 'canopy'].includes(b.dataset.key)) underside = false;
      design[b.dataset.key] = b.dataset.value;
      drafts.set(recordKey(row), design);
      render();
    }
  });
  function signOut(message) {
    const previous = session;
    clearTimeout(expiry);
    session = row = design = rows = null;
    drafts.clear();
    pilot.replaceChildren();
    note.textContent = '';
    if (active === q('.ship-view')) hideModel();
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
    const account = current.accounts.find(a => recordKey(a) === recordKey(row));
    button.disabled = bench.inert = pilot.disabled = true;
    note.textContent = 'Saving…';
    try {
      const { slot, url, owner } = account;
      const body = { slot, url, ship: design };
      if (current.fleet) body.target = owner;
      const { ship } = local ? { ship: { ...design } } : await hangarRequest('save', body, current.token);
      if (current !== session) return;
      account.ship = row.ship = ship;
      drafts.delete(recordKey(row));
      if (!local) apply(row, ship);
      note.textContent = local ? 'Demo design kept on this page.'
        : 'Saved to ' + row.name + '. Other viewers will see it after refresh.';
    } catch (error) {
      if (current !== session) return;
      if ([401, 403, 409].includes(error.status)) {
        signOut(error.status === 409 ? 'This entry changed. Sign in again to choose an account.'
          : 'Session expired. Sign in again to continue.');
      } else {
        note.textContent = 'Couldn’t save. Please try again.';
      }
    } finally {
      button.disabled = bench.inert = pilot.disabled = false;
    }
  };
  q('.copy').onclick = async () => {
    const cmd = '/ship slot:' + row.slot + ' ' +
      Object.keys(options).map((k) => k + ':' + design[k]).join(' ');
    try {
      await navigator.clipboard.writeText(cmd);
      note.textContent = 'Copied. Use /ship in Discord to apply this design.';
    } catch {
      note.textContent = cmd;
    }
  };
  dialog.onclose = () => {
    if (active === q('.ship-view')) hideModel();
  };
  return {
    async resume() {
      const result = await login;
      if (!result) return;
      session = result.session;
      if (session) expiry = setTimeout(() => signOut('Session expired. Sign in again.'), (session.ttl || 3600) * 1000);
      open(result.message);
    },
  };
}
