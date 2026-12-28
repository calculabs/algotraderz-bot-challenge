import { showroom } from '../showroom/viewer.js';
import { createBreakWav } from './render.js';
function preview(scene) {
  const craft = createBreakWav(scene);
  const button = document.querySelector('#boost');
  let over = false,
    latched = false;
  button.onclick = () => {
    latched = !latched;
    if (latched) craft.roll();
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
    hero: [-1.058, 0.197],
    front: [0, 0.08],
    side: [-Math.PI / 2, 0.06],
    top: [Math.PI, Math.PI / 2],
    aft: [-2.77, 0.2],
    pilot: [-0.85, 0.14, 2.6, [0.32, 0.88, -0.55]],
  },
  { perspective: true, distance: 24, bankAngle: -0.048, framing: 1.02 },
);
