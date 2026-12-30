// Public viewer extracted from hangar.mjs
import { designOf, catalog, frostHull, infinityHull, sovereignHull, sedoniaHull, isIceHull, mochiHull, patchHull, waveHull, snailHull, bobaHull, fixedFinish, aevumHull, nightfallHull, nightwatchHull, afterglowHull, mobiusHull, zandoHull, finishes, titleCase } from '../../src/fleet.mjs';

import { unpack } from './babylon.js';
let viewer, loading, active;
function loadViewer() {
  return (loading ??= import('./bab-view.js')
    .then(async (m) => {
      await unpack();
      return m.createViewer();
    })
    .catch((error) => {
      loading = null;
      throw error;
    }));
}
export function turnModel(delta) {
  viewer?.turn(delta);
}
export function showModel(target, row, origin) {
  active = target;
  if (viewer) {
    viewer.show(target, row, origin);
    return;
  }
  loadViewer()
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
      if (!event.repeat)
        dialog.querySelector(event.key === 'ArrowLeft' ? '.prev' : '.next').click();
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
    dialog.querySelector('.class-label').textContent = catalog[design.hull][0];
    const r = row.record;
    dialog.querySelector('.honors').textContent = r?.weeks
      ? [
          r.weeks + ' ' + (r.weeks === 1 ? 'week' : 'weeks'),
          r.wins + ' ' + (r.wins === 1 ? 'win' : 'wins'),
          r.best >= 2 ? r.best + ' in a row' : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : design.hull === zandoHull
        ? finishes[design.finish][0]
        : isIceHull(design.hull) || fixedFinish(design.hull) || design.hull === afterglowHull
          ? 'Signature AlgoShip'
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
  [mobiusHull]:
    'M20 12C35 -6 48 16 35 24C29 28 24 24 20 20C5 38 -8 16 5 8C11 4 16 8 20 12Z M17 16C4 1 4 31 17 16Z M23 16C36 31 36 1 23 16Z',
  [afterglowHull]:
    'M20 1C24 14 32 15 40 22L25 19L30 30L20 22L10 30L15 19L0 22C8 15 16 14 20 1Z',
  [aevumHull]:
    'M20 0C24 13 26 9 37 17Q42 21 38 26L29 24Q24 25 20 31Q16 25 11 24L2 26Q-2 21 3 17C14 9 16 13 20 0Z M20 12a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z M20 16a3 3 0 1 1 0 6a3 3 0 1 1 0-6Z',
  [nightfallHull]:
    'M15 1 17 1 17 7 23 7 23 1 25 1 33 15 34 25 30 28 27 26 27 31 13 31 13 26 10 28 6 25 7 15Z M17 18 17 22 23 22 23 18Z',
  [nightwatchHull]:
    'M20 0 26 8 30 9 31 12 40 17 31 21 30 26 24 26 23 24 17 24 16 26 10 26 9 21 0 17 9 12 10 9 14 8Z M20 5 17 11 17 14 23 14 23 11Z',
  [snailHull]:
    'M1 26Q3 24 7 24A12 12 0 1 1 29 22L32 17L30 10A2 2 0 1 1 32 9L34 15H36L37 9A2 2 0 1 1 39 10L38 17Q42 28 32 29H11Z M24 22C30 13 20 4 13 10C6 16 14 26 20 21C25 17 21 12 17 14C14 15 15 19 18 18C17 16 20 15 20 17C20 21 12 20 13 15C14 8 27 10 24 22Z',
  [waveHull]:
    'M0 17H7L11 8L15 22L20 0L25 26L29 11L32 17H40V20H30L29 18L25 32H23L20 13L16 30H14L10 17L9 20H0Z',
  [bobaHull]:
    'M1 17C1 8 11 6 16 7C17 2 25 3 26 10L29 13Q34 6 40 7Q39 13 36 16Q39 19 40 25Q34 25 29 19C21 28 1 30 1 17Z M7 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M14 21a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M20 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  [patchHull]:
    'M20 3C16 -2 9 6 17 7H19V10Q16 10 14 11C9 4 2 12 8 16L0 19V23L9 22C12 32 28 32 31 22L40 23V19L32 16C38 12 31 4 26 11Q24 10 21 10V7H23C31 6 24 -2 20 3Z M12 16L14 18L16 16L17 17L15 19L17 21L16 22L14 20L12 22L11 21L13 19L11 17Z M23 19A3 3 0 1 0 29 19A3 3 0 1 0 23 19',
  [mochiHull]:
    'M9 11 C3 2 16 0 16 7 Q20 6 24 7 C24 0 37 2 31 11 L33 14 40 12 36 18 32 19 C30 32 10 32 8 19 L4 18 0 12 7 14Z M12 19 C10 22 14 24 17 20 C20 15 15 14 12 19Z M23 20 C26 24 30 22 28 19 C25 14 20 15 23 20Z',
  [zandoHull]:
    'M20 0 Q24 7 24 14 L28 11 30 17 Q35 22 40 21 Q37 25 30 25 L34 31 28 27 23 28 22 26 Q20 28 18 26 L17 28 12 27 6 31 10 25 Q3 25 0 21 Q5 22 10 17 L12 11 16 14 Q16 7 20 0Z',
  [infinityHull]:
    'M20 0 23 8 22 10A10 10 0 0 1 24 29L24 32 20 30 16 32 16 29A10 10 0 0 1 18 10L17 8Z M18 13A7 7 0 0 0 17 26L19 23 16 19 19 16Z M22 13 21 16 24 19 21 23 23 26A7 7 0 0 0 22 13Z',
  [sedoniaHull]:
    'M0 16L6 14 7 10 8 13 10 12 11 5 13 12 15 10 16 13 20 13Q19 8 13 5Q23 6 24 13L28 14Q27 10 24 8Q30 9 31 14L34 15Q34 12 32 11Q36 12 36 15L40 16 36 17Q36 20 32 21Q34 20 34 17L31 18Q30 23 24 24Q27 22 28 18L24 19Q23 26 13 27Q19 24 20 19L12 20Z',
  [sovereignHull]:
    'M20 0 31 26 29 26 30 30 24 29 23 32 17 32 16 29 10 30 11 26 9 26Z M20 9 16 23 20 20 24 23Z',
  [frostHull]:
    'M20 0 23 9 28 11 23 5 22 6 20 0 18 6 17 5 12 11 17 9 18 14 16 22 20 25 24 22 22 14 23 9Z M19 32 C-6 27 8 4 16 14 Q18 21 12 18 Q15 18 14 15 C8 12 5 24 19 32 M21 32 C46 27 32 4 24 14 Q22 21 28 18 Q25 18 26 15 C32 12 35 24 21 32',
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
