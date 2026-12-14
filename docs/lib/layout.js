export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
export const DEFAULT_SLOT_COUNT = 120;

export const DEFAULT_BALANCED_TARGETS = Object.freeze([
  0.38, 0.14, 0.64, 0.24, 0.50, 0.74,
  0.18, 0.44, 0.68, 0.29, 0.56, 0.77,
]);

export const TREE_THEMES = Object.freeze({
  evergreen: Object.freeze({
    id: 'evergreen',
    name: 'Evergreen Pine',
    skyTop: '#081f18',
    skyBottom: '#113a2d',
    glow: '#1a5c42',
    foliageA: '#1fa85b',
    foliageB: '#52da8b',
    foliageC: '#0d6134',
    accentA: '#ff5563',
    accentB: '#ffd978',
    accentRatio: 0.20,
    sparkles: Object.freeze(['#ffe48f', '#ff5c69', '#fff7e6', '#6ee8a8']),
    garland: '#ffe8aa',
    star: '#fff0b8',
    ring: '#4ec487',
  }),
  'snowy-night': Object.freeze({
    id: 'snowy-night',
    name: 'Snowy Night',
    skyTop: '#091533',
    skyBottom: '#142d5e',
    glow: '#204e96',
    foliageA: '#48a6f2',
    foliageB: '#eef8ff',
    foliageC: '#1f5bb5',
    accentA: '#ffffff',
    accentB: '#92ddff',
    accentRatio: 0.18,
    sparkles: Object.freeze(['#ffffff', '#86d8ff', '#d6eeff', '#ffe9b3']),
    garland: '#e4f5ff',
    star: '#f2faff',
    ring: '#70beff',
  }),
  'rose-berry': Object.freeze({
    id: 'rose-berry',
    name: 'Rose Berry',
    skyTop: '#220c27',
    skyBottom: '#3a1544',
    glow: '#72245e',
    foliageA: '#f26ba9',
    foliageB: '#ffe0ef',
    foliageC: '#b82f74',
    accentA: '#ffdec0',
    accentB: '#ff96cf',
    accentRatio: 0.19,
    sparkles: Object.freeze(['#fff2f7', '#ff88c5', '#ffdeb0', '#ff5c9b']),
    garland: '#ffdecc',
    star: '#ffeff6',
    ring: '#eb94c2',
  }),
  'warm-crimson': Object.freeze({
    id: 'warm-crimson',
    name: 'Warm Crimson',
    skyTop: '#1f080d',
    skyBottom: '#3c1119',
    glow: '#871e2d',
    foliageA: '#dc3c4c',
    foliageB: '#ffe6d4',
    foliageC: '#8c1624',
    accentA: '#fff2d4',
    accentB: '#ff9675',
    accentRatio: 0.20,
    sparkles: Object.freeze(['#fff2d6', '#ff7a70', '#ffd5b0', '#ffffff']),
    garland: '#ffebc2',
    star: '#fff0cc',
    ring: '#e05c6a',
  }),
});

export const ORNAMENT_COLORS = Object.freeze([
  '#e6495c',
  '#f5c767',
  '#70ccff',
  '#ff96c5',
  '#49d697',
  '#f2f7ff',
]);

/**
 * Deterministic 32-bit PRNG (Mulberry32) for reproducible particle clouds and tests.
 */
