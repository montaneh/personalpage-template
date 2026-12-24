import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group } from '../site/vendor/three.module.js';
import { makeKit, batch } from '../site/cabin-kit.js';
import { lifeData } from '../site/life-data.js';
import { buildLife } from '../site/life-models.js';
import { lifePose } from '../site/life.js';

test('Life topics have mobile and desktop camera shots', () => {
  assert.equal(Object.keys(lifeData).length, 8);
  for (const key of Object.keys(lifeData)) {
    for (const aspect of [.46, 1, 1.6]) {
      const pose = lifePose(key, aspect);
      assert.equal(pose.length, 7);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(pose[6] < 120 && pose[6] > 20);
    }
  }
});

test('Life meshes clear both cabinets, the hearth and one another, and rest on their supports', () => {
  // The kit only needs these canvas methods to create the contact shadow map.
  globalThis.Image = class extends EventTarget {};
  globalThis.document = {createElement: () => ({getContext: () => ({
    fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }),
  })})};
  const room = new Group();
  const play = buildLife(room, makeKit());
  room.updateMatrixWorld();
  const bounds = new Map();
  for (const root of room.children) {
    const key = root.userData.action;
    const box = new Box3();
    root.traverse(mesh => {
      if (mesh.isMesh && !mesh.material.transparent) box.expandByObject(mesh, true);
    });
    const {min, max} = box;
    for (const [other, b] of bounds) assert.ok(!box.intersectsBox(b), key+' / '+other);
    bounds.set(key, box);
    const support = key === 'vinyl' ? 1.97 : key === 'yoga' ? .018 : 0;
    assert.ok(Math.abs(min.y - support) < .001, key);
    if (key === 'vinyl') {
      assert.ok(min.x > -2.17 && max.x < -.96 && min.z > .16 && max.z < .75 && max.y < 2.11);
    } else if (key === 'yoga') {
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
        assert.ok(Math.hypot(x, z-3.4) < 1.62);
      }
      assert.ok(min.z > 1.48 && max.z < 3.1 && max.y < .035);
    } else {
      assert.ok(min.x > -2.28 && max.x < 1.9 && min.z > 1.082, key);
      assert.ok(max.x < -.8 || min.x > .8, key);
      assert.ok(max.z < 2.2 && max.y < 1.72, key);
    }
  }
  // Reading and Travel have no duplicate geometry in the new models.
  assert.deepEqual([...bounds.keys()].sort(), Object.keys(lifeData).filter(k=>!['bookshelf','travel'].includes(k)).sort());
  batch(room);
  const dynamic = room.children[0].children.filter(c=>c.userData.dynamic);
  const disc = dynamic.find(c=>c.isGroup), lamp = dynamic.find(c=>c.isMesh);
  const off = lamp.material;
  play(1.2, true);
  assert.equal(disc.rotation.y, -1.2);
  assert.notEqual(lamp.material, off);
  play(1.2, false);
  assert.equal(lamp.material, off);
});
