export type TreeThemeKey = 'evergreen' | 'snowy-night' | 'rose-berry' | 'warm-crimson';

export interface TreeTheme {
  id: string;
  name: string;
  skyTop: string;
  skyBottom: string;
  glow: string;
  foliageA: string;
  foliageB: string;
  foliageC: string;
  accentA: string;
  accentB: string;
  accentRatio: number;
  sparkles: readonly string[];
  garland: string;
  star: string;
  ring: string;
}

export type TreeThemeInput = TreeThemeKey | (Partial<TreeTheme> & { base?: TreeThemeKey });

export interface ConeLatticeOptions {
  count?: number;
  tMin?: number;
  tMax?: number;
  yBottom?: number;
  height?: number;
  baseRadius?: number;
  radiusOffset?: number;
  rippleAmplitude?: number;
  rippleCycles?: number;
  phaseOffset?: number;
  balancedTargets?: readonly number[] | null;
}

export interface ConeLatticePoint {
  index: number;
  x: number;
  y: number;
  z: number;
  t: number;
  angle: number;
  radius: number;
}

export interface OrnamentInput {
  id?: string | number;
  slot?: number;
  label?: string;
  color?: string;
  [key: string]: unknown;
}

export interface PickSlotOptions {
  lattice?: readonly ConeLatticePoint[];
  keepId?: string | number | null;
  rng?: () => number;
  minT?: number;
  maxT?: number;
}

export interface GenerateParticlesOptions {
  foliageCount?: number;
  garlandCount?: number;
  ringCount?: number;
  sparkleCount?: number;
  seed?: number;
  rng?: () => number;
}

export interface TreeParticleCloud {
  counts: {
    foliage: number;
    garland: number;
    ring: number;
    total: number;
    sparkles: number;
  };
  positions: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  alphas: Float32Array;
  softness: Float32Array;
  foliageMix: Float32Array;
  foliageAccent: Uint8Array;
  sparkles: {
    positions: Float32Array;
    sizes: Float32Array;
    phases: Float32Array;
    speeds: Float32Array;
    colorSlots: Uint8Array;
  };
}

export interface ProjectedPoint {
  ndx: number;
  ndy: number;
  sx: number;
  sy: number;
  vz: number;
  cw: number;
}

export interface MountTreeOptions {
  theme?: TreeThemeInput;
  snow?: boolean;
  autoRotate?: boolean;
  ornaments?: readonly OrnamentInput[];
  lattice?: readonly ConeLatticePoint[];
  foliageCount?: number;
  garlandCount?: number;
  ringCount?: number;
  sparkleCount?: number;
  seed?: number;
  initialYaw?: number;
  initialPitch?: number;
  enableWheelZoom?: boolean;
  preserveDrawingBuffer?: boolean;
  forceCanvas2d?: boolean;
  onOrnamentClick?: (ornament: OrnamentInput, slot: number) => void;
  onOrnamentHover?: (ornament: OrnamentInput | null, slot: number) => void;
}

export interface TreeController {
  setTheme(themeOrKey: TreeThemeInput): void;
  setSnow(enabled: boolean): void;
  setAutoRotate(enabled: boolean): void;
  setOrnaments(list: readonly OrnamentInput[]): number[];
  burst(slotIndex?: number): void;
  resetCamera(): void;
  getMode(): 'webgl' | 'canvas2d';
  getState(): {
    mode: 'webgl' | 'canvas2d';
    theme: string;
    snow: boolean;
    autoRotate: boolean;
    ornamentCount: number;
    particleCount: number;
  };
  destroy(): void;
}

export const GOLDEN_ANGLE: number;
export const DEFAULT_SLOT_COUNT: number;
export const DEFAULT_BALANCED_TARGETS: readonly number[];
export const TREE_THEMES: Readonly<Record<TreeThemeKey, Readonly<TreeTheme>>>;
export const ORNAMENT_COLORS: readonly string[];
export const DEFAULT_ORNAMENT_LATTICE: readonly ConeLatticePoint[];

export function createPrng(seed?: number): () => number;
export function hashString32(input: unknown): number;
export function hexToRgb01(hex: string): [number, number, number];
export function resolveTheme(themeOrKey?: TreeThemeInput): TreeTheme;
export function createConeLattice(options?: ConeLatticeOptions): ConeLatticePoint[];
export function resolveOrnamentSlots(
  items: readonly OrnamentInput[],
  lattice?: readonly ConeLatticePoint[],
): number[];
export function pickOrnamentSlot(
  items: readonly OrnamentInput[],
  options?: PickSlotOptions,
): number;
export function generateTreeParticles(options?: GenerateParticlesOptions): TreeParticleCloud;
export function mat4Multiply(a: Float32Array, b: Float32Array): Float32Array;
export function mat4Perspective(fovyRadians: number, aspect: number, near: number, far: number): Float32Array;
export function mat4LookAt(ex: number, ey: number, ez: number, tx: number, ty: number, tz: number): Float32Array;
export function mat4RotateY(angleRadians: number): Float32Array;
export function projectPoint(
  mvp: Float32Array,
  mv: Float32Array,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
): ProjectedPoint | null;
export function mountChristmasTree(canvas: HTMLCanvasElement, options?: MountTreeOptions): TreeController;
