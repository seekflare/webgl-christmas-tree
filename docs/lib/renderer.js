import {
  DEFAULT_ORNAMENT_LATTICE,
  ORNAMENT_COLORS,
  createPrng,
  generateTreeParticles,
  hexToRgb01,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  mat4RotateY,
  projectPoint,
  resolveOrnamentSlots,
  resolveTheme,
} from './layout.js';

const BG_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BG_FS = `
precision mediump float;
varying vec2 vUv;
uniform vec3 uTop, uBot, uGlow;
void main() {
  vec3 col = mix(uBot, uTop, smoothstep(0.0, 1.0, vUv.y));
  vec2 d = (vUv - vec2(0.5, 0.48)) * vec2(1.25, 1.0);
  float g = exp(-dot(d, d) * 3.6) * 0.24;
  col += uGlow * g;
  float vig = 1.0 - smoothstep(0.42, 1.20, length(vUv - 0.5));
  col *= 0.80 + 0.20 * vig;
  gl_FragColor = vec4(col, 1.0);
}`;

const PARTICLE_VS = `
attribute vec3 aPos, aCol;
attribute float aSize, aPhase, aAlpha, aSoft;
uniform mat4 uMvp, uMv;
uniform float uTime, uVh, uDpr, uMaxPx, uHwMax;
varying vec3 vCol;
varying float vAlpha, vSoft;
void main() {
  vec4 mvPos = uMv * vec4(aPos, 1.0);
  gl_Position = uMvp * vec4(aPos, 1.0);
  float dist = max(2.4, -mvPos.z);
  float tw = 0.72 + 0.28 * sin(uTime * 2.1 + aPhase);
  float px = aSize * uVh * 0.0628 * pow(8.6 / dist, 0.72);
  gl_PointSize = min(uHwMax, clamp(px, 1.5 * uDpr, uMaxPx * uDpr));
  vCol = aCol;
  vAlpha = aAlpha * tw;
  vSoft = aSoft;
}`;

const PARTICLE_FS = `
precision mediump float;
varying vec3 vCol;
varying float vAlpha, vSoft;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r2 = dot(p, p) * 4.0;
  if (r2 > 1.0) discard;
  float core = exp(-r2 * mix(18.0, 6.0, vSoft));
  float halo = exp(-r2 * mix(6.0, 2.6, vSoft)) * mix(0.28, 0.42, vSoft);
  float a = clamp((core * 1.12 + halo) * vAlpha, 0.0, 1.0);
  vec3 c = mix(vCol, vec3(1.0, 0.985, 0.94), core * mix(0.38, 0.18, vSoft));
  gl_FragColor = vec4(c, a);
}`;

const SPARKLE_VS = `
attribute vec3 aPos, aCol;
attribute float aSize, aPhase, aSpeed;
uniform mat4 uMvp, uMv;
uniform float uTime, uVh, uDpr, uMaxPx, uHwMax;
varying vec3 vCol;
varying float vTw;
void main() {
  vec4 mvPos = uMv * vec4(aPos, 1.0);
  gl_Position = uMvp * vec4(aPos, 1.0);
  float dist = max(2.4, -mvPos.z);
  float w = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
  float peak = w * w * w;
  float px = aSize * (1.0 + peak * 0.14) * uVh * 0.0628 * pow(8.6 / dist, 0.74);
  gl_PointSize = min(uHwMax, clamp(px, 2.2 * uDpr, uMaxPx * uDpr));
  vCol = aCol;
  vTw = 0.46 + 0.54 * w;
}`;

const SPARKLE_FS = `
precision mediump float;
varying vec3 vCol;
varying float vTw;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float ef = 1.0 - smoothstep(0.68, 1.0, sqrt(r2));
  float val = clamp((exp(-r2 * 28.0) * 1.15 + exp(-r2 * 8.5) * 0.48 + exp(-r2 * 3.4) * 0.22) * ef * vTw, 0.0, 1.0);
  vec3 c = mix(vCol, vec3(1.0, 0.985, 0.94), clamp(exp(-r2 * 28.0) * 0.78, 0.0, 0.92));
  gl_FragColor = vec4(c, val);
}`;

const STAR_VS = `
attribute vec2 aCorner;
uniform vec2 uCenter, uHalf;
varying vec2 vUv;
void main() {
  vUv = aCorner;
  gl_Position = vec4(uCenter + aCorner * uHalf, 0.0, 1.0);
}`;

const STAR_FS = `
precision mediump float;
varying vec2 vUv;
uniform vec3 uCol;
uniform float uTime;
void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) discard;
  float ef = 1.0 - smoothstep(0.74, 1.0, r);
  float ang = uTime * 0.22;
  float ca = cos(ang), sa = sin(ang);
  vec2 rp = mat2(ca, -sa, sa, ca) * p;
  float sp1 = exp(-abs(rp.x) * 19.0 - abs(rp.y) * 3.8) + exp(-abs(rp.y) * 19.0 - abs(rp.x) * 3.8);
  vec2 dp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * rp;
  float sp2 = (exp(-abs(dp.x) * 24.0 - abs(dp.y) * 6.2) + exp(-abs(dp.y) * 24.0 - abs(dp.x) * 6.2)) * 0.42;
  float core = exp(-r * r * 32.0) * 1.12;
  float halo = exp(-r * r * 7.5) * 0.20;
  float val = clamp(core + sp1 * 0.58 + sp2 * 0.42 + halo, 0.0, 1.0);
  vec3 c = mix(uCol, vec3(1.0, 0.99, 0.95), clamp(core + sp1 * 0.45, 0.0, 1.0));
  gl_FragColor = vec4(c, val * ef);
}`;

