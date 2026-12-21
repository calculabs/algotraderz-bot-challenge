import { showroom } from '../showroom/viewer.js';
import { createBoba } from './render.js';
function preview(scene) {
  const craft = createBoba(scene);
  const button = document.querySelector('#boost');
  let over = false,
    latched = false;
  button.onclick = () => {
    latched = !latched;
    button.setAttribute('aria-pressed', latched);
    craft.hover(over || latched);
  };
  return {
    ...craft,
    hover(on) {
      over = on;
      craft.hover(over || latched);
    },
  };
}
showroom(
  preview,
  {
    hero: [-0.875, 0.251],
    front: [0, 0.08],
    side: [-Math.PI / 2, 0.06],
    top: [Math.PI, Math.PI / 2],
    aft: [-2.77, 0.2],
    underside: [1.78, -0.84],
    pilot: [-0.34, 0.16, 2.6, [0, 1.67, 1.22]],
  },
  { perspective: true, distance: 24, bankAngle: 0.097, framing: 1.045 },
);
