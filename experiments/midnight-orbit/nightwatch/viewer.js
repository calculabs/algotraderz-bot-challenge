import { showroom } from '../showroom/viewer.js';
import { createNightwatch } from './render.js';
showroom(
  createNightwatch,
  {
    hero: [-0.47, 0.352],
    top: [0, Math.PI / 2],
    front: [0, 0.05],
    side: [Math.PI / 2, 0.04],
    aft: [Math.PI + 0.47, 0.28],
  },
  {
    perspective: true,
    distance: 22,
    framing: 0.973,
    bankAngle: -0.013,
    skyGrade: `
    float dustRed=max(0.,sky.r-.032);
    float starWhite=max(0.,sky.g-.054);
    sky=vec3(.005,.007,.018)+dustRed*vec3(1.57,.181,.298)+starWhite*vec3(.22,.61,.79);
    `,
  },
);
