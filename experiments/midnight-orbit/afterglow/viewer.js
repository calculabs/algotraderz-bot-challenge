import { showroom } from '../showroom/viewer.js';
import { createAfterglow } from './render.js';

showroom(
  createAfterglow,
  {
    hero: [-0.836, 0.475],
    top: [Math.PI, Math.PI / 2],
    belly: [-0.46, -0.45],
    front: [0, 0],
    aft: [-2.16, 0.51],
    side: [Math.PI / 2, 0],
  },
  { perspective: true, framing: 1.16, bankAngle: 0.035 },
);
