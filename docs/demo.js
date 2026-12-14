import {
  DEFAULT_ORNAMENT_LATTICE,
  ORNAMENT_COLORS,
  mountChristmasTree,
  pickOrnamentSlot,
  resolveOrnamentSlots,
} from './lib/index.js';

const NAMES = [
  'Chloe', 'Liam', 'Nora', 'Priya', 'Diego', 'Hana',
  'Marcus', 'Elena', 'Jonah', 'Aisha', 'Theo', 'Maya',
];

const canvas = document.getElementById('tree-canvas');
const badgeEl = document.getElementById('stage-badge');
const themePills = document.getElementById('theme-pills');
const countInput = document.getElementById('ornament-count');
const countReadout = document.getElementById('count-readout');
const snowToggle = document.getElementById('toggle-snow');
const rotateToggle = document.getElementById('toggle-rotate');
const addBtn = document.getElementById('add-ornament');
const collisionBtn = document.getElementById('test-collision');
const resetBtn = document.getElementById('reset-camera');
const copyBtn = document.getElementById('copy-json');
const statusEl = document.getElementById('status');
const jsonTitleEl = document.getElementById('json-title');
const jsonOutputEl = document.getElementById('json-output');
const outMode = document.getElementById('out-mode');
const outParticles = document.getElementById('out-particles');
const outSpacing = document.getElementById('out-spacing');

function buildInitialOrnaments(count) {
  const list = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      id: `orn-${i + 1}`,
      label: `${NAMES[i % NAMES.length]} #${i + 1}`,
      color: ORNAMENT_COLORS[i % ORNAMENT_COLORS.length],
      slot: i,
    });
  }
  return list;
}

function minPairwiseSpacing(slots) {
  if (slots.length < 2) return null;
  let minD = Infinity;
  for (let i = 0; i < slots.length; i += 1) {
    const a = DEFAULT_ORNAMENT_LATTICE[slots[i]];
    for (let j = i + 1; j < slots.length; j += 1) {
      const b = DEFAULT_ORNAMENT_LATTICE[slots[j]];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < minD) minD = d;
    }
  }
  return Number.isFinite(minD) ? minD : null;
}

let ornaments = buildInitialOrnaments(12);
let nextUid = 13;
let lastJson = '';

const tree = mountChristmasTree(canvas, {
  theme: 'evergreen',
  snow: true,
  autoRotate: true,
  ornaments,
  onOrnamentClick(ornament, slot) {
    tree.burst(slot);
    const point = DEFAULT_ORNAMENT_LATTICE[slot];
    statusEl.textContent = `Selected "${ornament.label}" at resolved lattice slot #${slot} (t=${point.t.toFixed(2)}).`;
    renderJson('Selected Ornament Coordinate (JSON)', {
      selected: ornament,
      resolvedSlot: slot,
      coordinates: {
        x: Number(point.x.toFixed(3)),
        y: Number(point.y.toFixed(3)),
        z: Number(point.z.toFixed(3)),
        normalizedHeightT: Number(point.t.toFixed(3)),
      },
    });
  },
});

function renderJson(title, payload) {
  jsonTitleEl.textContent = title;
  lastJson = JSON.stringify(payload, null, 2);
  jsonOutputEl.textContent = lastJson;
}

function syncSnapshot(title = 'Active Ornament Lattice Snapshot (JSON)') {
  const resolved = tree.setOrnaments(ornaments);
  const state = tree.getState();
  const minDist = minPairwiseSpacing(resolved);

  badgeEl.textContent = state.mode === 'webgl' ? 'Native WebGL' : '2D Canvas Fallback';
  outMode.textContent = state.mode === 'webgl' ? 'WebGL 1.0' : 'Canvas 2D';
  outParticles.textContent = state.particleCount.toLocaleString();
  outSpacing.textContent = minDist !== null ? `${minDist.toFixed(2)} units` : '—';
  countInput.value = String(Math.min(100, ornaments.length));
  countReadout.textContent = String(ornaments.length);

  const sample = ornaments.slice(0, 6).map((item, idx) => {
    const slot = resolved[idx];
    const p = DEFAULT_ORNAMENT_LATTICE[slot];
    return {
      id: item.id,
      requestedSlot: item.slot,
      resolvedSlot: slot,
      xyz: [Number(p.x.toFixed(3)), Number(p.y.toFixed(3)), Number(p.z.toFixed(3))],
    };
  });

  renderJson(title, {
    renderer: state,
    minPairwiseDistance: minDist !== null ? Number(minDist.toFixed(3)) : null,
    showingFirst: sample.length,
    totalOrnaments: ornaments.length,
    sampleSlots: sample,
  });
}

themePills.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-theme]');
  if (!btn) return;
  const key = btn.dataset.theme;
  tree.setTheme(key);
  for (const el of themePills.querySelectorAll('.pill')) {
    el.classList.toggle('is-active', el === btn);
  }
  statusEl.textContent = `Switched theme to "${btn.textContent}".`;
  syncSnapshot();
});

countInput.addEventListener('input', () => {
  const target = Number(countInput.value);
  ornaments = buildInitialOrnaments(target);
  nextUid = target + 1;
  statusEl.textContent = `Updated tree to ${target} equal-area farthest-point ornaments.`;
  syncSnapshot();
});

snowToggle.addEventListener('change', () => {
  tree.setSnow(snowToggle.checked);
  syncSnapshot();
});

rotateToggle.addEventListener('change', () => {
  tree.setAutoRotate(rotateToggle.checked);
  syncSnapshot();
});

addBtn.addEventListener('click', () => {
  if (ornaments.length >= 100) {
    statusEl.textContent = 'Demo capped at 100 ornaments so every bauble stays readable.';
    return;
  }
  const slot = pickOrnamentSlot(ornaments);
  const item = {
    id: `orn-${nextUid}`,
    label: `${NAMES[(nextUid - 1) % NAMES.length]} #${nextUid}`,
    color: ORNAMENT_COLORS[(nextUid - 1) % ORNAMENT_COLORS.length],
    slot,
  };
  nextUid += 1;
  ornaments.push(item);
  syncSnapshot();
  tree.burst(slot);
  statusEl.textContent = `Added "${item.label}" to farthest open slot #${slot}.`;
});

collisionBtn.addEventListener('click', () => {
  const conflicting = [
    { id: 'guest-alpha', label: 'Guest Alpha', color: '#e6495c', slot: 5 },
    { id: 'guest-beta', label: 'Guest Beta', color: '#f5c767', slot: 5 },
    { id: 'guest-gamma', label: 'Guest Gamma', color: '#70ccff', slot: 5 },
    { id: 'guest-delta', label: 'Guest Delta', color: '#49d697', slot: 5 },
  ];
  ornaments = conflicting;
  const resolved = resolveOrnamentSlots(conflicting);
  syncSnapshot('Collision Resolution Test (4 items all requested slot: 5)');
  tree.burst(resolved[1]);
  statusEl.textContent = `All 4 ornaments requested slot #5 → deterministically resolved to slots [${resolved.join(', ')}].`;
});

resetBtn.addEventListener('click', () => {
  tree.resetCamera();
  statusEl.textContent = 'Camera view reset.';
});

copyBtn.addEventListener('click', async () => {
  if (!lastJson) return;
  try {
    await navigator.clipboard.writeText(lastJson);
    copyBtn.textContent = 'Copied';
    setTimeout(() => {
      copyBtn.textContent = 'Copy JSON';
    }, 1500);
  } catch {
    copyBtn.textContent = 'Copy failed';
  }
});

syncSnapshot();
