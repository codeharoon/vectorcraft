import type { PaletteColor, QuantizedGrid } from './types';

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Perceptual redmean squared distance (fast, much better than plain Euclidean RGB)
function colorDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const wr = 2 + rMean / 256;
  const wg = 4;
  const wb = 2 + (255 - rMean) / 256;
  return wr * dr * dr + wg * dg * dg + wb * db * db;
}

/**
 * Computes a gradient magnitude map so interior flat regions can be prioritized
 * over 1px anti-aliased fringe transitions during palette extraction.
 */
function computeGradientMap(
  data: Uint8ClampedArray,
  w: number,
  h: number
): Float32Array {
  const grad = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = (row + x) * 4;
      if (data[idx + 3] < 128) {
        grad[row + x] = 999;
        continue;
      }
      const l = (row + x - 1) * 4;
      const r = (row + x + 1) * 4;
      const t = (row - w + x) * 4;
      const b = (row + w + x) * 4;
      const gx =
        Math.abs(data[r] - data[l]) +
        Math.abs(data[r + 1] - data[l + 1]) +
        Math.abs(data[r + 2] - data[l + 2]);
      const gy =
        Math.abs(data[b] - data[t]) +
        Math.abs(data[b + 1] - data[t + 1]) +
        Math.abs(data[b + 2] - data[t + 2]);
      grad[row + x] = gx + gy;
    }
  }
  return grad;
}

/**
 * Automatically detects the natural palette size by clustering low-gradient interior colors
 * into 5-bit bins and counting distinct perceptual modes.
 */
function detectOptimalColorCount(
  samplesR: Uint8Array,
  samplesG: Uint8Array,
  samplesB: Uint8Array,
  count: number
): number {
  if (count === 0) return 2;
  const binMap = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < count; i++) {
    const r = samplesR[i];
    const g = samplesG[i];
    const b = samplesB[i];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const entry = binMap.get(key);
    if (entry) {
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.n++;
    } else {
      binMap.set(key, { r, g, b, n: 1 });
    }
  }

  const bins = Array.from(binMap.values())
    .filter((b) => b.n >= Math.max(3, count * 0.0012))
    .sort((a, b) => b.n - a.n);

  const peaks: Array<{ r: number; g: number; b: number; n: number }> = [];
  const mergeThresholdSq = 48 * 48 * 3; // perceptual distance threshold for distinct flat colors

  for (const bin of bins) {
    const mr = bin.r / bin.n;
    const mg = bin.g / bin.n;
    const mb = bin.b / bin.n;
    let merged = false;
    for (const p of peaks) {
      if (colorDistSq(mr, mg, mb, p.r, p.g, p.b) < mergeThresholdSq) {
        const total = p.n + bin.n;
        p.r = (p.r * p.n + mr * bin.n) / total;
        p.g = (p.g * p.n + mg * bin.n) / total;
        p.b = (p.b * p.n + mb * bin.n) / total;
        p.n = total;
        merged = true;
        break;
      }
    }
    if (!merged) {
      peaks.push({ r: mr, g: mg, b: mb, n: bin.n });
      if (peaks.length >= 16) break;
    }
  }

  return Math.max(2, Math.min(14, peaks.length));
}

/**
 * Deterministic PRNG (Mulberry32) so k-means++ is 100% reproducible across tweaks.
 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Removes tiny disconnected pixel islands (speckles / JPEG artifacts)
 * by merging any 4-connected component smaller than minArea into its
 * longest-shared neighbor label.
 */
export function filterSpeckles(
  labels: Int16Array,
  w: number,
  h: number,
  minArea: number
): void {
  if (minArea <= 1) return;
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const component = new Int32Array(total);
  const neighborCounts = new Map<number, number>();

  for (let start = 0; start < total; start++) {
    if (visited[start]) continue;
    const label = labels[start];
    if (label < 0) {
      visited[start] = 1;
      continue;
    }

    let head = 0;
    let tail = 0;
    let compSize = 0;
    queue[tail++] = start;
    visited[start] = 1;
    neighborCounts.clear();

    while (head < tail) {
      const idx = queue[head++];
      component[compSize++] = idx;
      const x = idx % w;
      const y = (idx - x) / w;

      const check = (nIdx: number) => {
        const nl = labels[nIdx];
        if (nl === label) {
          if (!visited[nIdx]) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        } else if (nl >= 0) {
          neighborCounts.set(nl, (neighborCounts.get(nl) || 0) + 1);
        }
      };

      if (x > 0) check(idx - 1);
      if (x < w - 1) check(idx + 1);
      if (y > 0) check(idx - w);
      if (y < h - 1) check(idx + w);
    }

    if (compSize < minArea && neighborCounts.size > 0) {
      let bestLabel = label;
      let bestCount = -1;
      for (const [nl, cnt] of neighborCounts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestLabel = nl;
        }
      }
      for (let i = 0; i < compSize; i++) {
        labels[component[i]] = bestLabel;
      }
    }
  }
}

/**
 * Cleans 1px anti-aliased fringe artifacts along color transitions by snapping
 * isolated edge pixels to the most common label in their 3x3 neighborhood when
 * they don't belong to a contiguous region of at least 2 same-color 4-neighbors.
 */
