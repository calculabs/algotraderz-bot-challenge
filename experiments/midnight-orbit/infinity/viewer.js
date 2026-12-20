import { showroom } from '../showroom/viewer.js';
import { sweepRadius } from './hull.js';
import { createInfinity } from './render.js';

function preview(scene) {
  const ship = createInfinity(scene);
  const flight = document.querySelector('#flight');
  flight.onclick = () => {
    const active = flight.getAttribute('aria-pressed') !== 'true';
    flight.setAttribute('aria-pressed', active);
    ship.flight(active);
  };
  return ship;
}
showroom(
  preview,
  {
    hero: [1.834, 0.309],
    top: [Math.PI / 2, Math.PI / 2],
    front: [0, 0.026],
    side: [Math.PI / 2, 0],
    aft: [Math.PI, 0.073],
  },
  { perspective: true, sweepRadius, distance: 25, framing: 1.01, bankAngle: -0.222 },
);
