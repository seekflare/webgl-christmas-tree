import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  DEFAULT_ORNAMENT_LATTICE,
  DEFAULT_SLOT_COUNT,
  TREE_THEMES,
  createConeLattice,
  createPrng,
  generateTreeParticles,
  hashString32,
  hexToRgb01,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  mat4RotateY,
  pickOrnamentSlot,
  projectPoint,
  resolveOrnamentSlots,
  resolveTheme,
} from '../src/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

test('createConeLattice generates 120 equal-area slots with less apex crowding than naive linear sampling', () => {
  const lattice = createConeLattice();
  assert.equal(lattice.length, DEFAULT_SLOT_COUNT);

  const lowerHalf = lattice.filter((p) => p.t < 0.45).length;
  const upperHalf = lattice.filter((p) => p.t >= 0.45).length;
  // Because lower cone bands have larger surface area, equal-area sampling places more slots lower
  assert.ok(lowerHalf > upperHalf, `Expected lowerHalf (${lowerHalf}) > upperHalf (${upperHalf})`);

  // First 12 slots cover top, middle, and bottom evenly
  const first12 = lattice.slice(0, 12);
  const minT = Math.min(...first12.map((p) => p.t));
  const maxT = Math.max(...first12.map((p) => p.t));
  assert.ok(minT < 0.22, `Expected bottom coverage in first 12 slots, got minT=${minT}`);
  assert.ok(maxT > 0.70, `Expected top coverage in first 12 slots, got maxT=${maxT}`);

  // All 120 coordinates are finite and pairwise distinct
  let minPairDist = Infinity;
  for (let i = 0; i < lattice.length; i += 1) {
    assert.ok(Number.isFinite(lattice[i].x) && Number.isFinite(lattice[i].y) && Number.isFinite(lattice[i].z));
    for (let j = i + 1; j < lattice.length; j += 1) {
      const d = Math.hypot(
        lattice[i].x - lattice[j].x,
        lattice[i].y - lattice[j].y,
        lattice[i].z - lattice[j].z,
      );
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(minPairDist > 0.35, `Expected minimum pairwise spacing > 0.35, got ${minPairDist}`);
});

test('resolveOrnamentSlots eliminates duplicate slot collisions deterministically', () => {
  const items = [
    { id: 'alice', slot: 3 },
    { id: 'bob', slot: 3 },
    { id: 'carol', slot: 3 },
    { id: 'dave', slot: 125 }, // wraps to 5
    { id: 'erin', slot: -1 },  // wraps to 119
  ];

  const runA = resolveOrnamentSlots(items);
  const runB = resolveOrnamentSlots(items);

  assert.deepEqual(runA, runB);
  assert.equal(new Set(runA).size, items.length);
  assert.equal(runA[0], 3);
  assert.equal(runA[3], 5);
  assert.equal(runA[4], 119);
});

test('pickOrnamentSlot avoids occupied slots and preserves existing owner slot via keepId', () => {
  const existing = [
    { id: 'u1', slot: 0 },
    { id: 'u2', slot: 1 },
    { id: 'u3', slot: 2 },
  ];

  // Keeping existing ornament id returns its slot
  assert.equal(pickOrnamentSlot(existing, { keepId: 'u2' }), 1);

  // New ornament picks a free slot well spaced from occupied ones
  const picked = pickOrnamentSlot(existing, { rng: createPrng(42) });
  assert.ok(!new Set([0, 1, 2]).has(picked));
  assert.ok(picked >= 0 && picked < DEFAULT_ORNAMENT_LATTICE.length);

  // First ornament on an empty tree lands inside [minT, maxT]
  const firstSlot = pickOrnamentSlot([], { rng: createPrng(7), minT: 0.2, maxT: 0.7 });
  const pt = DEFAULT_ORNAMENT_LATTICE[firstSlot];
  assert.ok(pt.t >= 0.2 && pt.t <= 0.7);
});

test('generateTreeParticles returns deterministic typed arrays matching counts', () => {
  const cloudA = generateTreeParticles({ foliageCount: 400, garlandCount: 100, ringCount: 50, sparkleCount: 40, seed: 99 });
  const cloudB = generateTreeParticles({ foliageCount: 400, garlandCount: 100, ringCount: 50, sparkleCount: 40, seed: 99 });

  assert.equal(cloudA.counts.total, 550);
  assert.equal(cloudA.positions.length, 550 * 3);
  assert.equal(cloudA.sparkles.positions.length, 40 * 3);
  assert.deepEqual(Array.from(cloudA.positions), Array.from(cloudB.positions));
  assert.deepEqual(Array.from(cloudA.sparkles.positions), Array.from(cloudB.sparkles.positions));
});

test('color, hash, and theme helpers handle valid and fallback inputs', () => {
  assert.deepEqual(hexToRgb01('#ff0080').map((v) => Number(v.toFixed(3))), [1, 0, 0.502]);
  assert.deepEqual(hexToRgb01('#0f8').map((v) => Number(v.toFixed(3))), [0, 1, 0.533]);
  assert.deepEqual(hexToRgb01('invalid'), [1, 1, 1]);

  assert.equal(hashString32('ornament-1'), hashString32('ornament-1'));
  assert.notEqual(hashString32('ornament-1'), hashString32('ornament-2'));

  assert.equal(resolveTheme('snowy-night').id, TREE_THEMES['snowy-night'].id);
  assert.equal(resolveTheme('unknown-key').id, 'evergreen');
  const custom = resolveTheme({ base: 'rose-berry', star: '#ffffff' });
  assert.equal(custom.star, '#ffffff');
  assert.equal(custom.foliageA, TREE_THEMES['rose-berry'].foliageA);
});

test('matrix and projection utilities project tree origin near viewport center', () => {
  const P = mat4Perspective((42 * Math.PI) / 180, 600 / 500, 0.1, 80);
  const V = mat4LookAt(0, 0.62, 9.2, 0, 0.08, 0);
  const M = mat4RotateY(0.5);
  const MV = mat4Multiply(V, M);
  const MVP = mat4Multiply(P, MV);

  const center = projectPoint(MVP, MV, 0, 0.08, 0, 600, 500);
  assert.ok(center);
  assert.ok(Math.abs(center.sx - 300) < 1, `Expected center x near 300, got ${center.sx}`);
  assert.ok(Math.abs(center.sy - 250) < 1, `Expected center y near 250, got ${center.sy}`);
  assert.ok(center.vz < 0, 'Point in front of camera should have negative view-space z');

  // Point behind camera returns null
  assert.equal(projectPoint(MVP, MV, 0, 0, 20, 600, 500), null);
});

test('docs/lib browser copies stay byte-identical to src/', () => {
  for (const name of ['index.js', 'layout.js', 'renderer.js']) {
    const srcText = readFileSync(join(repoRoot, 'src', name), 'utf8');
    const docsText = readFileSync(join(repoRoot, 'docs', 'lib', name), 'utf8');
    assert.equal(docsText, srcText, `docs/lib/${name} must match src/${name}`);
  }
});
