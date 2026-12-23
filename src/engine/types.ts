export interface Point {
  x: number;
  y: number;
}

export type PathSegment =
  | { type: 'L'; to: Point }
  | { type: 'C'; cp1: Point; cp2: Point; to: Point };

export interface VectorContour {
  start: Point;
  segments: PathSegment[];
  closed: boolean;
}

export interface PaletteColor {
  id: number;
  r: number;
  g: number;
  b: number;
  hex: string;
  pixelCount: number;
  percentage: number;
  isBackground: boolean;
}

export interface PaletteOverride {
  hidden?: boolean;
  hex?: string;
  mergedInto?: number;
}

export type BgRemovalMode = 'flood' | 'color';
export type ExportPreset = 'standard' | 'exact' | 'cutting';

export interface VectorizeOptions {
  autoColors: boolean;
  colorCount: number; // 2..32
  speckleFilter: number; // 0..64 min area in pixels
  smoothing: number; // 0..100
  cornerSharpness: number; // 0..100
  pathPrecision: number; // 0..100
  removeBackground: boolean;
  bgMode: BgRemovalMode;
  maxDimension: number; // e.g. 520 or 760
  antiGapStroke: number; // 0..0.6
  preset: ExportPreset;
}

export interface VectorLayer {
  colorId: number;
  hex: string;
  originalHex: string;
  isBackground: boolean;
  contours: VectorContour[];
  pathData: string;
  anchorCount: number;
  segmentCount: number;
}

export interface QuantizedGrid {
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  labels: Int16Array; // -1 = transparent, 0..K-1 = palette index
  bgFloodMask: Uint8Array; // 1 = outer border-connected background pixel
  palette: PaletteColor[];
  detectedBgId: number;
}

export interface VectorStats {
  shapes: number;
  anchors: number;
  segments: number;
  colors: number;
  durationMs: number;
  svgBytes: number;
}

export interface VectorResult {
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  palette: PaletteColor[];
  detectedBgId: number;
  layers: VectorLayer[];
  stats: VectorStats;
  svgString: string;
}

export const DEFAULT_OPTIONS: VectorizeOptions = {
  autoColors: true,
  colorCount: 8,
  speckleFilter: 8,
  smoothing: 48,
  cornerSharpness: 58,
  pathPrecision: 68,
  removeBackground: false,
  bgMode: 'flood',
  maxDimension: 520,
  antiGapStroke: 0.3,
  preset: 'standard',
};
