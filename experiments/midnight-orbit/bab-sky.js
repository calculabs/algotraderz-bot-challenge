import src from './earth.jpg';
import victoryShader from './victory.glsl';
import space from './bab-space.glsl';
import cosmosShader from './cosmos.glsl';
import landing from './landing.glsl';
import windows from './windows.glsl';
const frag = space
  .replace('// VICTORY', victoryShader)
  .replace('// COSMOS', cosmosShader)
  .replace('// LANDING', landing.replace('// WINDOWS', windows));
let seed = 439;
export const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const bytes = new Uint8Array(512 * 512);
for (let i = 0; i < bytes.length; i++) bytes[i] = rnd() * 255;

const width = 3072,
  height = 1280,
  rows = Math.ceil(height * 0.61);
// Self-contained so the inline worker and the no-Worker fallback use the
// exact same arithmetic. Keep the seeded stars and JPEG encoder on canvas.
function nebula(W, rows, H, bytes) {
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      l = x - i,
      t = y - j,
      u = l * l * (3 - 2 * l),
      v = t * t * (3 - 2 * t);
    const at = (x, y) => bytes[(x & 511) + ((y & 511) << 9)] / 255;
    return (
      (1 - v) * (at(i, j) * (1 - u) + at(i + 1, j) * u) +
      v * (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u)
    );
  }
  function fract(x, y) {
    let f = 0,
      a = 0.53;
    for (let i = 0; i < 7; i++) {
      f += a * noise(x, y);
      let b = 1.64 * x - 1.27 * y;
      y = 1.64 * y + 1.27 * x;
      x = b + 11;
      a *= 0.51;
    }
    return f;
  }
  const d = new Uint8ClampedArray(W * rows * 4);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < W; i++) {
      const x = (i - W * 0.5) / H,
        y = (j - H * 0.5) / H,
        k = (i + W * j) * 4;
      const p = y - 0.43 * x + 0.113,
        f = fract(x * 5 + 4, p * 10 + 21);
      let h = fract(x * 7 + f * 3, p * 17 + f * 5),
        b = Math.max(0, 1 - Math.abs(p + 0.154 * (f - 0.48)) * 3.9);
      let light = b * b * (0.34 * f + h * h * h) * (0.39 + 0.91 * f),
        mist = 0.36 * f * 0.65 + h * h * 0.35;
      let warm = 0.51 + 0.49 * Math.sin(x * 6 + f * 4);
      d[k] = 3 + light * (58 + 111 * warm) + mist * 14;
      d[k + 1] = 5 + light * (41 + 34 * (1 - warm)) + mist * 22;
      d[k + 2] = 18 + light * 151 + mist * 57;
      d[k + 3] = 255;
    }
  return d;
}

async function background() {
  let url, worker;
  try {
    // Both distributions are standalone HTML, including when opened on disk.
    const source = `onmessage = e => {
      const pixels = (${nebula})(...e.data);
      postMessage(pixels, [pixels.buffer]);
    }`;
    url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    worker = new Worker(url);
    return await new Promise((resolve, reject) => {
      worker.onmessage = (e) => resolve(e.data);
      worker.onerror = worker.onmessageerror = reject;
      worker.postMessage([width, rows, height, bytes]);
    });
  } catch {
    return nebula(width, rows, height, bytes);
  } finally {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}

function stars(pixels = nebula(width, rows, height, bytes)) {
  const canvas = document.createElement('canvas'),
    W = (canvas.width = width),
    H = (canvas.height = height),
    c = canvas.getContext('2d');
  c.putImageData(new ImageData(pixels, W), 0, 0);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * W,
      y = rnd() * H * 0.575,
      a = rnd() ** 14,
      sz = 0.33 + 1.31 * a;
    c.globalAlpha = 0.23 + rnd() * 0.69;
    if (a > 0.74) {
      const rad = sz * (a > 0.971 ? 9 : 4),
        g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, '#a8deff');
      g.addColorStop(0.18, '#6f96f959');
      g.addColorStop(1, 'transparent');
      c.fillStyle = g;
      c.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
      if (a > 0.989) {
        c.fillStyle = '#bfdfff8a';
        c.fillRect(x - 6, y, 12, 0.72);
        c.fillRect(x, y - 5, 0.7, 10);
      }
    }
    c.fillStyle = i % 4 ? '#c7dcff' : '#ffdbec';
    c.fillRect(x, y, sz, sz);
  }
  return canvas;
}
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
let cosmos, preparing;
// The seeded star field is identical on every visit. Cache just the encoded
// image, never roster or leaderboard data. File previews and private windows
// can still generate it without persistent storage.
async function loadSky() {
  const key = './midnight-orbit-stars-v1.jpg';
  let cache;
  if (location.protocol.startsWith('http') && globalThis.caches) {
    try {
      cache = await caches.open('midnight-orbit-sky');
      const hit = await cache.match(key);
      if (hit) return URL.createObjectURL(await hit.blob());
    } catch { /* Storage may be disabled. */ }
  }
  const canvas = stars(await background());
  const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.97));
  if (!image) return canvas.toDataURL('image/jpeg', 0.97);
  cache?.put(key, new Response(image)).catch(() => {});
  return URL.createObjectURL(image);
}

