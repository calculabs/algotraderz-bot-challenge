import { showroom } from '../showroom/viewer.js';
import { createPatch } from './render.js';
showroom(
  createPatch,
  {
    hero: [-0.41, 0.235],
    top: [Math.PI, Math.PI / 2],
    belly: [-0.34, -0.33],
    bottom: [0, -Math.PI / 2],
    front: [0, 0],
    aft: [Math.PI - 0.42, 0.32],
    side: [Math.PI / 2, 0],
  },
  { perspective: true, bankAngle: -0.065, distance: 11 },
);
