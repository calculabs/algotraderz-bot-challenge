import { showroom } from '../showroom/viewer.js';
import { createSovereign } from './render.js';

function preview(scene) {
  const ship = createSovereign(scene);
  const btn = document.querySelector('#flight');
  btn.onclick = () => {
    const engaged = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', engaged);
    btn.textContent = engaged ? 'Recall' : 'Launch';
    ship.deploy(engaged);
  };
  return ship;
}

showroom(
  preview,
  {
    hero: [0.698, 0.212],
    top: [Math.PI / 2, Math.PI / 2],
    front: [0, 0.026],
    side: [Math.PI / 2, 0.044],
    aft: [Math.PI, 0.044],
  },
  { perspective: true, distance: 43, framing: 1, bankAngle: 0.059 },
);