export function prepareSky() {
  return (preparing ??= loadSky().then(url => {
    cosmos = url;
  }));
}
export function skybox(scene, exhibit, lensShader, skyGrade) {
  const skyFragment = skyGrade ? frag.replace('// SHOWROOM_SKY', skyGrade) : frag;
  const n = RawTexture.CreateRTexture(
    bytes,
    512,
    512,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    0,
  );
  n.wrapU = n.wrapV = Texture.WRAP_ADDRESSMODE;
  const earth = new Texture(src, scene, false, true),
    galaxy = new Texture((cosmos ??= stars().toDataURL('image/jpeg', 0.97)), scene, false, true);
  galaxy.wrapU = galaxy.wrapV = Texture.CLAMP_ADDRESSMODE;
  const data = new VertexData(),
    m = new Mesh('orbit', scene);
  data.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
  data.indices = [0, 1, 2, 0, 2, 3];
  data.applyToMesh(m);
  m.alwaysSelectAsActiveMesh = true;
  m.isPickable = false;
  const vertexSource =
    'precision highp float; attribute vec3 position; varying vec2 coords;void main(){coords=position.xy*.5+.5;gl_Position=vec4(position.xy,.99999,1.);}';
  const mat = (m.material = new ShaderMaterial(
    'orbit',
    scene,
    {
      vertexSource,
      fragmentSource: lensShader ? skyFragment.replace('// LENS', lensShader) : skyFragment,
    },
    {
      attributes: ['position'],
      uniforms: [
        ...(lensShader ? ['lensTransform'] : []),
        'victory',
        'showcase',
        'reveal',
        'clock',
        'aspect',
        'thrust',
        'orbit',
        'zoomOut',
        'drift',
        'descent',
        'bays',
        'padSize',
        'outlook',
        'viewTurn',
        'viewLens',
        'walkEye',
        'walkBasis',
        'walkDeck',
      ],
      samplers: ['galaxy', 'earth', 'noiseTex', 'padsMap'],
    },
  ));
  // Clear the last lens before visible craft submit their projection. Cached
  // and departing models can stay in the scene after a viewer switch.
  if (lensShader) {
    const off = Matrix.Zero();
    scene.onBeforeCameraRenderObservable.add(() => mat.setMatrix('lensTransform', off));
  }
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat
    .setFloat('showcase', +exhibit)
    .setTexture('noiseTex', n)
    .setTexture('earth', earth)
    .setTexture('galaxy', galaxy);
  const drift = new Vector2(),
    turn = new Vector4(),
    lens = new Vector3(),
    outlook = new Vector3(),
    bays = new Vector4(),
    origin = new Vector4(),
    basis = new Vector4(),
    floor = new Vector4(),
    padSize = new Vector2();
  // One texel of camera data per row, then one per berth. Both the staged
  // and free camera read the same pad positions, slot IDs and hover values.
  let pads, pixels, previousLines;
  function updatePads(deck) {
    if (deck?.lines && deck.lines === previousLines && !deck.padsDirty) return;
    const width = 1 + (deck?.cols ?? 0),
      height = deck?.rows ?? 1;
    if (padSize.x !== width || padSize.y !== height) {
      pads?.dispose();
      pixels = new Float32Array(width * height * 4);
      pads = RawTexture.CreateRGBATexture(
        pixels,
        width,
        height,
        scene,
        false,
        false,
        Texture.NEAREST_SAMPLINGMODE,
        Constants.TEXTURETYPE_FLOAT,
      );
      mat.setTexture('padsMap', pads).setVector2('padSize', padSize.set(width, height));
    }
    if (!deck) return;
    let slot = 0;
    for (const [row, line] of deck.lines.entries()) {
      const base = row * width * 4;
      pixels.set([line.pad, line.spacing, line.radius, line.count], base);
      for (let i = 0; i < line.count; i++, slot++) {
        const offset = base + 4 * (i + 1);
        pixels[offset] = slot;
        pixels[offset + 1] = deck.heat[slot];
      }
    }
    pads.update(pixels);
    previousLines = deck.lines;
    deck.padsDirty = false;
  }
  updatePads();
  return (ar, t, sp, o, x, y, z, descent = 0, deck = null, reveal = 1, camera = null, victory = -1) => {
    if (camera) {
      mat
        .setVector4('viewTurn', turn.set(camera.cy, camera.sy, camera.cp, camera.sp))
        .setVector3('viewLens', lens.set(camera.focal, camera.pivot, camera.radius));
    }
    mat
      .setFloat('victory', victory)
      .setFloat('reveal', reveal)
      .setFloat('aspect', ar)
      .setFloat('clock', t)
      .setFloat('thrust', sp)
      .setFloat('orbit', o * 0.0024)
      .setFloat('zoomOut', z)
      .setFloat('descent', descent);
    if (deck?.lines) {
      const { from, to, mix } = deck.outlook;
      mat.setVector3('outlook', outlook.set(from, to, mix));
      const eye = deck.eye;
      mat.setVector4(
        'walkEye',
        eye ? origin.set(eye.x, eye.y, eye.z, eye.blend) : origin.set(0, 0, 0, 0),
      );
      if (eye) {
        mat.setVector4('walkBasis', basis.set(eye.cos, eye.sin, eye.level, eye.down));
        mat.setVector4('walkDeck', floor.set(eye.focal, eye.stride, deck.rows, deck.cols));
      }
      const { top, rowHeight, tilt } = deck.camera;
      mat.setVector4('bays', bays.set(top, rowHeight, tilt, deck.selected));
      updatePads(deck);
    }
    mat.setVector2(
      'drift',
      drift.set(x * 0.046 * Math.min(1, ar), exhibit ? 0.295 + 0.036 * y : y * 0.027),
    );
  };
}
