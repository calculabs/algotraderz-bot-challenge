import { showroom } from '../showroom/viewer.js';
import { createBreakWav } from './render.js';
const aim = [0.12, 0.88, 0.12];
function preview(scene) {
  const craft = createBreakWav(scene, true);
  const button = document.querySelector('#boost');
  let over = false,
    latched = false;
  button.onclick = () => {
    latched = !latched;
    craft.setTrick(latched);
    button.setAttribute('aria-pressed', latched);
    craft.hover(over || latched);
  };
  return {
    ...craft,
    animate(time) {
      craft.animate(time);
      const h = craft.rise;
      aim[0] = 0.12 - 0.71 * h;
      aim[1] = 0.88 + 2.22 * h;
      aim[2] = 0.12 - 0.63 * h;
    },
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
    pilot: [-0.85, 0.14, 2.35, aim],
  },
  { perspective: true, distance: 24, bankAngle: -0.048, framing: 0.985 },
);
