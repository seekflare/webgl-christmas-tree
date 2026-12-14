export * from './layout.d.ts';

import type {
  ConeLatticePoint,
  OrnamentInput,
  TreeThemeInput,
} from './layout.d.ts';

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

export interface TreeState {
  mode: 'webgl' | 'canvas2d';
  theme: string;
  snow: boolean;
  autoRotate: boolean;
  ornamentCount: number;
  treeParticles: number;
  renderedParticles: number;
  particleCount: number;
}

export interface TreeController {
  setTheme(themeOrKey: TreeThemeInput): void;
  setSnow(enabled: boolean): void;
  setAutoRotate(enabled: boolean): void;
  setOrnaments(list: readonly OrnamentInput[]): number[];
  burst(slotIndex?: number): void;
  resetCamera(): void;
  getMode(): 'webgl' | 'canvas2d';
  getState(): TreeState;
  destroy(): void;
}

export function mountChristmasTree(canvas: HTMLCanvasElement, options?: MountTreeOptions): TreeController;
