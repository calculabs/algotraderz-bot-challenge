import assert from 'node:assert/strict';
import test from 'node:test';
import { linkedShip, shipHash } from './ship-link.mjs';

const pilot = (hull, slot) => ({
  owner: '123456789012345678',
  slot,
  url: 'https://example.org/stats/' + slot,
  ship: { hull },
});

test('ship links survive changes in rank and use the public ship name', () => {
  const rows = [pilot('snailboat', 1), pilot('afterglow', 2)];
  assert.equal(shipHash(rows[0], rows), '#ship/snailboat');
  assert.equal(shipHash(rows[1], rows), '#ship/stealthscape');
  assert.equal(linkedShip('#ship/snailboat', [...rows].reverse()), rows[0]);
});

test('Foldwalker uses its new name and still opens from the original link', () => {
  const rows = [pilot('mobius', 1)];
  assert.equal(shipHash(rows[0], rows), '#ship/foldwalker');
  for (const hash of ['#ship/foldwalker', '#ship/mobius'])
    assert.equal(linkedShip(hash, rows), rows[0]);
});

test('duplicate ships have distinct links without exposing account identifiers', () => {
  for (const hull of ['snailboat', 'interceptor']) {
    const rows = [pilot(hull, 1), pilot(hull, 2)];
    const [first, second] = rows.map(r => shipHash(r, rows));
    assert.notEqual(first, second);
    assert.ok(!first.includes(rows[0].owner) && !first.includes('example.org'));
    assert.equal(linkedShip(second, rows), rows[1]);
    assert.equal(linkedShip(first, [rows[1]]), undefined);
    assert.equal(linkedShip('#ship/' + hull, rows), undefined);
    rows[0].url = 'https://example.org/new';
    assert.equal(linkedShip(first, rows), rows[0]);
  }
});

test('unknown and malformed links do not open a different ship', () => {
  const rows = [pilot('snailboat', 1)];
  for (const hash of ['#ship/patch', '#ship/%', '#ship/snailboat/extra/path', '#hangar'])
    assert.equal(linkedShip(hash, rows), undefined);
});