function suppressEdgeHalos(
  labels: Int16Array,
  grad: Float32Array,
  w: number,
  h: number
): void {
  const copy = new Int16Array(labels);
  const counts = new Int32Array(64);
  const touched: number[] = [];

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const cur = copy[idx];
      if (cur < 0 || grad[idx] < 55) continue;

      let same4 = 0;
      if (copy[idx - 1] === cur) same4++;
      if (copy[idx + 1] === cur) same4++;
      if (copy[idx - w] === cur) same4++;
      if (copy[idx + w] === cur) same4++;

      // Only suppress thin 1px anti-aliasing fringes
      if (same4 <= 1) {
        touched.length = 0;
        let bestL = cur;
        let bestC = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const rOff = (y + dy) * w;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nl = copy[rOff + x + dx];
            if (nl >= 0 && nl < 64) {
              if (counts[nl] === 0) touched.push(nl);
              counts[nl]++;
              if (counts[nl] > bestC && nl !== cur) {
                bestC = counts[nl];
                bestL = nl;
              }
            }
          }
        }
        if (bestC >= 4) {
          labels[idx] = bestL;
        }
        for (let t = 0; t < touched.length; t++) counts[touched[t]] = 0;
      }
    }
  }
}

/**
 * Flood-fills the outer border-connected background mask for the detected background label.
 */