export function createPrng(seed = 20261225) {
  let state = (Number(seed) >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 32-bit FNV-1a hash used for deterministic collision tie-breaking.
 */
export function hashString32(input) {
  let hash = 2166136261;
  const text = String(input ?? '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Converts a CSS hex color (#RGB or #RRGGBB) to normalized [r, g, b] in [0, 1].
 */
export function hexToRgb01(hex) {
  let clean = String(hex || '#ffffff').trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-f]{6}$/i.test(clean)) {
    return [1, 1, 1];
  }
  const value = parseInt(clean, 16);
  return [
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ];
}

/**
 * Resolves a theme key or partial theme override against built-in themes.
 */
export function resolveTheme(themeOrKey = 'evergreen') {
  if (typeof themeOrKey === 'string') {
    return TREE_THEMES[themeOrKey] || TREE_THEMES.evergreen;
  }
  if (themeOrKey && typeof themeOrKey === 'object') {
    const base = TREE_THEMES[themeOrKey.base || themeOrKey.id] || TREE_THEMES.evergreen;
    return {
      ...base,
      ...themeOrKey,
      sparkles: Array.isArray(themeOrKey.sparkles) && themeOrKey.sparkles.length
        ? themeOrKey.sparkles
        : base.sparkles,
    };
  }
  return TREE_THEMES.evergreen;
}

/**
 * Builds an equal-area truncated-cone Fibonacci lattice and reorders slots with
 * greedy farthest-point sampling so ornaments remain evenly distributed whether
 * a tree holds 3, 12, or 120 items (avoiding apex crowding).
 */
export function createConeLattice(options = {}) {
  const count = Math.max(1, Math.floor(Number(options.count ?? DEFAULT_SLOT_COUNT)));
  const tMin = Number(options.tMin ?? 0.10);
  const tMax = Number(options.tMax ?? 0.80);
  const yBottom = Number(options.yBottom ?? -1.78);
  const height = Number(options.height ?? 4.05);
  const baseRadius = Number(options.baseRadius ?? 1.96);
  const radiusOffset = Number(options.radiusOffset ?? 0.28);
  const rippleAmplitude = Number(options.rippleAmplitude ?? 0.12);
  const rippleCycles = Number(options.rippleCycles ?? 5);
  const phaseOffset = Number(options.phaseOffset ?? 0.38);
  const balancedTargets = options.balancedTargets === null
    ? []
    : (Array.isArray(options.balancedTargets) ? options.balancedTargets : DEFAULT_BALANCED_TARGETS);

  const rBot = (1 - tMin) * baseRadius * (1 - rippleAmplitude) + radiusOffset;
  const rTop = (1 - tMax) * baseRadius * (1 - rippleAmplitude) + radiusOffset;
  const ratio = rTop / Math.max(1e-6, rBot);
  const raw = [];

  for (let i = 0; i < count; i += 1) {
    const p = (i + 0.5) / count;
    // Equal-area inverse CDF along a truncated cone frustum
    const s = Math.abs(1 - ratio) < 1e-6
      ? p
      : (1 - Math.sqrt(Math.max(0, 1 - p * (1 - ratio * ratio)))) / (1 - ratio);
    const t = tMin + s * (tMax - tMin);
    const y = yBottom + t * height;
    const ripple = (1 - rippleAmplitude) + rippleAmplitude * Math.sin(t * Math.PI * 2 * rippleCycles);
    const radius = (1 - t) * baseRadius * ripple + radiusOffset;
    const angle = i * GOLDEN_ANGLE + phaseOffset;
    raw.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      t,
      angle,
      radius,
    });
  }

  const used = new Uint8Array(count);
  const minDist = new Float64Array(count).fill(1e9);
  const order = [];

  function selectSlot(idx) {
    order.push(idx);
    used[idx] = 1;
    const picked = raw[idx];
    for (let j = 0; j < count; j += 1) {
      if (used[j]) continue;
      const dist = Math.hypot(
        raw[j].x - picked.x,
        raw[j].y - picked.y,
        raw[j].z - picked.z,
      );
      if (dist < minDist[j]) minDist[j] = dist;
    }
  }

  const targetCount = Math.min(balancedTargets.length, count);
  for (let k = 0; k < targetCount; k += 1) {
    const targetT = balancedTargets[k];
    let bestIdx = -1;
    let bestScore = -1e9;
    for (let j = 0; j < count; j += 1) {
      if (used[j]) continue;
      const dt = Math.abs(raw[j].t - targetT);
      if (dt > 0.06) continue;
      const score = k === 0 ? (raw[j].z - dt * 10) : (minDist[j] - dt * 6);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }
    if (bestIdx < 0) {
      for (let j = 0; j < count; j += 1) {
        if (!used[j] && minDist[j] > bestScore) {
          bestScore = minDist[j];
          bestIdx = j;
        }
      }
    }
    if (bestIdx >= 0) selectSlot(bestIdx);
  }

  while (order.length < count) {
    let bestIdx = -1;
    let bestDist = -1;
    for (let j = 0; j < count; j += 1) {
      if (!used[j] && minDist[j] > bestDist) {
        bestDist = minDist[j];
        bestIdx = j;
      }
    }
    if (bestIdx < 0) break;
    selectSlot(bestIdx);
  }

  return order.map((rawIdx, slotIndex) => ({
    index: slotIndex,
    ...raw[rawIdx],
  }));
}

