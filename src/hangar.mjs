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
  dialog.addEventListener('close', () => {
    if (active === host && !dialog.open) hideModel();
  });
  return (row) => {
    const design = designOf(row);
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
    `<div class="paint-row" data-palette="${key}"><span>${label}</span><div>${Object.entries(options[key])
      .map(
        ([k, hex]) =>
          `<button data-key="${key}" data-value="${k}" style="--paint:${hex}" aria-label="${label} ${k}" title="${titleCase(k)}"></button>`,
      )
      .join('')}</div></div>`;
  dialog.innerHTML = `
    <header><h2 id="hangarTitle">Ship hangar</h2>
    <select aria-label="Preview account" class="pilot"></select>
    <button class="flight-close" aria-label="Close hangar">×</button></header>
    <div class="workbench">
      <div class="showroom">
        <div class="model-title"><small></small><h3></h3></div>
        <div class="ship-view"></div>
        <div class="spin"><button data-turn="-1" aria-label="Rotate left">‹</button><span>Drag to rotate</span><button data-turn="1" aria-label="Rotate right">›</button></div>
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
        ${colors('primary')}${colors('accent')}${colors('canopy')}${colors('lights', 'Running lights')}${colors('engine')}
        <div class="save-row"><button class="reset">Reset</button>
        <button class="apply"></button></div>
        <div class="account-tools" ${local ? 'hidden' : ''}>
          <button class="copy">Copy /ship command</button>
          <button class="logout" hidden>Sign out</button>
        </div>
        <p class="save-note" role="status"></p>
      </div>
    </div>`;
  let row, design, rows, session;
  let dirty = false;
  const submit = q('.apply'), note = q('.save-note'), logout = q('.logout');
  function controls() {
    submit.textContent = local ? 'Apply locally' : session ? 'Save design' : 'Sign in with Discord';
    logout.hidden = !session;
    pilot.setAttribute('aria-label', session ? 'Your account' : 'Preview account');
    note.textContent = local ? 'Test flights are simulated. Only the design applies.'
      : session ? 'Saving to ' + row.name + ' · Slot ' + row.slot + '. Only the design changes.'
      : 'Preview any ship. Sign in to save to your own account.';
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
    showModel(q('.ship-view'), demo);
    controls();
  }
  function select() {
    row = rows[pilot.selectedIndex];
    design = designOf(row);
    dirty = false;
    effect.value = 'live';
    render();
  }
  function open(draft) {
    const all = getRows() || [];
    rows = session
      ? session.accounts.map((a) => ({ ...all.find((r) => recordKey(r) === recordKey(a)), ...a }))
      : all;
    if (!rows.length) {
      dialog.close();
      return;
    }
    const selected = draft?.key ?? pilot.value;
    pilot.replaceChildren(...rows.map((r) => {
      const label = session ? r.name + ' · Slot ' + r.slot : r.name;
      return new Option(label, recordKey(r), false, recordKey(r) === selected);
    }));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (draft?.ship) {
      row = rows[pilot.selectedIndex];
      effect.value = 'live';
      design = designOf({ ship: draft.ship });
      dirty = true;
      render();
    } else select();
  }
  button.onclick = () => open();
  // An unsaved design goes with the player until saved or reset. Switching
  // preview subjects while signed out still loads each public ship.
  pilot.onchange = () => {
    if (!session || !dirty) return select();
    row = rows[pilot.selectedIndex];
    render();
  };
  effect.onchange = render;
  q('.reset').onclick = select;
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.turn) viewer?.turn((Number(b.dataset.turn) * Math.PI) / 4);
    if (b?.dataset.key) {
      dirty = true;
      design[b.dataset.key] = b.dataset.value;
      render();
    }
    if (b?.classList.contains('flight-close')) dialog.close();
  });
  function draft() {
    return { key: recordKey(row), ship: dirty ? { ...design } : null };
  }
  function signOut(message) {
    const previous = session;
    session = null;
    open(draft());
    note.textContent = message;
    if (previous) hangarRequest('logout', {}, previous.token).catch(() => {});
  }
  logout.onclick = () => signOut('Signed out of Hangar.');
  submit.onclick = async () => {
    if (local) {
      apply(row, { ...design }, true);
      dialog.close();
      return;
    }
    button.disabled = true;
    dialog.querySelector('.workbench').inert = true;
    pilot.disabled = true;
    note.textContent = session ? 'Saving…' : 'Connecting to Discord…';
    try {
      if (!session) return await signIn(draft());
      const { slot, url } = row;
      const { ship } = await hangarRequest('save', { slot, url, ship: design }, session.token);
      session.accounts.find((a) => a.slot === slot).ship = ship;
      row.ship = ship;
      dirty = false;
      apply(row, ship, false);
      note.textContent = 'Saved to ' + row.name + '. Other viewers will see it after refresh.';
    } catch (error) {
      if (session && [401, 409].includes(error.status)) {
        signOut(error.status === 409 ? 'Your entry changed. Sign in again to choose an account.'
          : 'Session expired. Sign in again to save this design.');
      } else {
        note.textContent = session ? 'Couldn’t save. Try again or use /ship in Discord.'
          : 'Couldn’t connect to Discord. Try again or use /ship.';
      }
    } finally {
      button.disabled = false;
      dialog.querySelector('.workbench').inert = false;
      pilot.disabled = false;
    }
  };
  q('.copy').onclick = async () => {
    const cmd = '/ship slot:' + (row.slot || 1) + ' ' +
      Object.keys(options).map((k) => k + ':' + design[k]).join(' ');
    try {
      await navigator.clipboard.writeText(cmd);
      note.textContent = 'Copied. Choose your own slot when you use /ship in Discord.';
    } catch {
      note.textContent = cmd;
    }
  };
  dialog.onclose = () => {
    if (active === q('.ship-view')) hideModel();
  };
  return async () => {
    const result = await login;
    if (!result) return;
    session = result.session;
    open(result.draft);
    if (result.message) note.textContent = result.message;
  };
}
