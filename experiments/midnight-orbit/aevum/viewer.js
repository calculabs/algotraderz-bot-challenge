import { showroom } from '../showroom/viewer.js';
import { createAevum } from './render.js';
function preview(scene) {
  const craft = createAevum(scene);
  let boost = false,
    over = false;
  const button = document.querySelector('#boost');
  button.onclick = () => {
    boost = !boost;
    button.setAttribute('aria-pressed', boost);
    craft.hover(boost || over);
  };
  return {
    ...craft,
    hover(on) {
      over = on;
      craft.hover(boost || over);
    },
  };
}
showroom(
  preview,
  {
    hero: [-0.52, 0.271],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.015],
    side: [Math.PI / 2, 0.034],
    aft: [Math.PI, 0.19],
    core: [-0.29, 0.45, 2.24, [0, 0.57, 0]],
  },
  {
    perspective: true,
    distance: 32,
    bankAngle: 0.112,
    framing: 0.995,
    sweepRadius: 2.5,
    skyGrade: `
    p.y+=.108-.066*p.x;
    sky=vec3(.007,.008,.017)+(sky-vec3(.01,.026,.052))*vec3(1.,.73,.61);
    sky+=vec3(.78,.46,.31)*.57*exp(-5.3*length(pos-vec2(-aspect*.49,.42)));
  `,
  },
);