export const DEFAULT_ORNAMENT_LATTICE = Object.freeze(createConeLattice());

/**
 * Resolves explicit or missing ornament slot indices onto collision-free lattice
 * slots. Duplicate slots are deterministically relocated to the farthest free
 * position using FNV-1a seeded search.
 */
export function resolveOrnamentSlots(items, lattice = DEFAULT_ORNAMENT_LATTICE) {
  const list = Array.isArray(items) ? items : [];
  const total = lattice.length;
  if (total === 0) return [];

  const result = new Array(list.length);
  const used = new Uint8Array(total);
  const occupied = [];
  const duplicates = [];

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const hasSlot = item && item.slot != null && Number.isFinite(Number(item.slot));
    const raw = hasSlot ? Math.floor(Number(item.slot)) : i;
    const norm = ((raw % total) + total) % total;
    if (!used[norm]) {
      used[norm] = 1;
      occupied.push(norm);
      result[i] = norm;
    } else {
      duplicates.push(i);
    }
  }

  for (let d = 0; d < duplicates.length; d += 1) {
    const itemIdx = duplicates[d];
    const item = list[itemIdx];
    const seedKey = (item && (item.id ?? item.nid)) ?? `dup-${itemIdx}`;
    const seedOffset = hashString32(seedKey) % total;
    let bestSlot = -1;
    let bestDist = -1;

    for (let step = 0; step < total; step += 1) {
      const candidate = (seedOffset + step) % total;
      if (used[candidate]) continue;
      const cp = lattice[candidate];
      let nearest = 1e9;
      for (let oi = 0; oi < occupied.length; oi += 1) {
        const op = lattice[occupied[oi]];
        const dist = Math.hypot(cp.x - op.x, cp.y - op.y, cp.z - op.z);
        if (dist < nearest) nearest = dist;
      }
      if (nearest > bestDist + 1e-6) {
        bestDist = nearest;
        bestSlot = candidate;
      }
    }

    if (bestSlot < 0) bestSlot = seedOffset;
    used[bestSlot] = 1;
    occupied.push(bestSlot);
    result[itemIdx] = bestSlot;
  }

  return result;
}

/**
 * Picks a visually well-spaced free lattice slot for a newly added ornament.
 * When `keepId` matches an existing ornament, preserves its current slot.
 */
export function pickOrnamentSlot(items, options = {}) {
  const lattice = options.lattice || DEFAULT_ORNAMENT_LATTICE;
  const total = lattice.length;
  if (total === 0) return 0;

  const list = Array.isArray(items) ? items : [];
  const keepId = options.keepId ?? null;
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const minT = Number(options.minT ?? 0.16);
  const maxT = Number(options.maxT ?? 0.72);
  const resolved = resolveOrnamentSlots(list, lattice);

  const used = new Uint8Array(total);
  const occupied = [];
  let preservedSlot = null;

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const slot = resolved[i];
    if (!item || slot == null) continue;
    const itemId = item.id ?? item.nid;
    if (keepId !== null && itemId === keepId) {
      preservedSlot = slot;
      continue;
    }
    if (!used[slot]) {
      used[slot] = 1;
      occupied.push(slot);
    }
  }

  if (preservedSlot !== null && !used[preservedSlot]) {
    return preservedSlot;
  }

  const free = [];
  for (let s = 0; s < total; s += 1) {
    if (!used[s]) free.push(s);
  }
  if (!free.length) {
    return Math.floor(rng() * total) % total;
  }

  if (!occupied.length) {
    const balanced = free.filter((idx) => lattice[idx].t >= minT && lattice[idx].t <= maxT);
    const pool = balanced.length ? balanced : free;
    return pool[Math.floor(rng() * pool.length) % pool.length];
  }

  let maxDist = -1;
  const scored = [];
  for (let fi = 0; fi < free.length; fi += 1) {
    const slotIdx = free[fi];
    const fp = lattice[slotIdx];
    let nearest = 1e9;
    for (let oi = 0; oi < occupied.length; oi += 1) {
      const op = lattice[occupied[oi]];
      const dist = Math.hypot(fp.x - op.x, fp.y - op.y, fp.z - op.z);
      if (dist < nearest) nearest = dist;
    }
    if (nearest > maxDist) maxDist = nearest;
    scored.push({ slotIdx, nearest });
  }

  const threshold = Math.min(1.25, maxDist * 0.88);
  const candidates = scored
    .filter((entry) => entry.nearest >= threshold)
    .map((entry) => entry.slotIdx);
  const pool = candidates.length ? candidates : free;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/**
 * Generates typed particle arrays for a tiered pine foliage cone, double-helix
 * fairy garland, twinkling fairy bulbs, and ambient ground glow ring.
 */