function buildBackgroundFloodMask(
  labels: Int16Array,
  w: number,
  h: number,
  bgLabel: number
): Uint8Array {
  const mask = new Uint8Array(w * h);
  if (bgLabel < 0) return mask;

  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const seed = (idx: number) => {
    if (!mask[idx] && labels[idx] === bgLabel) {
      mask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    seed(y * w);
    seed(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) seed(idx - 1);
    if (x < w - 1) seed(idx + 1);
    if (y > 0) seed(idx - w);
    if (y < h - 1) seed(idx + w);
  }

  return mask;
}

export function quantizeImageData(
  imageData: ImageData,
  originalWidth: number,
  originalHeight: number,
  requestedColors: number,
  autoColors: boolean,
  speckleFilter: number
): QuantizedGrid {
  const { width: w, height: h, data } = imageData;
  const total = w * h;
  const grad = computeGradientMap(data, w, h);

  // Collect interior (low-gradient) samples for crisp palette discovery
  const maxSamples = 14000;
  const stride = Math.max(1, Math.floor(total / maxSamples));
  const sR = new Uint8Array(Math.ceil(total / stride) + 1);
  const sG = new Uint8Array(sR.length);
  const sB = new Uint8Array(sR.length);
  let sampleCount = 0;

  // Pass 1: prefer low-gradient interior pixels to avoid muddy anti-aliased fringe centroids
  for (let i = 0; i < total; i += stride) {
    const off = i * 4;
    if (data[off + 3] >= 128 && grad[i] < 75) {
      sR[sampleCount] = data[off];
      sG[sampleCount] = data[off + 1];
      sB[sampleCount] = data[off + 2];
      sampleCount++;
    }
  }

  // Fallback for very noisy/photographic images with few low-gradient pixels
  if (sampleCount < 200) {
    sampleCount = 0;
    for (let i = 0; i < total; i += stride) {
      const off = i * 4;
      if (data[off + 3] >= 128) {
        sR[sampleCount] = data[off];
        sG[sampleCount] = data[off + 1];
        sB[sampleCount] = data[off + 2];
        sampleCount++;
      }
    }
  }

  const k = autoColors
    ? detectOptimalColorCount(sR, sG, sB, sampleCount)
    : Math.max(2, Math.min(32, requestedColors));

  const centroidsR = new Float64Array(k);
  const centroidsG = new Float64Array(k);
  const centroidsB = new Float64Array(k);

  if (sampleCount > 0) {
    const rng = createRng(42197 + k * 31);
    const first = Math.floor(rng() * sampleCount);
    centroidsR[0] = sR[first];
    centroidsG[0] = sG[first];
    centroidsB[0] = sB[first];

    const minDistSq = new Float64Array(sampleCount);
    minDistSq.fill(Infinity);

    // k-means++ initialization
    for (let c = 1; c < k; c++) {
      let sumDist = 0;
      const cr = centroidsR[c - 1];
      const cg = centroidsG[c - 1];
      const cb = centroidsB[c - 1];
      for (let i = 0; i < sampleCount; i++) {
        const d = colorDistSq(sR[i], sG[i], sB[i], cr, cg, cb);
        if (d < minDistSq[i]) minDistSq[i] = d;
        sumDist += minDistSq[i];
      }

      if (sumDist <= 0) {
        const pick = Math.floor(rng() * sampleCount);
        centroidsR[c] = sR[pick];
        centroidsG[c] = sG[pick];
        centroidsB[c] = sB[pick];
        continue;
      }

      let target = rng() * sumDist;
      let chosen = sampleCount - 1;
      for (let i = 0; i < sampleCount; i++) {
        target -= minDistSq[i];
        if (target <= 0) {
          chosen = i;
          break;
        }
      }
      centroidsR[c] = sR[chosen];
      centroidsG[c] = sG[chosen];
      centroidsB[c] = sB[chosen];
    }

    // Lloyd iterations
    const sumR = new Float64Array(k);
    const sumG = new Float64Array(k);
    const sumB = new Float64Array(k);
    const counts = new Int32Array(k);

    for (let iter = 0; iter < 14; iter++) {
      sumR.fill(0);
      sumG.fill(0);
      sumB.fill(0);
      counts.fill(0);

      for (let i = 0; i < sampleCount; i++) {
        const r = sR[i];
        const g = sG[i];
        const b = sB[i];
        let bestC = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const d = colorDistSq(r, g, b, centroidsR[c], centroidsG[c], centroidsB[c]);
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        sumR[bestC] += r;
        sumG[bestC] += g;
        sumB[bestC] += b;
        counts[bestC]++;
      }

      let maxShift = 0;
      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          const nr = sumR[c] / counts[c];
          const ng = sumG[c] / counts[c];
          const nb = sumB[c] / counts[c];
          const shift =
            Math.abs(nr - centroidsR[c]) +
            Math.abs(ng - centroidsG[c]) +
            Math.abs(nb - centroidsB[c]);
          if (shift > maxShift) maxShift = shift;
          centroidsR[c] = nr;
          centroidsG[c] = ng;
          centroidsB[c] = nb;
        }
      }
      if (maxShift < 0.4) break;
    }
  }

  // Assign every pixel to nearest centroid
  const labels = new Int16Array(total);
  for (let i = 0; i < total; i++) {
    const off = i * 4;
    if (data[off + 3] < 128) {
      labels[i] = -1;
      continue;
    }
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < k; c++) {
      const d = colorDistSq(r, g, b, centroidsR[c], centroidsG[c], centroidsB[c]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    labels[i] = bestC;
  }

  // Clean 1px anti-aliasing fringe halos and tiny speckles
  suppressEdgeHalos(labels, grad, w, h);
  if (speckleFilter > 1) {
    filterSpeckles(labels, w, h, speckleFilter);
  }

  // Recompute exact mean RGB & pixel count for each active label
  const finalR = new Float64Array(k);
  const finalG = new Float64Array(k);
  const finalB = new Float64Array(k);
  const pixelCounts = new Int32Array(k);
  let opaqueTotal = 0;

  for (let i = 0; i < total; i++) {
    const l = labels[i];
    if (l >= 0) {
      const off = i * 4;
      finalR[l] += data[off];
      finalG[l] += data[off + 1];
      finalB[l] += data[off + 2];
      pixelCounts[l]++;
      opaqueTotal++;
    }
  }

  // Compact active labels and sort by pixel coverage (descending)
  const activeIndices: number[] = [];
  for (let c = 0; c < k; c++) {
    if (pixelCounts[c] > 0) activeIndices.push(c);
  }
  activeIndices.sort((a, b) => pixelCounts[b] - pixelCounts[a]);

  const remap = new Int16Array(k);
  remap.fill(-1);
  activeIndices.forEach((oldIdx, newIdx) => {
    remap[oldIdx] = newIdx;
  });

  for (let i = 0; i < total; i++) {
    if (labels[i] >= 0) {
      labels[i] = remap[labels[i]];
    }
  }

  // Detect dominant border-touching background label
  const borderCounts = new Int32Array(activeIndices.length);
  let borderTotal = 0;
  for (let x = 0; x < w; x++) {
    const t = labels[x];
    const b = labels[(h - 1) * w + x];
    if (t >= 0) borderCounts[t]++;
    if (b >= 0) borderCounts[b]++;
    borderTotal += 2;
  }
  for (let y = 1; y < h - 1; y++) {
    const l = labels[y * w];
    const r = labels[y * w + (w - 1)];
    if (l >= 0) borderCounts[l]++;
    if (r >= 0) borderCounts[r]++;
    borderTotal += 2;
  }

  let detectedBgId = -1;
  let bestBorder = 0;
  for (let i = 0; i < borderCounts.length; i++) {
    if (borderCounts[i] > bestBorder) {
      bestBorder = borderCounts[i];
      detectedBgId = i;
    }
  }
  if (bestBorder < borderTotal * 0.25) {
    detectedBgId = -1;
  }

  const palette: PaletteColor[] = activeIndices.map((oldIdx, newId) => {
    const cnt = pixelCounts[oldIdx];
    const r = Math.round(finalR[oldIdx] / cnt);
    const g = Math.round(finalG[oldIdx] / cnt);
    const b = Math.round(finalB[oldIdx] / cnt);
    return {
      id: newId,
      r,
      g,
      b,
      hex: rgbToHex(r, g, b),
      pixelCount: cnt,
      percentage: opaqueTotal > 0 ? (cnt / opaqueTotal) * 100 : 0,
      isBackground: newId === detectedBgId,
    };
  });

  const bgFloodMask = buildBackgroundFloodMask(labels, w, h, detectedBgId);

  return {
    width: w,
    height: h,
    originalWidth,
    originalHeight,
    labels,
    bgFloodMask,
    palette,
    detectedBgId,
  };
}
