import { showroom } from '../showroom/viewer.js';
import { createHorizon } from './render.js';
import lens from './lens.glsl';

showroom(
  createHorizon,
  {
    hero: [-0.74, 0.49],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.12],
    side: [Math.PI / 2, 0.1],
    aft: [Math.PI, 0.365],
    deck: [Math.PI, 0.94, 2.15],
  },
  { perspective: true, framing: 1.19, bankAngle: -0.065, lens },
);