export function generateTreeParticles(options = {}) {
  const foliageCount = Math.max(0, Math.floor(Number(options.foliageCount ?? 5200)));
  const garlandCount = Math.max(0, Math.floor(Number(options.garlandCount ?? 1150)));
  const ringCount = Math.max(0, Math.floor(Number(options.ringCount ?? 380)));
  const sparkleCount = Math.max(0, Math.floor(Number(options.sparkleCount ?? 190)));
  const rng = typeof options.rng === 'function' ? options.rng : createPrng(options.seed ?? 20261225);

  const total = foliageCount + garlandCount + ringCount;
  const positions = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const alphas = new Float32Array(total);
  const softness = new Float32Array(total);
  const foliageMix = new Float32Array(foliageCount);
  const foliageAccent = new Uint8Array(foliageCount);

  let idx = 0;
  for (let i = 0; i < foliageCount; i += 1) {
    const yn = Math.pow(rng(), 0.78);
    const tierPhase = (yn * 7) % 1;
    const tierBounce = 0.76 + 0.34 * (1 - tierPhase);
    const shell = Math.pow(rng(), 0.40);
    const radius = Math.pow(1 - yn, 0.9) * 2.04 * tierBounce * shell;
    const angle = rng() * Math.PI * 2;
    positions[idx * 3] = Math.cos(angle) * radius;
    positions[idx * 3 + 1] = -2.04 + yn * 4.54 + (rng() - 0.5) * 0.07;
    positions[idx * 3 + 2] = Math.sin(angle) * radius;
    foliageMix[i] = rng();
    const isOuter = shell > 0.78 && rng() < 0.38;
    foliageAccent[i] = isOuter ? (rng() < 0.48 ? 1 : 2) : 0;
    sizes[idx] = isOuter ? (0.132 + rng() * 0.038) : (0.076 + rng() * 0.030);
    phases[idx] = rng() * Math.PI * 2;
    alphas[idx] = isOuter ? 0.92 : (0.56 + rng() * 0.22);
    softness[idx] = 0.0;
    idx += 1;
  }

  for (let g = 0; g < garlandCount; g += 1) {
    const gt = garlandCount > 1 ? g / garlandCount : 0;
    const ga = gt * Math.PI * 2 * 5.4 + (g % 2) * Math.PI;
    const gr = Math.pow(1 - gt, 0.9) * 2.07 + 0.06;
    positions[idx * 3] = Math.cos(ga) * gr + (rng() - 0.5) * 0.032;
    positions[idx * 3 + 1] = -1.94 + gt * 4.44 + (rng() - 0.5) * 0.032;
    positions[idx * 3 + 2] = Math.sin(ga) * gr + (rng() - 0.5) * 0.032;
    const isBead = g % 7 === 0;
    sizes[idx] = isBead ? 0.152 : (0.098 + (g % 3 === 0 ? 0.020 : 0));
    phases[idx] = gt * 18.0 + (isBead ? 1.1 : 0);
    alphas[idx] = isBead ? 0.94 : 0.72;
    softness[idx] = 0.0;
    idx += 1;
  }

  for (let r = 0; r < ringCount; r += 1) {
    const ra = rng() * Math.PI * 2;
    const rr = 0.45 + Math.pow(rng(), 0.75) * 2.25;
    positions[idx * 3] = Math.cos(ra) * rr;
    positions[idx * 3 + 1] = -2.14 + (rng() - 0.5) * 0.04;
    positions[idx * 3 + 2] = Math.sin(ra) * rr;
    sizes[idx] = 0.082 + rng() * 0.032;
    phases[idx] = rng() * Math.PI * 2;
    alphas[idx] = 0.44;
    softness[idx] = 0.35;
    idx += 1;
  }

  const sparklePositions = new Float32Array(sparkleCount * 3);
  const sparkleSizes = new Float32Array(sparkleCount);
  const sparklePhases = new Float32Array(sparkleCount);
  const sparkleSpeeds = new Float32Array(sparkleCount);
  const sparkleColorSlots = new Uint8Array(sparkleCount);

  for (let s = 0; s < sparkleCount; s += 1) {
    const yn = Math.pow(rng(), 0.84);
    const tierPhase = (yn * 7) % 1;
    const tierBounce = 0.76 + 0.34 * (1 - tierPhase);
    const shell = 0.88 + rng() * 0.13;
    const radius = Math.pow(1 - yn, 0.9) * 2.04 * tierBounce * shell;
    const angle = rng() * Math.PI * 2;
    sparklePositions[s * 3] = Math.cos(angle) * radius;
    sparklePositions[s * 3 + 1] = -2.00 + yn * 4.44 + (rng() - 0.5) * 0.06;
    sparklePositions[s * 3 + 2] = Math.sin(angle) * radius;
    sparkleSizes[s] = 0.18 + rng() * 0.08;
    sparklePhases[s] = rng() * Math.PI * 2;
    sparkleSpeeds[s] = 0.9 + rng() * 1.2;
    const roll = rng();
    sparkleColorSlots[s] = roll < 0.38 ? 0 : (roll < 0.62 ? 1 : (roll < 0.86 ? 2 : 3));
  }

  return {
    counts: {
      foliage: foliageCount,
      garland: garlandCount,
      ring: ringCount,
      total,
      sparkles: sparkleCount,
    },
    positions,
    sizes,
    phases,
    alphas,
    softness,
    foliageMix,
    foliageAccent,
    sparkles: {
      positions: sparklePositions,
      sizes: sparkleSizes,
      phases: sparklePhases,
      speeds: sparkleSpeeds,
      colorSlots: sparkleColorSlots,
    },
  };
}

