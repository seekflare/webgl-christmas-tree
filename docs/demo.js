import {
  DEFAULT_ORNAMENT_LATTICE,
  DEFAULT_SLOT_COUNT,
  ORNAMENT_COLORS,
  TREE_THEMES,
  mountChristmasTree,
  pickOrnamentSlot,
  resolveOrnamentSlots,
} from './lib/index.js';

const NAMES = [
  'Chloe', 'Liam', 'Nora', 'Priya', 'Diego', 'Hana',
  'Marcus', 'Elena', 'Jonah', 'Aisha', 'Theo', 'Maya',
];

const canvas = document.getElementById('tree-canvas');
const readoutDot = document.getElementById('readout-dot');
const readoutText = document.getElementById('readout-text');
const themeGrid = document.getElementById('theme-grid');
const countInput = document.getElementById('ornament-count');
const countReadout = document.getElementById('count-readout');
const snowToggle = document.getElementById('toggle-snow');
const rotateToggle = document.getElementById('toggle-rotate');
const addBtn = document.getElementById('add-ornament');
const collisionBtn = document.getElementById('test-collision');
const resetBtn = document.getElementById('reset-camera');
const jsonDrawer = document.getElementById('json-drawer');
const jsonCaption = document.getElementById('json-caption');
const jsonOutput = document.getElementById('json-output');
const copyJsonBtn = document.getElementById('copy-json');
const copySnippetBtn = document.getElementById('copy-snippet');
const usageSnippet = document.getElementById('usage-snippet');
const outMode = document.getElementById('out-mode');
const outParticles = document.getElementById('out-particles');
const outSpacing = document.getElementById('out-spacing');

function buildOrnaments(count) {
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

function setReadout(text, colorHex = '') {
  readoutText.textContent = text;
  if (colorHex) {
    readoutDot.style.background = colorHex;
    readoutDot.hidden = false;
  } else {
    readoutDot.hidden = true;
  }
}

let ornaments = buildOrnaments(12);
let nextUid = 13;
let lastJson = '';

function renderJson(caption, payload) {
  jsonCaption.textContent = caption;
  lastJson = JSON.stringify(payload, null, 2);
  jsonOutput.textContent = lastJson;
}

const tree = mountChristmasTree(canvas, {
  theme: 'evergreen',
  snow: true,
  autoRotate: true,
  ornaments,
  onOrnamentClick(ornament, slot) {
    tree.burst(slot);
    const pt = DEFAULT_ORNAMENT_LATTICE[slot];
    const x = pt.x.toFixed(2);
    const y = pt.y.toFixed(2);
    const z = pt.z.toFixed(2);
    setReadout(`${ornament.label} · slot #${slot} · (${x}, ${y}, ${z})`, ornament.color);
    renderJson(`Selected: ${ornament.label}`, {
      selected: ornament,
      resolvedSlot: slot,
      coordinates: {
        x: Number(pt.x.toFixed(3)),
        y: Number(pt.y.toFixed(3)),
        z: Number(pt.z.toFixed(3)),
        normalizedHeightT: Number(pt.t.toFixed(3)),
      },
    });
  },
});

function syncSnapshot(caption = 'Current lattice snapshot') {
  const resolved = tree.setOrnaments(ornaments);
  const state = tree.getState();
  const minDist = minPairwiseSpacing(resolved);

  outMode.textContent = state.mode === 'webgl' ? 'WebGL 1.0' : 'Canvas 2D';
  outParticles.textContent = state.renderedParticles.toLocaleString();
  outSpacing.textContent = minDist !== null ? `${minDist.toFixed(2)} units` : '—';
  countInput.value = String(Math.min(DEFAULT_SLOT_COUNT, ornaments.length));
  countReadout.textContent = `${ornaments.length} / ${DEFAULT_SLOT_COUNT}`;

  const previewCount = Math.min(ornaments.length, 6);
  const sampleSlots = ornaments.slice(0, previewCount).map((item, idx) => {
    const slot = resolved[idx];
    const p = DEFAULT_ORNAMENT_LATTICE[slot];
    return {
      id: item.id,
      requestedSlot: item.slot,
      resolvedSlot: slot,
      xyz: [Number(p.x.toFixed(3)), Number(p.y.toFixed(3)), Number(p.z.toFixed(3))],
    };
  });

  renderJson(caption, {
    renderer: state,
    minPairwiseDistance: minDist !== null ? Number(minDist.toFixed(3)) : null,
    totalOrnaments: ornaments.length,
    sampleSlots,
  });
}

themeGrid.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-theme]');
  if (!btn) return;
  const key = btn.dataset.theme;
  tree.setTheme(key);
  for (const el of themeGrid.querySelectorAll('.theme-btn')) {
    const active = el === btn;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  const themeName = TREE_THEMES[key]?.name || key;
  setReadout(`Palette: ${themeName}`);
  syncSnapshot();
});

countInput.addEventListener('input', () => {
  const target = Number(countInput.value);
  ornaments = buildOrnaments(target);
  nextUid = target + 1;
  setReadout(`${target} equal-area lattice ornaments active`);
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
  if (ornaments.length >= DEFAULT_SLOT_COUNT) {
    setReadout(`All ${DEFAULT_SLOT_COUNT} default lattice slots are occupied`);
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
  setReadout(`Added ${item.label} → farthest free slot #${slot}`, item.color);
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
  syncSnapshot('Collision test: 4 items requested slot #5');
  jsonDrawer.open = true;
  tree.burst(resolved[1]);
  setReadout(`4× slot #5 resolved → [${resolved.join(', ')}]`);
});

resetBtn.addEventListener('click', () => {
  tree.resetCamera();
  setReadout('Camera reset · Drag to orbit');
});

async function copyWithFeedback(btn, text) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => {
      btn.textContent = prev;
    }, 1400);
  } catch {
    btn.textContent = 'Failed';
  }
}

copyJsonBtn.addEventListener('click', () => copyWithFeedback(copyJsonBtn, lastJson));
copySnippetBtn.addEventListener('click', () => copyWithFeedback(copySnippetBtn, usageSnippet.textContent));

syncSnapshot();
