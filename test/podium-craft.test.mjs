import assert from 'node:assert/strict';
import test from 'node:test';
import { hulls, jets, lights } from '../src/fleet.mjs';
import { createCraft } from '../src/podium-craft.mjs';
import { Box3 } from '../src/vendor/three/three.module.min.js';

for (const hull of Object.keys(hulls)) {
  test(`${hull} clears the side podium and powers down every engine on breach`, () => {
    const craft = createCraft({ ship: { hull } });
    const { ship, fit } = craft;
    craft.updateEngines(0.5, 1, 0);
    // The second-place resting pose has a lower hover and more bank than the leader.
    ship.rotation.set(-0.23, (174 * Math.PI) / 180, -0.13, 'YXZ');
    ship.scale.setScalar(1.01 * fit.scale);
    ship.position.y = 0.5 * 0.66 + 0.99 + fit.clearance;
    ship.updateMatrixWorld();
    const body = new Box3();
    const engines = new Set();
    ship.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      if (!mesh.material.transparent) body.expandByObject(mesh, true);
      // Each nozzle shares power between its plume and halo.
      const u = mesh.material.uniforms;
      if (u?.power && u?.phase) engines.add(u.power);
    });
    assert.ok(body.min.y > 0.28 + 0.64 * 0.5, 'ship intersects the deck');
    assert.ok(body.min.x > -2.1 && body.max.x < 2.1, 'wing extends past its podium lane');
    assert.equal(engines.size, hull === 'titan' ? 4 : 2);
    for (const power of engines) assert.ok(power.value > 0);
    craft.setTelemetry({ drawdown: { breached: true } });
    craft.updateEngines(1, 2, 0);
    for (const power of engines) assert.equal(power.value, 0);
  });
}

test('Oracle hull lines and halo stay independent of the nozzle rings and exhaust', () => {
  const craft = createCraft({ ship: { hull: 'oracle', lights: 'graphite', engine: 'rose' } });
  const lamps = new Set();
  const nozzles = new Set();
  craft.ship.traverse((mesh) => {
    if (!mesh.material?.isMeshBasicMaterial) return;
    const ring = mesh.geometry.type === 'TorusGeometry' && mesh.geometry.parameters.arc === 2 * Math.PI;
    (ring ? nozzles : lamps).add(mesh.material);
  });
  const checkColors = () => {
    assert.deepEqual([...lamps].map((m) => m.color.getHexString()), [lights.graphite.slice(1)]);
    assert.deepEqual([...nozzles].map((m) => m.color.getHexString()), [jets.rose.slice(1)]);
    assert.equal(craft.spill.material.uniforms.tint.value.getHexString(), jets.rose.slice(1));
  };
  checkColors();
  craft.setTelemetry({ drawdown: { breached: true } });
  for (const m of [...lamps, ...nozzles]) assert.equal(m.color.getHexString(), '28313b');
  craft.setTelemetry({});
  checkColors();
});