/**
 * Column-major 4x4 matrix multiplication (WebGL convention).
 */
export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      out[c * 4 + r] =
        a[r] * b[c * 4]
        + a[4 + r] * b[c * 4 + 1]
        + a[8 + r] * b[c * 4 + 2]
        + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export function mat4Perspective(fovyRadians, aspect, near, far) {
  const f = 1 / Math.tan(fovyRadians / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / Math.max(1e-6, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(ex, ey, ez, tx, ty, tz) {
  let zx = ex - tx;
  let zy = ey - ty;
  let zz = ez - tz;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl;
  zy /= zl;
  zz /= zl;

  let xx = zz;
  const xy = 0;
  let xz = -zx;
  const xl = Math.hypot(xx, xz) || 1;
  xx /= xl;
  xz /= xl;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const out = new Float32Array(16);
  out[0] = xx;
  out[4] = xy;
  out[8] = xz;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[1] = yx;
  out[5] = yy;
  out[9] = yz;
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[2] = zx;
  out[6] = zy;
  out[10] = zz;
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

export function mat4RotateY(angleRadians) {
  const c = Math.cos(angleRadians);
  const s = Math.sin(angleRadians);
  const out = new Float32Array(16);
  out[0] = c;
  out[2] = -s;
  out[5] = 1;
  out[8] = s;
  out[10] = c;
  out[15] = 1;
  return out;
}

/**
 * Projects a 3D point into NDC and CSS viewport pixel coordinates.
 */
export function projectPoint(mvp, mv, x, y, z, width, height) {
  const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
  const vz = mv[2] * x + mv[6] * y + mv[10] * z + mv[14];
  if (cw <= 0.001) return null;
  const ndx = cx / cw;
  const ndy = cy / cw;
  return {
    ndx,
    ndy,
    sx: (ndx + 1) * 0.5 * width,
    sy: (1 - ndy) * 0.5 * height,
    vz,
    cw,
  };
}
