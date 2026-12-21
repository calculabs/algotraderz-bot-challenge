import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { designOf, horizonFinish, zandoHull } from '../../src/fleet.mjs';

// Only the immutable model is shared. Babylon meshes, effects and animation
// state still belong to the scene that requested them.
const builders = new Map();
const models = new Map();

export function cachedHull(key, build) {
  builders.set(key, build);
  return () => {
    if (!models.has(key)) models.set(key, build());
    return models.get(key);
  };
}

function keyFor(row) {
  const { hull, finish } = designOf(row);
  return hull === zandoHull && finish === horizonFinish ? finish : hull;
}

// Send only mesh buffers, never Babylon's bound methods or object IDs.
// The receiving scene needs real VertexData and Vector3 instances.
export function packHull(model) {
  const buffers = new Set();
  function pack(value) {
    if (!value || typeof value !== 'object') return value;
    if (ArrayBuffer.isView(value)) {
      buffers.add(value.buffer);
      return value;
    }
    if (value instanceof Vector3) return { vector3: value.asArray() };
    if (value instanceof VertexData) {
      const vertexData = {};
      for (const [key, data] of Object.entries(value)) {
        if (ArrayBuffer.isView(data)) vertexData[key] = pack(data);
        else if (Array.isArray(data)) {
          const Index = value.positions.length / 3 <= 65535 ? Uint16Array : Uint32Array;
          vertexData[key] = pack(key === 'indices' ? new Index(data) : new Float32Array(data));
        }
      }
      return { vertexData };
    }
    if (Array.isArray(value)) return value.map(pack);
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, pack(child)]));
  }
  return { payload: pack(model), transfer: [...buffers] };
}

export function unpackHull(value) {
  if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) return value;
  if (value.vertexData) return Object.assign(new VertexData(), value.vertexData);
  if (value.vector3) return Vector3.FromArray(value.vector3);
  for (const key of Object.keys(value)) value[key] = unpackHull(value[key]);
  return value;
}

export function serveHulls() {
  self.onmessage = ({ data: keys }) => {
    for (const key of keys) {
      const { payload, transfer } = packHull(builders.get(key)());
      self.postMessage({ key, payload }, transfer);
    }
  };
}

// Reuse the inline bundle, including when the standalone page is opened
// from disk. The worker entry loads the builders without starting the UI.
const script = typeof document !== 'undefined' && document.currentScript;
export function prepareHulls(rows) {
  const keys = new Map(rows.map(row => [row, keyFor(row)]));
  const pending = new Set([...keys.values()].filter(key => builders.has(key) && !models.has(key)));
  let worker, url, timer, finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  function stop() {
    if (!finish) return;
    clearTimeout(timer);
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    pending.clear();
    finish();
    finish = null;
    worker = null;
  }
  if (pending.size && script && typeof Worker !== 'undefined') {
    try {
      url = URL.createObjectURL(new Blob([script.textContent], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = ({ data: { key, payload } }) => {
        if (!models.has(key)) models.set(key, unpackHull(payload));
        pending.delete(key);
        if (!pending.size) stop();
      };
      worker.onerror = worker.onmessageerror = stop;
      timer = setTimeout(stop, 5000);
      worker.postMessage([...pending]);
    } catch {
      stop();
    }
  } else stop();
  // If workers are unavailable, defer synchronous construction until the
  // clouds completely cover the scene. Standard ships are already unpacked.
  function ready(row, covered) {
    const key = keys.get(row) ?? keyFor(row);
    return !builders.has(key) || models.has(key) || (covered && !pending.has(key));
  }
  return { done, ready, stop };
}
