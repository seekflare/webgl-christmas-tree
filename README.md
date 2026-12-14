# webgl-christmas-tree

[![CI](https://github.com/seekflare/webgl-christmas-tree/actions/workflows/ci.yml/badge.svg)](https://github.com/seekflare/webgl-christmas-tree/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency native WebGL 3D glowing particle Christmas tree renderer and equal-area cone ornament layout engine. Works directly in modern browsers (`<canvas>` with automatic 2D Canvas fallback) and Node.js (`>=18`) for math, particle cloud generation, and collision-free ornament placement, with full TypeScript declarations.

## Live Demo & Production Use

- **Interactive Browser Demo (GitHub Pages):** [seekflare.github.io/webgl-christmas-tree](https://seekflare.github.io/webgl-christmas-tree/) — spin the 360° native WebGL particle tree, switch color themes, toggle snowfall, test slot-collision resolution, and inspect generated 3D lattice coordinates directly in your browser.
- **Production Holiday Tree App:** This zero-dependency WebGL particle renderer and equal-area cone layout engine powers the core 3D tree on [**Decorate My Tree 3D**](https://decoratemytree3d.com/), a free browser-based 3D Christmas tree website where friends hang illustrated ornaments and wax-sealed holiday wishes to open on December 25—with no app install and no account required.

## Why native WebGL + equal-area cone sampling instead of Three.js?

- **Instant first paint without a 600 KB 3D framework:** Embedding a holiday tree on a landing page or mobile web app should not require bundling Three.js, Draco decoders, or external texture atlases. Pure WebGL point sprites and analytical GLSL shaders compile in milliseconds and stay sharp at any zoom level.
- **No apex crowding on a cone:** Sampling height linearly (`y = random()`) concentrates ornaments near the narrow tip of a Christmas tree while leaving the wide base sparse. Using the inverse cumulative lateral area of a truncated cone with golden-angle Fibonacci azimuths (`createConeLattice()`) plus greedy farthest-point ordering keeps ornaments balanced whether a tree holds 3, 12, or 100 items.
- **Deterministic conflict resolution for async placements:** When multiple visitors hang ornaments concurrently or share a slot index, `resolveOrnamentSlots()` deterministically relocates duplicates to the farthest open slot via FNV-1a hashing so ornaments never stack on top of one another.

## Features

- **Zero dependencies & zero build step:** Native ES modules (`src/index.js` and `src/layout.js`) run directly in browsers and Node.js `>=18`.
- **Analytical GLSL shaders:** Sharp glowing foliage particles, double-helix fairy garland, twinkling bulbs, animated star topper, snowfall, stardust bursts, and lit 3D glossy ornament baubles—zero external PNG/SVG textures required.
- **Automatic 2D Canvas fallback:** Gracefully renders a rotatable 3D-projected particle tree and clickable ornaments if WebGL is unavailable (`forceCanvas2d: true` is also supported for testing).
- **360° pointer & touch controls:** Mouse/touch drag to orbit, pinch-to-zoom, optional Ctrl/Meta-wheel zoom, `ResizeObserver` HiDPI scaling, and `prefers-reduced-motion` support.
- **4 built-in themes + custom palettes:** `evergreen`, `snowy-night`, `rose-berry`, and `warm-crimson`, or pass a custom palette override.
- **Isomorphic math & geometry exports:** Use `createConeLattice()`, `resolveOrnamentSlots()`, `pickOrnamentSlot()`, and `generateTreeParticles()` in Node.js or alongside Three.js / WebGPU.

## Usage

### Browser (`<canvas>`)

```html
<canvas id="tree" style="width: 100%; height: 520px; display: block;"></canvas>
<script type="module">
  import { mountChristmasTree, pickOrnamentSlot } from './src/index.js';

  const ornaments = [
    { id: 'n1', label: 'Chloe', color: '#e6495c', slot: 0 },
    { id: 'n2', label: 'Liam', color: '#f5c767', slot: 1 },
    { id: 'n3', label: 'Nora', color: '#70ccff', slot: 2 },
  ];

  const tree = mountChristmasTree(document.getElementById('tree'), {
    theme: 'evergreen',
    snow: true,
    ornaments,
    onOrnamentClick(ornament, slot) {
      console.log('Clicked ornament:', ornament.label, 'at slot', slot);
      tree.burst(slot);
    },
  });

  // Add another ornament in the farthest free spot
  const nextSlot = pickOrnamentSlot(ornaments);
  ornaments.push({ id: 'n4', label: 'Priya', color: '#49d697', slot: nextSlot });
  tree.setOrnaments(ornaments);
  tree.burst(nextSlot);
</script>
```

### Node.js (Equal-Area Layout & Particle Cloud)

```js
import {
  createConeLattice,
  resolveOrnamentSlots,
  pickOrnamentSlot,
  generateTreeParticles,
} from './src/layout.js';

const lattice = createConeLattice({ count: 120 });

// Two items accidentally request the same slot (5):
const resolved = resolveOrnamentSlots([
  { id: 'alice', slot: 5 },
  { id: 'bob', slot: 5 },
], lattice);

console.log('Resolved non-overlapping slots:', resolved);
console.log('Next recommended free slot:', pickOrnamentSlot([
  { id: 'alice', slot: resolved[0] },
  { id: 'bob', slot: resolved[1] },
], { lattice }));

const cloud = generateTreeParticles({ seed: 20261225 });
console.log('Generated particle counts:', cloud.counts);
```

## API

| Export | Description |
| --- | --- |
| `mountChristmasTree(canvas, options?)` | Mounts the native WebGL 3D particle Christmas tree (or 2D Canvas fallback) and returns `{ setTheme, setSnow, setAutoRotate, setOrnaments, burst, resetCamera, getMode, getState, destroy }`. |
| `createConeLattice(options?)` | Generates an equal-area truncated-cone Fibonacci lattice ordered by greedy farthest-point sampling (defaults to 120 slots). |
| `resolveOrnamentSlots(items, lattice?)` | Resolves ornament slot indices with deterministic FNV-1a farthest-slot collision relocation. |
| `pickOrnamentSlot(items, options?)` | Selects a well-spaced free slot for a new ornament, or preserves an existing slot via `keepId`. |
| `generateTreeParticles(options?)` | Generates deterministic `Float32Array` particle positions, sizes, phases, alphas, and sparkle layers for custom renderers. |
| `TREE_THEMES` / `resolveTheme(input)` | Built-in palettes (`evergreen`, `snowy-night`, `rose-berry`, `warm-crimson`) and partial palette resolver. |
| `createPrng(seed)` / `hashString32(str)` / `hexToRgb01(hex)` | Deterministic Mulberry32 PRNG, FNV-1a 32-bit hash, and normalized RGB color helper. |
| `mat4Perspective` / `mat4LookAt` / `mat4RotateY` / `mat4Multiply` / `projectPoint` | Minimal column-major 4×4 WebGL matrix and screen-space projection helpers. |

Full TypeScript declarations live in [`src/index.d.ts`](src/index.d.ts).

## Development & Tests

```bash
npm test
```

Runs the built-in Node.js test runner (`node --test`) with zero external dependencies, verifying equal-area cone distribution, farthest-point spacing, deterministic collision resolution, particle generation, projection math, and demo bundle parity.

## Scope & Independence

`webgl-christmas-tree` is a standalone MIT-licensed rendering and geometry library containing only procedural particle geometry, analytical shaders, and mathematical layout utilities. It includes no external images, audio, user data, or backend services.

## License

[MIT](LICENSE)
