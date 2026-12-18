// Public viewer extracted from hangar.mjs
import { designOf, hulls, titleCase } from '../../src/fleet.mjs';

import { unpack } from './babylon.js';
let viewer, loading, active;
export function turnModel(delta) {
  viewer?.turn(delta);
}
export function showModel(target, row, origin) {
  active = target;
  if (viewer) {
    viewer.show(target, row, origin);
    return;
  }
  loading ??= import('./bab-view.js').then(async (m) => {
    await unpack();
    return m.createViewer();
  });
  loading
    .then((v) => {
      if (active !== target || !target.isConnected) return;
      viewer = v;
      v.show(target, row, origin);
    })
    .catch(() => {
      target.closest('dialog')?.classList.remove('boarding');
      target.classList.add('offline');
    });
}
export function hideModel(target) {
  if (target && target !== active) return;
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
    if (dialog.classList.contains('returning')) {
      event.preventDefault();
      return;
    }
    if (active !== host) return;
    if (
      !event.shiftKey &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      ['ArrowLeft', 'ArrowRight'].includes(event.key)
    ) {
      event.preventDefault();
      if (!event.repeat) dialog.querySelector(event.key === 'ArrowLeft' ? '.prev' : '.next').click();
      return;
    }
    const action = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
      '+': 'in',
      '=': 'in',
      '-': 'out',
      0: 'reset',
    }[event.key];
    if (!action || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    viewer?.adjust(action);
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dialog.classList.remove('boarding', 'boarded', 'returning');
    if (active === host) hideModel();
  });
  function show(row, origin) {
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
    showModel(host, row, origin);
  }
  function fly(row, direction, commit, done) {
    return active === host && viewer?.fly(row, direction, commit, done);
  }
  function depart(slot, landed, done) {
    return active === host && viewer?.depart(slot, landed, done);
  }
  return { show, fly, depart };
}

export const icons = {
  interceptor:
    'M20 1 25 14 31 19 37 5 36 23 29 24 28 30 23 30 20 26 17 30 12 30 11 24 4 23 3 5 9 19 15 14Z',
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