/* Analytical 3D glass-like ornament bauble shader (zero external image textures) */
const BAUBLE_FS = `
precision mediump float;
varying vec2 vUv;
uniform vec3 uCol;
uniform float uAlpha, uDim, uHover;
void main() {
  vec2 p = vUv;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);
  float halo = exp(-r2 * 4.6) * (0.28 + uHover * 0.30);
  float sphereR = 0.50;
  if (r <= sphereR) {
    vec2 sp = p / sphereR;
    float z = sqrt(max(0.0001, 1.0 - dot(sp, sp)));
    vec3 n = normalize(vec3(sp.x, sp.y, z));
    vec3 light = normalize(vec3(-0.36, 0.54, 0.76));
    float diff = 0.30 + 0.70 * max(0.0, dot(n, light));
    vec3 halfV = normalize(light + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(0.0, dot(n, halfV)), 42.0) * 0.95;
    float rim = pow(max(0.0, 1.0 - z), 2.1) * 0.48;
    float edgeAA = 1.0 - smoothstep(sphereR - 0.06, sphereR, r);
    vec3 glowTint = mix(uCol, vec3(1.0, 0.96, 0.84), 0.42);
    vec3 lit = (uCol * diff + vec3(1.0, 0.99, 0.95) * spec + glowTint * rim) * uDim;
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), edgeAA * uAlpha);
    return;
  }
  /* Fine gold cap above the bauble */
  vec2 cap = p - vec2(0.0, sphereR + 0.042);
  if (abs(cap.x) < 0.11 && abs(cap.y) < 0.052) {
    vec3 gold = vec3(0.95, 0.82, 0.46) * uDim;
    gl_FragColor = vec4(gold, uAlpha * 0.92);
    return;
  }
  gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.95, 0.80), 0.55), halo * uAlpha);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Program link failed';
    gl.deleteProgram(program);
    throw new Error(info);
  }
  return program;
}

function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Mounts an interactive zero-dependency 3D glowing particle Christmas tree onto
 * a <canvas> element using native WebGL with automatic 2D Canvas fallback.
 */
export function mountChristmasTree(canvas, options = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('mountChristmasTree requires a valid HTMLCanvasElement.');
  }

  const lattice = options.lattice || DEFAULT_ORNAMENT_LATTICE;
  const onOrnamentClick = typeof options.onOrnamentClick === 'function' ? options.onOrnamentClick : null;
  const onOrnamentHover = typeof options.onOrnamentHover === 'function' ? options.onOrnamentHover : null;
  const prefersReduced = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeTheme = resolveTheme(options.theme || 'evergreen');
  let snowEnabled = options.snow !== false;
  let autoRotate = options.autoRotate !== false;
  let destroyed = false;
  let rafId = 0;

  const BASE_DIST = 9.2;
  const MIN_ZOOM = 0.78;
  const MAX_ZOOM = 1.28;
  let orbitYaw = Number(options.initialYaw ?? 0);
  let targetYaw = orbitYaw;
  let orbitPitch = Number(options.initialPitch ?? 0.14);
  let targetPitch = orbitPitch;
  let targetZoom = 1;
  let camDist = BASE_DIST;
  let targetDist = BASE_DIST;

  let width = 600;
  let height = 520;
  let dpr = 1;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0;
  let lastY = 0;
  let lastInteractAt = 0;
  let hoveredIdx = -1;
  const pointers = new Map();
  let pinchDist = 0;

  let ornamentNodes = [];
  let screenHits = [];
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const prng = createPrng(options.seed ?? 20261225);
  const particles = generateTreeParticles({
    foliageCount: options.foliageCount ?? 5200,
    garlandCount: options.garlandCount ?? 1150,
    ringCount: options.ringCount ?? 380,
    sparkleCount: options.sparkleCount ?? 190,
    rng: prng,
  });

  function mapOrnaments(list) {
    const items = Array.isArray(list) ? list : [];
    const resolved = resolveOrnamentSlots(items, lattice);
    ornamentNodes = items.map((item, i) => {
      const slot = resolved[i] ?? 0;
      const pos = lattice[slot] || lattice[0];
      const colorHex = item.color || ORNAMENT_COLORS[i % ORNAMENT_COLORS.length];
      return {
        ornament: item,
        slot,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rHoriz: Math.max(0.35, Math.hypot(pos.x, pos.z)),
        colorHex,
        colRgb: hexToRgb01(colorHex),
        phase: i * 0.9,
        scale: 1,
      };
    });
    hoveredIdx = -1;
    return resolved;
  }

  mapOrnaments(options.ornaments || []);

  function getContainerSize() {
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
    const parent = canvas.parentElement;
    const w = Math.max(200, Math.round(rect.width || (parent ? parent.clientWidth : 0) || canvas.width || 600));
    const h = Math.max(180, Math.round(rect.height || (parent ? parent.clientHeight : 0) || canvas.height || 520));
    return { w, h };
  }

  let gl = null;
  if (!options.forceCanvas2d) {
    try {
      const glOpts = { alpha: false, antialias: true, preserveDrawingBuffer: !!options.preserveDrawingBuffer };
      gl = canvas.getContext('webgl', glOpts) || canvas.getContext('experimental-webgl', glOpts);
    } catch {
      gl = null;
    }
  }

  const mode = gl ? 'webgl' : 'canvas2d';
  const cleanupFns = [];

  function findHitIndex(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    for (let i = screenHits.length - 1; i >= 0; i -= 1) {
      const hit = screenHits[i];
      const dx = mx - hit.sx;
      const dy = my - hit.sy;
      if (dx * dx + dy * dy <= hit.hitR * hit.hitR) {
        return hit.idx;
      }
    }
    return -1;
  }

  function onPointerDown(ev) {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      dragging = false;
    } else {
      dragging = true;
      dragMoved = 0;
      lastX = ev.clientX;
      lastY = ev.clientY;
    }
    lastInteractAt = Date.now();
  }

  function onPointerMove(ev) {
    if (pointers.has(ev.pointerId)) {
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    }
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const cur = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) {
        targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom + (cur - pinchDist) * 0.002));
        targetDist = BASE_DIST / targetZoom;
        pinchDist = cur;
      }
      return;
    }
    if (dragging) {
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      targetYaw += dx * (ev.pointerType === 'touch' ? 0.011 : 0.0095);
      if (ev.pointerType !== 'touch') {
        targetPitch = Math.max(-0.22, Math.min(0.52, targetPitch + dy * 0.006));
      }
      lastX = ev.clientX;
      lastY = ev.clientY;
      lastInteractAt = Date.now();
      return;
    }
    if (ev.pointerType === 'mouse') {
      const hitIdx = findHitIndex(ev.clientX, ev.clientY);
      if (hitIdx !== hoveredIdx) {
        hoveredIdx = hitIdx;
        canvas.style.cursor = hitIdx >= 0 ? 'pointer' : 'grab';
        if (onOrnamentHover) {
          onOrnamentHover(hitIdx >= 0 && ornamentNodes[hitIdx] ? ornamentNodes[hitIdx].ornament : null, hitIdx >= 0 ? ornamentNodes[hitIdx]?.slot : -1);
        }
      }
    }
  }

  function finishPointer(ev, allowTap) {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (allowTap && dragging && dragMoved < 10) {
      const hitIdx = findHitIndex(ev.clientX, ev.clientY);
      if (hitIdx >= 0 && ornamentNodes[hitIdx] && onOrnamentClick) {
        onOrnamentClick(ornamentNodes[hitIdx].ornament, ornamentNodes[hitIdx].slot);
      }
    }
    dragging = false;
  }

  function onPointerUp(ev) {
    finishPointer(ev, true);
  }

  function onPointerCancel(ev) {
    finishPointer(ev, false);
  }

  function onPointerLeave() {
    dragging = false;
    if (hoveredIdx !== -1) {
      hoveredIdx = -1;
      if (onOrnamentHover) onOrnamentHover(null, -1);
    }
  }

  function onWheel(ev) {
    if (!ev.ctrlKey && !ev.metaKey && !options.enableWheelZoom) return;
    ev.preventDefault();
    targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom - ev.deltaY * 0.0005));
    targetDist = BASE_DIST / targetZoom;
    lastInteractAt = Date.now();
  }

  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  cleanupFns.push(() => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('wheel', onWheel);
  });

  let triggerBurst = () => {};
  let syncThemeColors = () => {};
  let resizeCanvas = () => {};
  let getRenderedParticleCount = () => particles.counts.total + particles.counts.sparkles;

  if (mode === 'canvas2d') {
    const ctx = canvas.getContext('2d');
    const snowFlakes = Array.from({ length: 90 }, () => ({
      x: prng(),
      y: prng(),
      v: 0.001 + prng() * 0.002,
      r: 1 + prng() * 1.8,
    }));
    const total2d = particles.counts.total;
    const sampleStep = Math.max(1, Math.floor(total2d / 1400));
    const sampledTreeCount = Math.ceil(total2d / sampleStep);
    getRenderedParticleCount = () => sampledTreeCount + (snowEnabled ? snowFlakes.length : 0);

    resizeCanvas = () => {
      const sz = getContainerSize();
      width = sz.w;
      height = sz.h;
      dpr = Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const draw2d = () => {
      if (destroyed) return;
      rafId = requestAnimationFrame(draw2d);
      if (autoRotate && !dragging && !prefersReduced && Date.now() - lastInteractAt > 2000) {
        targetYaw += 0.004;
      }
      orbitYaw += (targetYaw - orbitYaw) * 0.08;
      camDist += (targetDist - camDist) * 0.1;

      ctx.save();
      ctx.scale(dpr, dpr);
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, activeTheme.skyTop);
      grad.addColorStop(1, activeTheme.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.54;
      const zoomScale = BASE_DIST / camDist;
      const sc = Math.min(width, height) * 0.155 * zoomScale;
      const cosY = Math.cos(orbitYaw);
      const sinY = Math.sin(orbitYaw);
      const total = total2d;
      const step = sampleStep;

      for (let i = 0; i < total; i += step) {
        const px = particles.positions[i * 3];
        const py = particles.positions[i * 3 + 1];
        const pz = particles.positions[i * 3 + 2];
        const rx = px * cosY + pz * sinY;
        const rz = -px * sinY + pz * cosY;
        const pr = 6.5 / Math.max(2.2, 6.5 - rz);
        ctx.globalAlpha = Math.max(0.25, Math.min(0.95, 0.42 + 0.45 * ((rz + 2.2) / 4.4)));
        ctx.fillStyle = i >= particles.counts.foliage ? activeTheme.garland : activeTheme.foliageA;
        ctx.beginPath();
        ctx.arc(cx + rx * sc * pr, cy - py * sc * pr, Math.max(1.1, particles.sizes[i] * 14 * pr), 0, Math.PI * 2);
        ctx.fill();
      }

      /* Top star */
      ctx.globalAlpha = 1;
      ctx.fillStyle = activeTheme.star;
      ctx.beginPath();
      ctx.arc(cx, cy - 2.62 * sc, 7 * zoomScale, 0, Math.PI * 2);
      ctx.fill();

      /* Ornaments sorted back-to-front */
      const list = ornamentNodes.map((nd, idx) => {
        const rx = nd.x * cosY + nd.z * sinY;
        const rz = -nd.x * sinY + nd.z * cosY;
        const pr = 6.5 / Math.max(2.2, 6.5 - rz);
        return { idx, nd, sx: cx + rx * sc * pr, sy: cy - nd.y * sc * pr, rz, r: Math.max(5, 6.8 * pr * zoomScale) };
      }).sort((a, b) => a.rz - b.rz);

      screenHits = [];
      for (let i = 0; i < list.length; i += 1) {
        const item = list[i];
        const isHover = item.idx === hoveredIdx;
        const rad = isHover ? item.r * 1.25 : item.r;
        ctx.globalAlpha = isHover ? 1 : (0.58 + 0.42 * Math.max(0, Math.min(1, (item.rz / item.nd.rHoriz + 1) * 0.5)));
        ctx.fillStyle = item.nd.colorHex;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(item.sx - rad * 0.3, item.sy - rad * 0.3, rad * 0.28, 0, Math.PI * 2);
        ctx.fill();
        screenHits.push({ idx: item.idx, sx: item.sx, sy: item.sy, hitR: Math.max(18, rad * 1.4) });
      }

      if (snowEnabled) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.65;
        for (let s = 0; s < snowFlakes.length; s += 1) {
          if (!prefersReduced) {
            snowFlakes[s].y = (snowFlakes[s].y + snowFlakes[s].v) % 1;
          }
          ctx.beginPath();
          ctx.arc(snowFlakes[s].x * width, snowFlakes[s].y * height, snowFlakes[s].r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    resizeCanvas();
    draw2d();
  } else {
    const buffers = [];
    const programs = [];
    const mkBuf = (data, usage = gl.STATIC_DRAW) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      buffers.push(b);
      return b;
    };
    const mkProg = (vs, fs) => {
      const p = createProgram(gl, vs, fs);
      programs.push(p);
      return p;
    };

    const bgProg = mkProg(BG_VS, BG_FS);
    const ptProg = mkProg(PARTICLE_VS, PARTICLE_FS);
    const spkProg = mkProg(SPARKLE_VS, SPARKLE_FS);
    const starProg = mkProg(STAR_VS, STAR_FS);
    const baubleProg = mkProg(STAR_VS, BAUBLE_FS);

    const bgLoc = {
      aPos: gl.getAttribLocation(bgProg, 'aPos'),
      uTop: gl.getUniformLocation(bgProg, 'uTop'),
      uBot: gl.getUniformLocation(bgProg, 'uBot'),
      uGlow: gl.getUniformLocation(bgProg, 'uGlow'),
    };
    const ptLoc = {
      aPos: gl.getAttribLocation(ptProg, 'aPos'),
      aCol: gl.getAttribLocation(ptProg, 'aCol'),
      aSize: gl.getAttribLocation(ptProg, 'aSize'),
      aPhase: gl.getAttribLocation(ptProg, 'aPhase'),
      aAlpha: gl.getAttribLocation(ptProg, 'aAlpha'),
      aSoft: gl.getAttribLocation(ptProg, 'aSoft'),
      uMvp: gl.getUniformLocation(ptProg, 'uMvp'),
      uMv: gl.getUniformLocation(ptProg, 'uMv'),
      uTime: gl.getUniformLocation(ptProg, 'uTime'),
      uVh: gl.getUniformLocation(ptProg, 'uVh'),
      uDpr: gl.getUniformLocation(ptProg, 'uDpr'),
      uMaxPx: gl.getUniformLocation(ptProg, 'uMaxPx'),
      uHwMax: gl.getUniformLocation(ptProg, 'uHwMax'),
    };
    const spkLoc = {
      aPos: gl.getAttribLocation(spkProg, 'aPos'),
      aCol: gl.getAttribLocation(spkProg, 'aCol'),
      aSize: gl.getAttribLocation(spkProg, 'aSize'),
      aPhase: gl.getAttribLocation(spkProg, 'aPhase'),
      aSpeed: gl.getAttribLocation(spkProg, 'aSpeed'),
      uMvp: gl.getUniformLocation(spkProg, 'uMvp'),
      uMv: gl.getUniformLocation(spkProg, 'uMv'),
      uTime: gl.getUniformLocation(spkProg, 'uTime'),
      uVh: gl.getUniformLocation(spkProg, 'uVh'),
      uDpr: gl.getUniformLocation(spkProg, 'uDpr'),
      uMaxPx: gl.getUniformLocation(spkProg, 'uMaxPx'),
      uHwMax: gl.getUniformLocation(spkProg, 'uHwMax'),
    };
    const starLoc = {
      aCorner: gl.getAttribLocation(starProg, 'aCorner'),
      uCenter: gl.getUniformLocation(starProg, 'uCenter'),
      uHalf: gl.getUniformLocation(starProg, 'uHalf'),
      uCol: gl.getUniformLocation(starProg, 'uCol'),
      uTime: gl.getUniformLocation(starProg, 'uTime'),
    };
    const baubleLoc = {
      aCorner: gl.getAttribLocation(baubleProg, 'aCorner'),
      uCenter: gl.getUniformLocation(baubleProg, 'uCenter'),
      uHalf: gl.getUniformLocation(baubleProg, 'uHalf'),
      uCol: gl.getUniformLocation(baubleProg, 'uCol'),
      uAlpha: gl.getUniformLocation(baubleProg, 'uAlpha'),
      uDim: gl.getUniformLocation(baubleProg, 'uDim'),
      uHover: gl.getUniformLocation(baubleProg, 'uHover'),
    };

    let hwMaxPt = 64;
    try {
      const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
      if (range && range[1] > 0) hwMaxPt = range[1];
    } catch {
      hwMaxPt = 64;
    }

    const quadBuf = mkBuf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));

    /* Static tree point cloud buffers */
    const totalTree = particles.counts.total;
    const treeColors = new Float32Array(totalTree * 3);
    const tPosB = mkBuf(particles.positions);
    const tColB = mkBuf(treeColors, gl.DYNAMIC_DRAW);
    const tSizeB = mkBuf(particles.sizes);
    const tPhB = mkBuf(particles.phases);
    const tAlB = mkBuf(particles.alphas);
    const tSfB = mkBuf(particles.softness);

    /* Sparkle layer */
    const spCount = particles.counts.sparkles;
    const spColors = new Float32Array(spCount * 3);
    const spPosB = mkBuf(particles.sparkles.positions);
    const spColB = mkBuf(spColors, gl.DYNAMIC_DRAW);
    const spSizeB = mkBuf(particles.sparkles.sizes);
    const spPhB = mkBuf(particles.sparkles.phases);
    const spSpdB = mkBuf(particles.sparkles.speeds);

    /* Background starfield */
    const skyCount = 200;
    const skPos = new Float32Array(skyCount * 3);
    const skCol = new Float32Array(skyCount * 3);
    const skSize = new Float32Array(skyCount);
    const skPh = new Float32Array(skyCount);
    const skAl = new Float32Array(skyCount);
    const skSf = new Float32Array(skyCount);
    for (let i = 0; i < skyCount; i += 1) {
      const r = 12 + prng() * 18;
      const theta = prng() * Math.PI * 2;
      const phi = Math.acos(2 * prng() - 1);
      skPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      skPos[i * 3 + 1] = r * Math.cos(phi);
      skPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      skCol[i * 3] = 0.86;
      skCol[i * 3 + 1] = 0.92;
      skCol[i * 3 + 2] = 1.0;
      skSize[i] = 0.14 + prng() * 0.10;
      skPh[i] = prng() * Math.PI * 2;
      skAl[i] = 0.45 + prng() * 0.25;
      skSf[i] = 0.15;
    }
    const skPosB = mkBuf(skPos);
    const skColB = mkBuf(skCol);
    const skSizeB = mkBuf(skSize);
    const skPhB = mkBuf(skPh);
    const skAlB = mkBuf(skAl);
    const skSfB = mkBuf(skSf);

    /* Snowfall */
    const snowCount = 380;
    const snPos = new Float32Array(snowCount * 3);
    const snCol = new Float32Array(snowCount * 3);
    const snSize = new Float32Array(snowCount);
    const snPh = new Float32Array(snowCount);
    const snAl = new Float32Array(snowCount);
    const snSf = new Float32Array(snowCount);
    const snVel = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i += 1) {
      snPos[i * 3] = (prng() - 0.5) * 11;
      snPos[i * 3 + 1] = (prng() - 0.5) * 8.5 + 0.4;
      snPos[i * 3 + 2] = (prng() - 0.5) * 11;
      snCol[i * 3] = 1;
      snCol[i * 3 + 1] = 1;
      snCol[i * 3 + 2] = 1;
      snSize[i] = 0.09 + prng() * 0.06;
      snPh[i] = prng() * Math.PI * 2;
      snAl[i] = 0.52 + prng() * 0.22;
      snSf[i] = 0.9;
      snVel[i] = 0.0075 + prng() * 0.013;
    }
    const snPosB = mkBuf(snPos, gl.DYNAMIC_DRAW);
    const snColB = mkBuf(snCol);
    const snSizeB = mkBuf(snSize);
    const snPhB = mkBuf(snPh);
    const snAlB = mkBuf(snAl);
    const snSfB = mkBuf(snSf);
    getRenderedParticleCount = () => totalTree + spCount + skyCount + (snowEnabled ? snowCount : 0);

    /* Celebration burst */
    const burstCount = 96;
    const bPos = new Float32Array(burstCount * 3);
    const bVel = new Float32Array(burstCount * 3);
    const bCol = new Float32Array(burstCount * 3);
    const bSize = new Float32Array(burstCount);
    const bPh = new Float32Array(burstCount);
    const bAl = new Float32Array(burstCount);
    const bSf = new Float32Array(burstCount);
    let burstLife = 0;
    for (let i = 0; i < burstCount; i += 1) {
      bCol[i * 3] = 1.0;
      bCol[i * 3 + 1] = 0.90;
      bCol[i * 3 + 2] = 0.58;
      bSize[i] = 0.16 + prng() * 0.07;
      bPh[i] = i;
      bAl[i] = 0;
      bSf[i] = 0.1;
    }
    const bPosB = mkBuf(bPos, gl.DYNAMIC_DRAW);
    const bColB = mkBuf(bCol);
    const bSizeB = mkBuf(bSize);
    const bPhB = mkBuf(bPh);
    const bAlB = mkBuf(bAl, gl.DYNAMIC_DRAW);
    const bSfB = mkBuf(bSf);

    triggerBurst = (slotIndex = 0) => {
      const origin = lattice[((Math.floor(slotIndex) % lattice.length) + lattice.length) % lattice.length] || { x: 0, y: 0.4, z: 0 };
      burstLife = 1.0;
      for (let i = 0; i < burstCount; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.35) * Math.PI;
        const spd = 0.025 + Math.random() * 0.055;
        bPos[i * 3] = origin.x;
        bPos[i * 3 + 1] = origin.y;
        bPos[i * 3 + 2] = origin.z;
        bVel[i * 3] = Math.cos(a) * Math.cos(elev) * spd;
        bVel[i * 3 + 1] = Math.sin(elev) * spd + 0.022;
        bVel[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * spd;
        bAl[i] = 1.0;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bPosB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bPos);
      gl.bindBuffer(gl.ARRAY_BUFFER, bAlB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bAl);
    };

    let skyTopRgb = [0, 0, 0];
    let skyBotRgb = [0, 0, 0];
    let glowRgb = [0, 0, 0];
    let starRgb = [1, 0.94, 0.72];

    syncThemeColors = () => {
      skyTopRgb = hexToRgb01(activeTheme.skyTop);
      skyBotRgb = hexToRgb01(activeTheme.skyBottom);
      glowRgb = hexToRgb01(activeTheme.glow);
      starRgb = hexToRgb01(activeTheme.star);

      const folA = hexToRgb01(activeTheme.foliageA);
      const folB = hexToRgb01(activeTheme.foliageB);
      const folC = hexToRgb01(activeTheme.foliageC);
      const accA = hexToRgb01(activeTheme.accentA);
      const accB = hexToRgb01(activeTheme.accentB);
      const gar = hexToRgb01(activeTheme.garland);
      const rngC = hexToRgb01(activeTheme.ring);

      const fc = particles.counts.foliage;
      const gc = particles.counts.garland;
      for (let i = 0; i < fc; i += 1) {
        const acc = particles.foliageAccent[i];
        let col;
        if (acc === 1) col = accA;
        else if (acc === 2) col = accB;
        else {
          const m = particles.foliageMix[i];
          col = m < 0.5 ? mixRgb(folC, folA, m * 2) : mixRgb(folA, folB, (m - 0.5) * 2);
        }
        treeColors[i * 3] = col[0];
        treeColors[i * 3 + 1] = col[1];
        treeColors[i * 3 + 2] = col[2];
      }
      for (let i = 0; i < gc; i += 1) {
        const k = fc + i;
        treeColors[k * 3] = gar[0];
        treeColors[k * 3 + 1] = gar[1];
        treeColors[k * 3 + 2] = gar[2];
      }
      for (let i = fc + gc; i < totalTree; i += 1) {
        treeColors[i * 3] = rngC[0];
        treeColors[i * 3 + 1] = rngC[1];
        treeColors[i * 3 + 2] = rngC[2];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, tColB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, treeColors);

      const spPalette = activeTheme.sparkles.map(hexToRgb01);
      for (let i = 0; i < spCount; i += 1) {
        const col = spPalette[particles.sparkles.colorSlots[i] % spPalette.length];
        spColors[i * 3] = col[0];
        spColors[i * 3 + 1] = col[1];
        spColors[i * 3 + 2] = col[2];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, spColB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, spColors);
    };

    const drawParticleBatch = (count, posB, colB, sizeB, phB, alB, sfB, mvp, mv, t, maxPx) => {
      gl.uniformMatrix4fv(ptLoc.uMvp, false, mvp);
      gl.uniformMatrix4fv(ptLoc.uMv, false, mv);
      gl.uniform1f(ptLoc.uTime, t);
      gl.uniform1f(ptLoc.uVh, canvas.height);
      gl.uniform1f(ptLoc.uDpr, dpr);
      gl.uniform1f(ptLoc.uMaxPx, maxPx);
      gl.uniform1f(ptLoc.uHwMax, hwMaxPt);

      gl.bindBuffer(gl.ARRAY_BUFFER, posB);
      gl.enableVertexAttribArray(ptLoc.aPos);
      gl.vertexAttribPointer(ptLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, colB);
      gl.enableVertexAttribArray(ptLoc.aCol);
      gl.vertexAttribPointer(ptLoc.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, sizeB);
      gl.enableVertexAttribArray(ptLoc.aSize);
      gl.vertexAttribPointer(ptLoc.aSize, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, phB);
      gl.enableVertexAttribArray(ptLoc.aPhase);
      gl.vertexAttribPointer(ptLoc.aPhase, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, alB);
      gl.enableVertexAttribArray(ptLoc.aAlpha);
      gl.vertexAttribPointer(ptLoc.aAlpha, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, sfB);
      gl.enableVertexAttribArray(ptLoc.aSoft);
      gl.vertexAttribPointer(ptLoc.aSoft, 1, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.POINTS, 0, count);
    };

    resizeCanvas = () => {
      const sz = getContainerSize();
      width = sz.w;
      height = sz.h;
      const targetDpr = Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 2.5);
      const maxDim = 2400;
      const maxSide = Math.max(width * targetDpr, height * targetDpr);
      dpr = maxSide > maxDim ? Math.max(1, targetDpr * (maxDim / maxSide)) : targetDpr;
      const bw = Math.round(width * dpr);
      const bh = Math.round(height * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    syncThemeColors();
    resizeCanvas();

    const renderFrame = (now) => {
      if (destroyed) return;
      rafId = requestAnimationFrame(renderFrame);

      const t = (now - startTime) * 0.001;
      const animT = prefersReduced ? 1.2 : t;
      if (autoRotate && !dragging && !prefersReduced && Date.now() - lastInteractAt > 2000) {
        targetYaw += 0.0036;
      }
      orbitYaw += (targetYaw - orbitYaw) * 0.08;
      orbitPitch += (targetPitch - orbitPitch) * 0.08;
      camDist += (targetDist - camDist) * 0.1;

      const aspect = width / Math.max(1, height);
      const P = mat4Perspective((42 * Math.PI) / 180, aspect, 0.1, 80);
      const ey = 0.62 + Math.sin(orbitPitch) * camDist * 0.85;
      const ez = Math.cos(orbitPitch) * camDist;
      const V = mat4LookAt(0, ey, ez, 0, 0.08, 0);
      const M = mat4RotateY(orbitYaw);
      const MV_tree = mat4Multiply(V, M);
      const MVP_tree = mat4Multiply(P, MV_tree);
      const MVP_world = mat4Multiply(P, V);

      /* Pass 0: Atmospheric night sky */
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(bgLoc.aPos);
      gl.vertexAttribPointer(bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(bgLoc.uTop, skyTopRgb);
      gl.uniform3fv(bgLoc.uBot, skyBotRgb);
      gl.uniform3fv(bgLoc.uGlow, glowRgb);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(bgLoc.aPos);

      /* Pass 1: Analytical glowing particles */
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(ptProg);
      drawParticleBatch(skyCount, skPosB, skColB, skSizeB, skPhB, skAlB, skSfB, MVP_world, V, animT, 4.8);
      drawParticleBatch(totalTree, tPosB, tColB, tSizeB, tPhB, tAlB, tSfB, MVP_tree, MV_tree, animT, 7.6);

      if (snowEnabled) {
        if (!prefersReduced) {
          for (let s = 0; s < snowCount; s += 1) {
            snPos[s * 3 + 1] -= snVel[s];
            snPos[s * 3] += Math.sin(t * 0.7 + s) * 0.0022;
            if (snPos[s * 3 + 1] < -3.4) {
              snPos[s * 3 + 1] = 4.6;
              snPos[s * 3] = (Math.random() - 0.5) * 11;
            }
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, snPosB);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, snPos);
        }
        drawParticleBatch(snowCount, snPosB, snColB, snSizeB, snPhB, snAlB, snSfB, MVP_world, V, animT, 5.4);
      }

      if (burstLife > 0) {
        burstLife = Math.max(0, burstLife - 0.018);
        for (let b = 0; b < burstCount; b += 1) {
          bPos[b * 3] += bVel[b * 3];
          bPos[b * 3 + 1] += bVel[b * 3 + 1];
          bPos[b * 3 + 2] += bVel[b * 3 + 2];
          bVel[b * 3 + 1] -= 0.0008;
          bAl[b] = burstLife;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, bPosB);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, bPos);
        gl.bindBuffer(gl.ARRAY_BUFFER, bAlB);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, bAl);
        drawParticleBatch(burstCount, bPosB, bColB, bSizeB, bPhB, bAlB, bSfB, MVP_tree, MV_tree, animT, 8.8);
      }

      gl.disableVertexAttribArray(ptLoc.aPos);
      gl.disableVertexAttribArray(ptLoc.aCol);
      gl.disableVertexAttribArray(ptLoc.aSize);
      gl.disableVertexAttribArray(ptLoc.aPhase);
      gl.disableVertexAttribArray(ptLoc.aAlpha);
      gl.disableVertexAttribArray(ptLoc.aSoft);

      /* Pass 1B: Twinkling fairy bulbs */
      gl.useProgram(spkProg);
      gl.uniformMatrix4fv(spkLoc.uMvp, false, MVP_tree);
      gl.uniformMatrix4fv(spkLoc.uMv, false, MV_tree);
      gl.uniform1f(spkLoc.uTime, animT);
      gl.uniform1f(spkLoc.uVh, canvas.height);
      gl.uniform1f(spkLoc.uDpr, dpr);
      gl.uniform1f(spkLoc.uMaxPx, 10.5);
      gl.uniform1f(spkLoc.uHwMax, hwMaxPt);
      gl.bindBuffer(gl.ARRAY_BUFFER, spPosB);
      gl.enableVertexAttribArray(spkLoc.aPos);
      gl.vertexAttribPointer(spkLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, spColB);
      gl.enableVertexAttribArray(spkLoc.aCol);
      gl.vertexAttribPointer(spkLoc.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, spSizeB);
      gl.enableVertexAttribArray(spkLoc.aSize);
      gl.vertexAttribPointer(spkLoc.aSize, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, spPhB);
      gl.enableVertexAttribArray(spkLoc.aPhase);
      gl.vertexAttribPointer(spkLoc.aPhase, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, spSpdB);
      gl.enableVertexAttribArray(spkLoc.aSpeed);
      gl.vertexAttribPointer(spkLoc.aSpeed, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, spCount);
      gl.disableVertexAttribArray(spkLoc.aPos);
      gl.disableVertexAttribArray(spkLoc.aCol);
      gl.disableVertexAttribArray(spkLoc.aSize);
      gl.disableVertexAttribArray(spkLoc.aPhase);
      gl.disableVertexAttribArray(spkLoc.aSpeed);

      /* Pass 2: Analytical star topper */
      const starP = projectPoint(MVP_tree, MV_tree, 0, 2.66, 0, width, height);
      if (starP) {
        const pulse = 1 + Math.sin(animT * 2.4) * 0.04;
        const stCss = Math.min(Math.min(width, height) * 0.125, Math.max(28, (380 / Math.max(4.5, -starP.vz)) * pulse));
        gl.useProgram(starProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.enableVertexAttribArray(starLoc.aCorner);
        gl.vertexAttribPointer(starLoc.aCorner, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(starLoc.uCenter, starP.ndx, starP.ndy);
        gl.uniform2f(starLoc.uHalf, stCss / width, stCss / height);
        gl.uniform3fv(starLoc.uCol, starRgb);
        gl.uniform1f(starLoc.uTime, animT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disableVertexAttribArray(starLoc.aCorner);
      }

      /* Pass 3: Depth-sorted analytical 3D ornament baubles */
      const cy = Math.cos(orbitYaw);
      const sy = Math.sin(orbitYaw);
      const fovFac = height / (2 * Math.tan((21 * Math.PI) / 180));
      const drawList = [];

      for (let i = 0; i < ornamentNodes.length; i += 1) {
        const nd = ornamentNodes[i];
        const wz = -nd.x * sy + nd.z * cy;
        const pr = projectPoint(MVP_tree, MV_tree, nd.x, nd.y, nd.z, width, height);
        if (!pr) continue;
        const isHover = i === hoveredIdx;
        const targetSc = isHover ? 1.24 : (1 + Math.sin(animT * 2.1 + nd.phase) * 0.035);
        nd.scale += (targetSc - nd.scale) * 0.16;
        const worldSz = (0.38 - Math.max(0, nd.y) * 0.025) * nd.scale;
        const cssPx = Math.min(38, Math.max(15, (worldSz * fovFac) / Math.max(2.6, -pr.vz)));
        const depthNorm = Math.max(0, Math.min(1, (wz / nd.rHoriz + 1) * 0.5));
        drawList.push({ idx: i, nd, pr, depthNorm, isHover, cssPx });
      }
      drawList.sort((a, b) => a.pr.vz - b.pr.vz);

      screenHits = [];
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(baubleProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(baubleLoc.aCorner);
      gl.vertexAttribPointer(baubleLoc.aCorner, 2, gl.FLOAT, false, 0, 0);

      for (let i = 0; i < drawList.length; i += 1) {
        const it = drawList[i];
        gl.uniform2f(baubleLoc.uCenter, it.pr.ndx, it.pr.ndy);
        gl.uniform2f(baubleLoc.uHalf, it.cssPx / width, it.cssPx / height);
        gl.uniform3fv(baubleLoc.uCol, it.nd.colRgb);
        gl.uniform1f(baubleLoc.uAlpha, it.isHover ? 1.0 : (0.62 + 0.38 * it.depthNorm));
        gl.uniform1f(baubleLoc.uDim, it.isHover ? 1.12 : (0.76 + 0.24 * it.depthNorm));
        gl.uniform1f(baubleLoc.uHover, it.isHover ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        screenHits.push({ idx: it.idx, sx: it.pr.sx, sy: it.pr.sy, hitR: Math.max(20, it.cssPx * 0.62) });
      }
      gl.disableVertexAttribArray(baubleLoc.aCorner);
    };

    cleanupFns.push(() => {
      buffers.forEach((b) => gl.deleteBuffer(b));
      programs.forEach((p) => gl.deleteProgram(p));
    });

    rafId = requestAnimationFrame(renderFrame);
  }

  if (typeof ResizeObserver === 'function' && canvas.parentElement) {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(canvas.parentElement);
    cleanupFns.push(() => ro.disconnect());
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resizeCanvas);
    cleanupFns.push(() => window.removeEventListener('resize', resizeCanvas));
  }

  return {
    setTheme(themeOrKey) {
      activeTheme = resolveTheme(themeOrKey);
      syncThemeColors();
    },
    setSnow(enabled) {
      snowEnabled = !!enabled;
    },
    setAutoRotate(enabled) {
      autoRotate = !!enabled;
    },
    setOrnaments(list) {
      return mapOrnaments(list);
    },
    burst(slotIndex = 0) {
      triggerBurst(slotIndex);
    },
    resetCamera() {
      targetPitch = 0.14;
      targetZoom = 1;
      targetDist = BASE_DIST;
    },
    getMode() {
      return mode;
    },
    getState() {
      const renderedParticles = getRenderedParticleCount();
      return {
        mode,
        theme: activeTheme.id || 'custom',
        snow: snowEnabled,
        autoRotate,
        ornamentCount: ornamentNodes.length,
        treeParticles: particles.counts.total + particles.counts.sparkles,
        renderedParticles,
        particleCount: renderedParticles,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      while (cleanupFns.length) {
        const fn = cleanupFns.pop();
        try {
          fn();
        } catch {
          // ignore cleanup errors on detached elements
        }
      }
    },
  };
}
