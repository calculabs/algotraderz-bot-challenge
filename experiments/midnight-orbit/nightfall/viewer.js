import { showroom } from '../showroom/viewer.js';
import { createNightfall } from './render.js';

function preview(scene) {
  const craft = createNightfall(scene);
  const flight = document.querySelector('#flight');
  const boost = document.querySelector('#boost');
  let boosted = false,
    over = false;
  flight.onclick = () => {
    const engaged = flight.getAttribute('aria-pressed') !== 'true';
    flight.setAttribute('aria-pressed', engaged);
    flight.textContent = engaged ? 'Recall' : 'Deploy';
    craft.deploy(engaged);
  };
  boost.onclick = () => {
    boosted = !boosted;
    boost.setAttribute('aria-pressed', boosted);
    craft.hover(over || boosted);
  };
  return {
    ...craft,
    hover(on) {
      over = on;
      craft.hover(over || boosted);
    },
  };
}
showroom(
  preview,
  {
    hero: [-0.737, 0.34],
    command: [-0.15, 0.42, 2.6],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.026],
    side: [Math.PI / 2, 0.045],
    aft: [Math.PI, 0.06],
  },
  {
    perspective: true,
    distance: 24,
    framing: 0.974,
    bankAngle: -0.009,
    skyGrade: `
    p.y+=.03-.081*p.x;
    sky=vec3(.005,.005,.017)+max(0.,sky.b-.067)*vec3(.376,.115,.741)+max(0.,sky.g-.05)*vec3(.45,.72,.48);
  `,
  },
);
