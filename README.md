# webgl-christmas-tree

[![CI](https://github.com/seekflare/webgl-christmas-tree/actions/workflows/ci.yml/badge.svg)](https://github.com/seekflare/webgl-christmas-tree/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency native WebGL 3D glowing particle Christmas tree renderer and equal-area cone ornament layout engine. Runs directly in modern browsers (`<canvas>` with automatic 2D Canvas fallback) and Node.js (`>=20`) for math, particle cloud generation, and collision-free ornament placement, with full TypeScript declarations.

## Live Demo & Production Context

- **Interactive WebGL Workbench (GitHub Pages):** [seekflare.github.io/webgl-christmas-tree](https://seekflare.github.io/webgl-christmas-tree/) — orbit the 3D particle tree, switch palettes, adjust up to 120 equal-area ornament slots, run slot-collision tests, and inspect generated 3D coordinates.
- **Origin & Production App:** Extracted and adapted from the native WebGL particle tree and cone-layout engine built for [**Decorate My Tree 3D**](https://decoratemytree3d.com/), a free browser-based 3D Christmas tree website where friends hang 14 illustrated ornaments and wax-sealed wishes with no app download or login.

## Why this architecture?

- **No 3D framework bundle:** Instead of pulling in Three.js, texture atlases, or model loaders just to embed a festive tree, the entire library ships as zero-dependency native ESM (~16 KB gzipped across `src/*.js`) with procedural GLSL shaders that render crisp glow halos and glass baubles on HiDPI screens without external images.
- **Equal-area cone sampling (no apex crowding):** Sampling height linearly crowds ornaments near the narrow tip of a cone. `createConeLattice()` inverts the lateral surface-area CDF of a truncated cone with golden-angle azimuths and greedy farthest-point ordering so trees look balanced with 3, 12, or 120 ornaments.
- **Deterministic conflict resolution:** When concurrent placements request the same slot index, `resolveOrnamentSlots()` uses FNV-1a seeded search to relocate duplicates to the farthest free slot so ornaments never stack.

## Capabilities

- **Browser renderer with automatic 2D fallback:** `mountChristmasTree()` uses raw WebGL 1.0 point sprites and falls back to 2D Canvas when WebGL is unavailable (`forceCanvas2d: true` is also supported for testing).
- **Pointer, touch & accessibility support:** Mouse/touch drag to orbit 360°, pinch-to-zoom, `Ctrl/Cmd + scroll` zoom (or opt-in bare wheel via `enableWheelZoom`), `ResizeObserver` HiDPI scaling, and `prefers-reduced-motion` handling.
- **4 built-in palettes + custom overrides:** `evergreen` (*Evergreen Pine*), `snowy-night` (*Snowy Night*), `rose-berry` (*Rose Berry*), and `warm-crimson` (*Warm Crimson*), plus partial custom color overrides.
- **Isomorphic math subpath (`./layout`):** Import `src/layout.js` in Node.js or alongside Three.js / WebGPU with its own DOM-free TypeScript declaration file (`src/layout.d.ts`).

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
      console.log('Clicked:', ornament.label, 'at slot', slot);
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

### Node.js (Layout & Particle Cloud via `./layout`)

```js
import {
  createConeLattice,
  resolveOrnamentSlots,
  pickOrnamentSlot,
  generateTreeParticles,
} from './src/layout.js';

const lattice = createConeLattice({ count: 120 });

// Two items request the same slot (5):
const resolved = resolveOrnamentSlots([
  { id: 'alice', slot: 5 },
  { id: 'bob', slot: 5 },
], lattice);

console.log('Resolved non-overlapping slots:', resolved);
console.log('Next free slot:', pickOrnamentSlot([
  { id: 'alice', slot: resolved[0] },
  { id: 'bob', slot: resolved[1] },
], { lattice }));

const cloud = generateTreeParticles({ seed: 20261225 });
console.log('Generated particle counts:', cloud.counts);
```

## API

| Export | Module | Description |
| --- | --- | --- |
| `mountChristmasTree(canvas, options?)` | `.` | Mounts the WebGL 3D particle tree (or 2D Canvas fallback) and returns `{ setTheme, setSnow, setAutoRotate, setOrnaments, burst, resetCamera, getMode, getState, destroy }`. `getState()` reports both `treeParticles` and active `renderedParticles` for the current mode and snow toggle. |
| `createConeLattice(options?)` | `.`, `./layout` | Generates an equal-area truncated-cone Fibonacci lattice ordered by greedy farthest-point sampling (defaults to 120 slots). |
| `resolveOrnamentSlots(items, lattice?)` | `.`, `./layout` | Resolves ornament slot indices with deterministic FNV-1a farthest-slot collision relocation. |
| `pickOrnamentSlot(items, options?)` | `.`, `./layout` | Selects a well-spaced free slot for a new ornament, or preserves an existing slot via `keepId`. |
| `generateTreeParticles(options?)` | `.`, `./layout` | Generates deterministic `Float32Array` particle positions, sizes, phases, alphas, and sparkle layers for custom renderers. |
| `TREE_THEMES` / `resolveTheme(input)` | `.`, `./layout` | Built-in palettes (`evergreen`, `snowy-night`, `rose-berry`, `warm-crimson`) and partial palette resolver. |
| `createPrng(seed)` / `hashString32(str)` / `hexToRgb01(hex)` | `.`, `./layout` | Deterministic Mulberry32 PRNG, FNV-1a 32-bit hash, and normalized RGB color helper. |
| `mat4Perspective` / `mat4LookAt` / `mat4RotateY` / `mat4Multiply` / `projectPoint` | `.`, `./layout` | Minimal column-major 4×4 WebGL matrix and screen-space projection helpers. |

Full TypeScript declarations live in [`src/index.d.ts`](src/index.d.ts) and [`src/layout.d.ts`](src/layout.d.ts).

## Development & Tests

```bash
npm test
```

Runs the built-in Node.js test runner (`node --test`) across Node 20, 22, and 24 in CI with zero external dependencies, verifying equal-area cone distribution, farthest-point spacing, deterministic collision resolution, particle counts, subpath contracts, and `docs/lib` bundle parity.

## Scope & Independence

`webgl-christmas-tree` is a standalone MIT-licensed rendering and geometry library containing only procedural particle geometry, analytical shaders, and mathematical layout utilities. It includes no external images, audio, user data, or backend services.

## License

[MIT](LICENSE)
