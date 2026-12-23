import { buildSvgString } from './exporters';
import { quantizeImageData } from './quantize';
import { traceLabelGrid } from './tracer';
import type {
  PaletteOverride,
  QuantizedGrid,
  VectorizeOptions,
  VectorResult,
} from './types';

export * from './types';
export * from './exporters';
export * from './api';
export { quantizeImageData } from './quantize';

export interface LoadedImage {
  srcUrl: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  imageEl: HTMLImageElement;
  sourceBlob?: Blob;
}

export async function loadImageFromUrl(
  srcUrl: string,
  name: string,
  sourceBlob?: Blob
): Promise<LoadedImage> {
  let blob = sourceBlob;
  if (!blob) {
    try {
      const resp = await fetch(srcUrl);
      if (resp.ok) blob = await resp.blob();
    } catch {
      // Fall back to image element only if fetch fails
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    try {
      const resolved = new URL(srcUrl, window.location.href);
      if (
        (resolved.protocol === 'http:' || resolved.protocol === 'https:') &&
        resolved.origin !== window.location.origin
      ) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // Ignore malformed URLs and load normally
    }
    img.onload = () => {
      resolve({
        srcUrl,
        name,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        imageEl: img,
        sourceBlob: blob,
      });
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${name}`));
    img.src = srcUrl;
  });
}

export function extractScaledImageData(
  imageEl: HTMLImageElement,
  maxDimension: number
): { imageData: ImageData; width: number; height: number } {
  const nw = imageEl.naturalWidth;
  const nh = imageEl.naturalHeight;
  const scale = Math.min(1, maxDimension / Math.max(nw, nh));
  const width = Math.max(16, Math.round(nw * scale));
  const height = Math.max(16, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Unable to acquire Canvas 2D context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(imageEl, 0, 0, width, height);
  return { imageData: ctx.getImageData(0, 0, width, height), width, height };
}

/**
 * Resolves palette merges, color overrides, hidden swatches, and background removal,
 * then traces the shared-boundary Vector Graph into crisp VectorLayers + SVG.
 */
export function traceQuantizedGrid(
  grid: QuantizedGrid,
  overrides: Record<number, PaletteOverride>,
  options: VectorizeOptions,
  quantizeMs = 0
): VectorResult {
  const t0 = performance.now();
  const total = grid.width * grid.height;
  const effectiveLabels = new Int16Array(total);

  // Resolve transitive merges safely
  const resolveTarget = (id: number): number => {
    let cur = id;
    let hops = 0;
    while (overrides[cur]?.mergedInto !== undefined && hops < 16) {
      const next = overrides[cur].mergedInto!;
      if (next === cur) break;
      cur = next;
      hops++;
    }
    return cur;
  };

  const activeColorMap = new Map<
    number,
    { hex: string; originalHex: string; isBackground: boolean }
  >();

  for (const p of grid.palette) {
    const ov = overrides[p.id];
    if (ov?.mergedInto !== undefined) continue;
    if (ov?.hidden) continue;
    if (
      options.removeBackground &&
      options.bgMode === 'color' &&
      p.id === grid.detectedBgId
    ) {
      continue;
    }
    activeColorMap.set(p.id, {
      hex: ov?.hex || p.hex,
      originalHex: p.hex,
      isBackground: p.id === grid.detectedBgId,
    });
  }

  // Build effective label grid honoring merges, hidden colors, and flood/color BG removal
  for (let i = 0; i < total; i++) {
    const raw = grid.labels[i];
    if (raw < 0) {
      effectiveLabels[i] = -1;
      continue;
    }
    if (
      options.removeBackground &&
      options.bgMode === 'flood' &&
      grid.bgFloodMask[i] === 1
    ) {
      effectiveLabels[i] = -1;
      continue;
    }
    const resolved = resolveTarget(raw);
    if (!activeColorMap.has(resolved)) {
      effectiveLabels[i] = -1;
    } else {
      effectiveLabels[i] = resolved;
    }
  }

  const layers = traceLabelGrid(grid, effectiveLabels, activeColorMap, options);
  const svgString = buildSvgString(
    grid.width,
    grid.height,
    layers,
    options.preset,
    options.antiGapStroke,
    false
  );

  let shapes = 0;
  let anchors = 0;
  let segments = 0;
  for (const l of layers) {
    shapes += l.contours.length;
    anchors += l.anchorCount;
    segments += l.segmentCount;
  }

  const durationMs = Math.round(quantizeMs + (performance.now() - t0));

  return {
    width: grid.width,
    height: grid.height,
    originalWidth: grid.originalWidth,
    originalHeight: grid.originalHeight,
    palette: grid.palette,
    detectedBgId: grid.detectedBgId,
    layers,
    stats: {
      shapes,
      anchors,
      segments,
      colors: layers.length,
      durationMs,
      svgBytes: new TextEncoder().encode(svgString).length,
    },
    svgString,
  };
}

export function quantizeLoadedImage(
  loaded: LoadedImage,
  options: VectorizeOptions
): { grid: QuantizedGrid; quantizeMs: number } {
  const t0 = performance.now();
  const { imageData } = extractScaledImageData(loaded.imageEl, options.maxDimension);
  const grid = quantizeImageData(
    imageData,
    loaded.naturalWidth,
    loaded.naturalHeight,
    options.colorCount,
    options.autoColors,
    options.speckleFilter
  );
  return { grid, quantizeMs: performance.now() - t0 };
}
