import * as T from './vendor/three/three.module.min.js';

// A shared, baked backdrop keeps the 3D render loop focused on the ships.
export function horizon(sky, rand, showcase = false) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  g.drawImage(sky.image, 0, 0, c.width, c.height);
  function glow(x, y, r, rgb, v, sy = 1) {
    g.save();
    g.translate(x, y);
    g.scale(1, sy);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [k, a] of [
      [0, 1],
      [0.1, 0.85],
      [0.42, 0.29],
      [1, 0],
    ])
      grad.addColorStop(k, `rgba(${rgb},${v * a})`);
    g.fillStyle = grad;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  if (showcase) {
    glow(1210, 530, 1130, '35,91,151', 0.57, 0.5);
    glow(660, 470, 640, '67,122,169', 0.3, 0.64);
  }
  for (let i = 0; i < 2450; i++) {
    const x = rand() * 2048,
      y = rand() * (showcase ? 900 : 430);
    g.fillStyle = 'rgba(216,235,255,' + (0.2 + rand() * 0.75) + ')';
    const w = rand() * 2.4, h = rand() * 2.4;
    g.fillRect(x, y, w, showcase ? w * 0.62 : h);
    if (i % 67 === 0) glow(x, y, 10, '118,169,255', 0.65);
  }
  // A huge blue limb, lit along one edge by the rising sun.
  const radius = 5180,
    center = showcase ? 1660 : 1120,
    elevation = showcase ? 751 : 191;
  const rim = (x) => radius + elevation - Math.sqrt(radius ** 2 - (x - center) ** 2);
  const grad = g.createRadialGradient(center, radius + elevation, 0, center, radius + elevation, 5480);
  for (const [h, clr] of [
    [-600, '#01030a'],
    [-140, '#051023'],
    [-68, '#102348'],
    [-18, '#245483'],
    [-5, '#498ecf'],
    [0, '#bef6ff'],
    [3, '#64c9ff'],
    [9, '#3d97fcbd'],
    [34, '#1c6ecb6e'],
    [123, '#1555cf16'],
    [300, '#03071500'],
  ])
    grad.addColorStop((radius + h) / 5480, clr);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2048, 1024);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4900; i++) {
    const x = rand() * 2048,
      y = rim(x) + 6 + rand() ** 1.3 * 170;
    if (Math.cos(x * 0.027 + Math.sin(y * 0.13) * 2) + Math.sin(y * 0.09 + x * 0.02) > 0.05)
      glow(x, y, 6 + rand() * 37, '100,175,249', rand() * 0.1, 0.04 + rand() * 0.15);
  }
  const sun = showcase ? 1580 : 550,
    y = rim(sun);
  glow(sun, y, 330, '255,125,39', 0.44, 0.55);
  glow(sun, y, 100, '255,155,73', 0.93, 0.77);
  glow(sun, y, 540, '254,199,130', 0.75, 0.015);
  glow(sun, y, 44, '255,252,203', 1, 0.48);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
