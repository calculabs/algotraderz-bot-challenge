import { showroom } from '../showroom/viewer.js';
import { createMochi } from './render.js';
showroom(
  createMochi,
  {
    hero: [-0.356, 0.241],
    top: [Math.PI, Math.PI / 2],
    belly: [-0.34, -0.33],
    bottom: [0, -Math.PI / 2],
    front: [0, 0],
    aft: [Math.PI - 0.42, 0.32],
    side: [Math.PI / 2, 0],
  },
  { perspective: true, bankAngle: 0.134 },
);
