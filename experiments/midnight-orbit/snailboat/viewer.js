import { showroom } from '../showroom/viewer.js';
import { createSnailboat } from './render.js';

function preview(scene) {
  const ship = createSnailboat(scene);
  const button = document.querySelector('#boost');
  let latched = false;
  button.onclick = () => {
    latched = !latched;
    button.setAttribute('aria-pressed', latched);
    ship.setTrick(latched);
  };
  return ship;
}

showroom(
  preview,
  {
    hero: [-1.106, 0.106],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.05],
    side: [-Math.PI / 2, 0.025],
    aft: [-2.91, 0.14],
    face: [
      -0.68,
      0.04,
      matchMedia('(max-width: 550px)').matches ? 1.44 : 1.87,
      [0.45, -0.12, 3.36],
    ],
  },
  { perspective: true, distance: 26, framing: 0.972, bankAngle: 0.034 },
);
