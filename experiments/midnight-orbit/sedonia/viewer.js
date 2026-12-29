import { showroom } from '../showroom/viewer.js';
import { createSedonia } from './render.js';

function preview(scene) {
  const ship = createSedonia(scene);
  const button = document.querySelector('#boost');
  button.onclick = () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', on);
    ship.setBoost(on);
  };
  return ship;
}
showroom(
  preview,
  {
    hero: [-1.036, 0.018],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.028],
    side: [-Math.PI / 2, 0],
    aft: [-2.93, 0.105],
    city: [-0.76, 0.36, 2.31, [0, 0.79, 3.34]],
  },
  { perspective: true, distance: 18.6, framing: 0.936, bankAngle: -0.154 },
);
