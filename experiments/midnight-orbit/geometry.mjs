import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';

const fleetScenes = new WeakSet();
export function useFlightGeometry(scene) {
  fleetScenes.add(scene);
}

// Immutable vertex buffers can be shared by any number of independently
// painted meshes, but never across the flight and preview WebGL contexts.
const scenes = new WeakMap();
export function applyGeometry(mesh, data) {
  const scene = mesh.getScene();
  let buffers = scenes.get(scene);
  if (!buffers) scenes.set(scene, (buffers = new WeakMap()));
  const existing = buffers.get(data);
  // Babylon releases the geometry when its last mesh is disposed.
  if (existing && !existing.isDisposed()) existing.applyToMesh(mesh);
  else {
    if (data.flightIndices && fleetScenes.has(scene)) {
      const { positions, normals, uvs } = data;
      Object.assign(new VertexData(), {
        positions, normals, uvs, indices: data.flightIndices,
      }).applyToMesh(mesh);
    } else data.applyToMesh(mesh);
    buffers.set(data, mesh.geometry);
  }
}
