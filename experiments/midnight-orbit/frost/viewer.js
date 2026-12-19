import { showroom } from '../showroom/viewer.js';
import { createFrost } from './render.js';
const views = {
  hero: [0.88, 0.57],
  top: [Math.PI, Math.PI / 2],
  front: [0, 0],
  aft: [Math.PI - 0.32, 1.15],
  side: [Math.PI / 2, 0],
};
showroom(createFrost, views);
