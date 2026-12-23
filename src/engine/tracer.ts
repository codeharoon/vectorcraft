import type {
  PathSegment,
  Point,
  QuantizedGrid,
  VectorContour,
  VectorizeOptions,
  VectorLayer,
} from './types';

function distSq(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalize(x: number, y: number): Point {
  const len = Math.hypot(x, y);
  if (len < 1e-9) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(p: Point, s: number): Point {
  return { x: p.x * s, y: p.y * s };
}

function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y;
}

/**
 * Constrained staircase fairing: smooths 1px grid staircases while clamping
 * every point within maxDisp of its original pixel corner so shapes stay true.
 */
function smoothStaircase(
  raw: Point[],
  closed: boolean,
  iterations: number,
  maxDisp: number
): Point[] {
  const n = raw.length;
  if (iterations <= 0 || n < 3) return raw.map((p) => ({ x: p.x, y: p.y }));

  let cur = raw.map((p) => ({ x: p.x, y: p.y }));
  let next = raw.map((p) => ({ x: p.x, y: p.y }));

  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) {
        next[i].x = cur[i].x;
        next[i].y = cur[i].y;
        continue;
      }
      const prev = cur[(i - 1 + n) % n];
      const curr = cur[i];
      const succ = cur[(i + 1) % n];

      // Preserve crisp 90-degree corners that have long straight arms
      let nx = 0.25 * prev.x + 0.5 * curr.x + 0.25 * succ.x;
      let ny = 0.25 * prev.y + 0.5 * curr.y + 0.25 * succ.y;

      const ox = raw[i].x;
      const oy = raw[i].y;
      const dx = nx - ox;
      const dy = ny - oy;
      const d = Math.hypot(dx, dy);
      if (d > maxDisp) {
        nx = ox + (dx / d) * maxDisp;
        ny = oy + (dy / d) * maxDisp;
      }
      next[i].x = nx;
      next[i].y = ny;
    }
    const tmp = cur;
    cur = next;
    next = tmp;
  }

  return cur;
}

/**
 * Ramer-Douglas-Peucker polyline simplification.
 */
function rdpOpen(points: Point[], eps: number): Point[] {
  const n = points.length;
  if (n <= 2 || eps <= 0) return points;

  const epsSq = eps * eps;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;

  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    if (last - first <= 1) continue;

    const a = points[first];
    const b = points[last];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLenSq = abx * abx + aby * aby;

    let maxD = -1;
    let maxIdx = -1;

    for (let i = first + 1; i < last; i++) {
      const p = points[i];
      let dSq: number;
      if (abLenSq < 1e-12) {
        dSq = distSq(p, a);
      } else {
        const t = Math.max(
          0,
          Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / abLenSq)
        );
        const px = a.x + t * abx;
        const py = a.y + t * aby;
        const dx = p.x - px;
        const dy = p.y - py;
        dSq = dx * dx + dy * dy;
      }
      if (dSq > maxD) {
        maxD = dSq;
        maxIdx = i;
      }
    }

    if (maxD > epsSq && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([first, maxIdx], [maxIdx, last]);
    }
  }

  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

/**
 * Evaluates cubic Bezier at parameter t in [0, 1].
 */
function evalCubic(p0: Point, cp1: Point, cp2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const a = mt2 * mt;
  const b = 3 * mt2 * t;
  const c = 3 * mt * t2;
  const d = t2 * t;
  return {
    x: a * p0.x + b * cp1.x + c * cp2.x + d * p3.x,
    y: a * p0.y + b * cp1.y + c * cp2.y + d * p3.y,
  };
}

function evalCubicDeriv(p0: Point, cp1: Point, cp2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x:
      3 * mt * mt * (cp1.x - p0.x) +
      6 * mt * t * (cp2.x - cp1.x) +
      3 * t * t * (p3.x - cp2.x),
    y:
      3 * mt * mt * (cp1.y - p0.y) +
      6 * mt * t * (cp2.y - cp1.y) +
      3 * t * t * (p3.y - cp2.y),
  };
}

function evalCubicSecondDeriv(
  p0: Point,
  cp1: Point,
  cp2: Point,
  p3: Point,
  t: number
): Point {
  const mt = 1 - t;
  return {
    x: 6 * mt * (cp2.x - 2 * cp1.x + p0.x) + 6 * t * (p3.x - 2 * cp2.x + cp1.x),
    y: 6 * mt * (cp2.y - 2 * cp1.y + p0.y) + 6 * t * (p3.y - 2 * cp2.y + cp1.y),
  };
}

/**
 * Philip Schneider's Graphics Gems least-squares cubic Bezier fitter.
 * Fits smooth sub-polylines with minimal anchor points and high accuracy.
 */
function generateBezier(
  pts: Point[],
  first: number,
  last: number,
  u: number[],
  tHat1: Point,
  tHat2: Point
): [Point, Point, Point, Point] {
  const p0 = pts[first];
  const p3 = pts[last];
  const n = last - first + 1;

  let c00 = 0;
  let c01 = 0;
  let c11 = 0;
  let x0 = 0;
  let x1 = 0;

  for (let i = 0; i < n; i++) {
    const t = u[i];
    const mt = 1 - t;
    const b0 = mt * mt * mt;
    const b1 = 3 * mt * mt * t;
    const b2 = 3 * mt * t * t;
    const b3 = t * t * t;

    const a1x = tHat1.x * b1;
    const a1y = tHat1.y * b1;
    const a2x = tHat2.x * b2;
    const a2y = tHat2.y * b2;

    c00 += a1x * a1x + a1y * a1y;
    c01 += a1x * a2x + a1y * a2y;
    c11 += a2x * a2x + a2y * a2y;

    const tmpX = pts[first + i].x - (p0.x * (b0 + b1) + p3.x * (b2 + b3));
    const tmpY = pts[first + i].y - (p0.y * (b0 + b1) + p3.y * (b2 + b3));

    x0 += a1x * tmpX + a1y * tmpY;
    x1 += a2x * tmpX + a2y * tmpY;
  }

  const detC0C1 = c00 * c11 - c01 * c01;
  const detC0X = c00 * x1 - c01 * x0;
  const detXC1 = x0 * c11 - x1 * c01;

  const alphaL = Math.abs(detC0C1) < 1e-9 ? 0 : detXC1 / detC0C1;
  const alphaR = Math.abs(detC0C1) < 1e-9 ? 0 : detC0X / detC0C1;

  const segLength = dist(p0, p3);
  const eps = 1e-6 * segLength;

  if (alphaL < eps || alphaR < eps || alphaL > segLength * 1.4 || alphaR > segLength * 1.4) {
    const d3 = segLength / 3;
    return [p0, add(p0, scale(tHat1, d3)), add(p3, scale(tHat2, d3)), p3];
  }

  return [p0, add(p0, scale(tHat1, alphaL)), add(p3, scale(tHat2, alphaR)), p3];
}

function computeChordLengthParams(pts: Point[], first: number, last: number): number[] {
  const n = last - first + 1;
  const u = new Array<number>(n);
  u[0] = 0;
  for (let i = 1; i < n; i++) {
    u[i] = u[i - 1] + dist(pts[first + i], pts[first + i - 1]);
  }
  const total = u[n - 1];
  if (total > 1e-9) {
    for (let i = 1; i < n; i++) u[i] /= total;
  }
  u[n - 1] = 1;
  return u;
}

function reparameterize(
  pts: Point[],
  first: number,
  last: number,
  u: number[],
  bez: [Point, Point, Point, Point]
): number[] {
  const n = last - first + 1;
  const uPrime = new Array<number>(n);
  uPrime[0] = 0;
  uPrime[n - 1] = 1;
  for (let i = 1; i < n - 1; i++) {
    const q = evalCubic(bez[0], bez[1], bez[2], bez[3], u[i]);
    const q1 = evalCubicDeriv(bez[0], bez[1], bez[2], bez[3], u[i]);
    const q2 = evalCubicSecondDeriv(bez[0], bez[1], bez[2], bez[3], u[i]);
    const dx = q.x - pts[first + i].x;
    const dy = q.y - pts[first + i].y;
    const num = dx * q1.x + dy * q1.y;
    const den = q1.x * q1.x + q1.y * q1.y + dx * q2.x + dy * q2.y;
    let nextU = Math.abs(den) < 1e-9 ? u[i] : u[i] - num / den;
    if (nextU < 0) nextU = 0;
    if (nextU > 1) nextU = 1;
    uPrime[i] = nextU;
  }
  return uPrime;
}

function computeMaxError(
  pts: Point[],
  first: number,
  last: number,
  bez: [Point, Point, Point, Point],
  u: number[]
): { maxDistSq: number; splitPoint: number } {
  let maxDistSq = 0;
  let splitPoint = Math.floor((last - first + 1) / 2) + first;
  for (let i = first + 1; i < last; i++) {
    const p = evalCubic(bez[0], bez[1], bez[2], bez[3], u[i - first]);
    const d = distSq(p, pts[i]);
    if (d >= maxDistSq) {
      maxDistSq = d;
      splitPoint = i;
    }
  }
  return { maxDistSq, splitPoint };
}

function fitCubicRecursive(
  pts: Point[],
  first: number,
  last: number,
  tHat1: Point,
  tHat2: Point,
  errorSq: number,
  out: PathSegment[],
  depth: number
): void {
  const n = last - first + 1;
  if (n === 2) {
    out.push({ type: 'L', to: pts[last] });
    return;
  }

  // If the entire span is nearly collinear, prefer a clean straight line
  const a = pts[first];
  const b = pts[last];
  const ab = sub(b, a);
  const abLenSq = ab.x * ab.x + ab.y * ab.y;
  if (abLenSq > 1e-9) {
    let maxLineErr = 0;
    for (let i = first + 1; i < last; i++) {
      const t = Math.max(
        0,
        Math.min(1, ((pts[i].x - a.x) * ab.x + (pts[i].y - a.y) * ab.y) / abLenSq)
      );
      const px = a.x + t * ab.x;
      const py = a.y + t * ab.y;
      const dx = pts[i].x - px;
      const dy = pts[i].y - py;
      const d = dx * dx + dy * dy;
      if (d > maxLineErr) maxLineErr = d;
    }
    if (maxLineErr <= errorSq * 0.45) {
      out.push({ type: 'L', to: b });
      return;
    }
  }

  let u = computeChordLengthParams(pts, first, last);
  let bez = generateBezier(pts, first, last, u, tHat1, tHat2);
  let { maxDistSq, splitPoint } = computeMaxError(pts, first, last, bez, u);

  if (maxDistSq <= errorSq || depth >= 10) {
    out.push({ type: 'C', cp1: bez[1], cp2: bez[2], to: bez[3] });
    return;
  }

  if (maxDistSq < errorSq * 4) {
    for (let iter = 0; iter < 3; iter++) {
      u = reparameterize(pts, first, last, u, bez);
      bez = generateBezier(pts, first, last, u, tHat1, tHat2);
      const res = computeMaxError(pts, first, last, bez, u);
      maxDistSq = res.maxDistSq;
      splitPoint = res.splitPoint;
      if (maxDistSq <= errorSq) {
        out.push({ type: 'C', cp1: bez[1], cp2: bez[2], to: bez[3] });
        return;
      }
    }
  }

  // Split at point of max error with smooth shared tangent
  const safeSplit = Math.max(first + 1, Math.min(last - 1, splitPoint));
  const v1 = sub(pts[safeSplit - 1], pts[safeSplit]);
  const v2 = sub(pts[safeSplit], pts[safeSplit + 1]);
  const tCenter = normalize((v1.x + v2.x) * 0.5, (v1.y + v2.y) * 0.5);
  const tCenterNeg = { x: -tCenter.x, y: -tCenter.y };

  fitCubicRecursive(pts, first, safeSplit, tHat1, tCenter, errorSq, out, depth + 1);
  fitCubicRecursive(pts, safeSplit, last, tCenterNeg, tHat2, errorSq, out, depth + 1);
}

function fitSpan(
  span: Point[],
  errorSq: number,
  allStraight: boolean,
  out: PathSegment[]
): void {
  if (span.length < 2) return;
  if (span.length === 2 || allStraight) {
    for (let i = 1; i < span.length; i++) {
      out.push({ type: 'L', to: span[i] });
    }
    return;
  }

  // Estimate end tangents using lookahead for stability
  const t1Vec = sub(span[1], span[0]);
  const tHat1 = normalize(t1Vec.x, t1Vec.y);
  const n = span.length;
  const t2Vec = sub(span[n - 2], span[n - 1]);
  const tHat2 = normalize(t2Vec.x, t2Vec.y);

  fitCubicRecursive(span, 0, n - 1, tHat1, tHat2, errorSq, out, 0);
}

/**
 * Fits a raw grid chain (open or closed) into clean sharp lines and smooth cubic Beziers.
 */
function fitChainToSegments(
  rawPoints: Point[],
  closed: boolean,
  options: VectorizeOptions
): { start: Point; segments: PathSegment[] } {
  const smoothFactor = options.smoothing / 100; // 0..1
  const precisionFactor = options.pathPrecision / 100; // 0..1
  const cornerFactor = options.cornerSharpness / 100; // 0..1

  const smoothIters = Math.round(1 + smoothFactor * 4);
  const maxDisp = 0.22 + smoothFactor * 0.26;
  const faired = smoothStaircase(rawPoints, closed, smoothIters, maxDisp);

  // RDP simplification epsilon: high precision -> tight tolerance (0.35px), low -> 2.1px
  const rdpEps = 0.32 + (1 - precisionFactor) * 1.45 + smoothFactor * 0.35;

  // Bezier fit error squared
  const bezError = 0.45 + (1 - precisionFactor) * 1.85 + smoothFactor * 0.65;
  const bezErrorSq = bezError * bezError;

  // Corner angle threshold in radians:
  // high cornerSharpness (100) -> sharp corners detected even at shallow 28 deg turns
  // low cornerSharpness (0) -> only very sharp 135 deg turns break smoothness
  const cornerAngleDeg = 132 - cornerFactor * 96; // 132° down to 36°
  const cornerCosThreshold = Math.cos((cornerAngleDeg * Math.PI) / 180);
  const allStraight = options.cornerSharpness >= 98;

  if (closed) {
    // Rotate closed loop to start at the sharpest corner (or farthest point from index 0)
    const n = faired.length;
    if (n < 3) {
      return { start: faired[0], segments: [] };
    }
    let bestStart = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < n; i++) {
      const prev = faired[(i - 1 + n) % n];
      const curr = faired[i];
      const next = faired[(i + 1) % n];
      const u = normalize(curr.x - prev.x, curr.y - prev.y);
      const v = normalize(next.x - curr.x, next.y - curr.y);
      const turn = 1 - dot(u, v); // 0 = straight, 2 = U-turn
      if (turn > bestScore) {
        bestScore = turn;
        bestStart = i;
      }
    }

    const rotated: Point[] = [];
    for (let i = 0; i < n; i++) {
      rotated.push(faired[(bestStart + i) % n]);
    }
    rotated.push(rotated[0]);

    // Simplify in two halves so closed loop never collapses to 2 points
    const mid = Math.floor(n / 2);
    const leftSimp = rdpOpen(rotated.slice(0, mid + 1), rdpEps);
    const rightSimp = rdpOpen(rotated.slice(mid), rdpEps);
    const simplified = leftSimp.concat(rightSimp.slice(1)); // starts & ends at rotated[0]

    const m = simplified.length - 1; // unique vertices count
    if (m < 3) {
      return {
        start: simplified[0],
        segments: simplified.slice(1).map((p) => ({ type: 'L', to: p })),
      };
    }

    // Detect sharp corners among the m unique vertices
    const corners: number[] = [];
    for (let i = 0; i < m; i++) {
      const prev = simplified[(i - 1 + m) % m];
      const curr = simplified[i];
      const next = simplified[(i + 1) % m];
      const vIn = normalize(curr.x - prev.x, curr.y - prev.y);
      const vOut = normalize(next.x - curr.x, next.y - curr.y);
      const cosAngle = dot(vIn, vOut);
      // Turning angle > threshold means cos(turn) < cos(threshold)
      if (cosAngle < cornerCosThreshold) {
        corners.push(i);
      }
    }

    const segments: PathSegment[] = [];
    if (corners.length === 0 && !allStraight) {
      // Smooth closed shape (like a circle or ellipse): split into 2 smooth halves with periodic tangents
      const half = Math.floor(m / 2);
      const spanA = simplified.slice(0, half + 1);
      const spanB = simplified.slice(half);
      const tan0 = normalize(
        simplified[1].x - simplified[m - 1].x,
        simplified[1].y - simplified[m - 1].y
      );
      const tanHalf = normalize(
        simplified[half + 1].x - simplified[half - 1].x,
        simplified[half + 1].y - simplified[half - 1].y
      );
      fitCubicRecursive(
        spanA,
        0,
        spanA.length - 1,
        tan0,
        { x: -tanHalf.x, y: -tanHalf.y },
        bezErrorSq,
        segments,
        0
      );
      fitCubicRecursive(
        spanB,
        0,
        spanB.length - 1,
        tanHalf,
        { x: -tan0.x, y: -tan0.y },
        bezErrorSq,
        segments,
        0
      );
      return { start: simplified[0], segments };
    }

    // Split along sharp corners
    if (corners.length === 0) corners.push(0);
    const startIdx = corners[0];
    for (let c = 0; c < corners.length; c++) {
      const aIdx = corners[c];
      const bIdx = corners[(c + 1) % corners.length];
      const span: Point[] = [];
      let idx = aIdx;
      span.push(simplified[idx]);
      do {
        idx = (idx + 1) % m;
        span.push(simplified[idx]);
      } while (idx !== bIdx);
      fitSpan(span, bezErrorSq, allStraight, segments);
    }

    return { start: simplified[startIdx], segments };
  }

  // Open chain between two junction vertices (endpoints stay pinned!)
  const simplified = rdpOpen(faired, rdpEps);
  const m = simplified.length;
  if (m <= 2) {
    return {
      start: simplified[0],
      segments: m === 2 ? [{ type: 'L', to: simplified[1] }] : [],
    };
  }

  const cornerIndices: number[] = [0];
  for (let i = 1; i < m - 1; i++) {
    const vIn = normalize(
      simplified[i].x - simplified[i - 1].x,
      simplified[i].y - simplified[i - 1].y
    );
    const vOut = normalize(
      simplified[i + 1].x - simplified[i].x,
      simplified[i + 1].y - simplified[i].y
    );
    if (dot(vIn, vOut) < cornerCosThreshold) {
      cornerIndices.push(i);
    }
  }
  cornerIndices.push(m - 1);

  const segments: PathSegment[] = [];
  for (let c = 0; c < cornerIndices.length - 1; c++) {
    const span = simplified.slice(cornerIndices[c], cornerIndices[c + 1] + 1);
    fitSpan(span, bezErrorSq, allStraight, segments);
  }

  return { start: simplified[0], segments };
}

function reverseFittedChain(
  start: Point,
  segments: PathSegment[]
): { start: Point; segments: PathSegment[] } {
  if (segments.length === 0) return { start, segments: [] };
  const reversed: PathSegment[] = [];
  const ptsBefore: Point[] = [start];
  for (let i = 0; i < segments.length - 1; i++) {
    ptsBefore.push(segments[i].to);
  }
  const newStart = segments[segments.length - 1].to;

  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    const target = ptsBefore[i];
    if (seg.type === 'L') {
      reversed.push({ type: 'L', to: target });
    } else {
      reversed.push({
        type: 'C',
        cp1: seg.cp2,
        cp2: seg.cp1,
        to: target,
      });
    }
  }

  return { start: newStart, segments: reversed };
}

function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, '');
}

export function contoursToPathData(contours: VectorContour[]): string {
  const parts: string[] = [];
  for (const c of contours) {
    if (c.segments.length === 0) continue;
    parts.push(`M${fmt(c.start.x)} ${fmt(c.start.y)}`);
    for (const seg of c.segments) {
      if (seg.type === 'L') {
        parts.push(`L${fmt(seg.to.x)} ${fmt(seg.to.y)}`);
      } else {
        parts.push(
          `C${fmt(seg.cp1.x)} ${fmt(seg.cp1.y)} ${fmt(seg.cp2.x)} ${fmt(seg.cp2.y)} ${fmt(
            seg.to.x
          )} ${fmt(seg.to.y)}`
        );
      }
    }
    if (c.closed) parts.push('Z');
  }
  return parts.join(' ');
}

interface RawChain {
  points: Point[];
  closed: boolean;
  startVert: number;
  endVert: number;
  startDir: number; // 0:E, 1:S, 2:W, 3:N
  endDir: number; // direction of last step arriving at endVert
  labelPos: number; // label on RIGHT of forward direction
  labelNeg: number; // label on LEFT of forward direction
}

interface OrientedChainEdge {
  chainIdx: number;
  forward: boolean;
  fromVert: number;
  toVert: number;
  outDir: number;
  inDir: number;
  used: boolean;
}

function stepDir(fromVert: number, toVert: number, stride: number): number {
  const diff = toVert - fromVert;
  if (diff === 1) return 0; // East
  if (diff === stride) return 1; // South
  if (diff === -1) return 2; // West
  return 3; // North
}

/**
 * Extracts a shared-boundary topological Vector Graph from the quantized label grid,
 * fits every shared edge ONCE, and assembles gap-free closed contours per color layer.
 */
export function traceLabelGrid(
  grid: QuantizedGrid,
  effectiveLabels: Int16Array,
  activeColorMap: Map<number, { hex: string; originalHex: string; isBackground: boolean }>,
  options: VectorizeOptions
): VectorLayer[] {
  const w = grid.width;
  const h = grid.height;
  const vStride = w + 1;
  const numVerts = (w + 1) * (h + 1);

  const labelAt = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    return effectiveLabels[y * w + x];
  };

  // Undirected boundary edges stored in parallel arrays for zero-GC speed
  const edgeU: number[] = [];
  const edgeV: number[] = [];
  const edgeLPos: number[] = []; // label on RIGHT of u -> v
  const edgeLNeg: number[] = []; // label on LEFT of u -> v

  const vertDeg = new Uint8Array(numVerts);
  const vertEdges = new Int32Array(numVerts * 4);

  const addEdge = (u: number, v: number, lPos: number, lNeg: number) => {
    const eIdx = edgeU.length;
    edgeU.push(u);
    edgeV.push(v);
    edgeLPos.push(lPos);
    edgeLNeg.push(lNeg);

    vertEdges[u * 4 + vertDeg[u]++] = eIdx;
    vertEdges[v * 4 + vertDeg[v]++] = eIdx;
  };

  // Horizontal cracks: (x, y) -> (x+1, y); RIGHT is below (x, y), LEFT is above (x, y-1)
  for (let y = 0; y <= h; y++) {
    const vRow = y * vStride;
    for (let x = 0; x < w; x++) {
      const above = labelAt(x, y - 1);
      const below = labelAt(x, y);
      if (above !== below) {
        addEdge(vRow + x, vRow + x + 1, below, above);
      }
    }
  }

  // Vertical cracks: (x, y) -> (x, y+1); RIGHT is left-pixel (x-1, y), LEFT is right-pixel (x, y)
  for (let y = 0; y < h; y++) {
    const vRow = y * vStride;
    for (let x = 0; x <= w; x++) {
      const left = labelAt(x - 1, y);
      const right = labelAt(x, y);
      if (left !== right) {
        addEdge(vRow + x, vRow + vStride + x, left, right);
      }
    }
  }

  const numEdges = edgeU.length;
  const edgeVisited = new Uint8Array(numEdges);
  const chains: RawChain[] = [];

  const vertToPoint = (vId: number): Point => {
    const gx = vId % vStride;
    const gy = (vId - gx) / vStride;
    return { x: gx, y: gy };
  };

  const traceFrom = (startVert: number, firstEdge: number, isClosed: boolean) => {
    const pts: Point[] = [vertToPoint(startVert)];
    let curVert = startVert;
    let curEdge = firstEdge;

    // Determine initial orientation along firstEdge
    const u0 = edgeU[curEdge];
    const v0 = edgeV[curEdge];
    const forward0 = u0 === curVert;
    const labelPos = forward0 ? edgeLPos[curEdge] : edgeLNeg[curEdge];
    const labelNeg = forward0 ? edgeLNeg[curEdge] : edgeLPos[curEdge];
    let nextVert = forward0 ? v0 : u0;
    const startDir = stepDir(curVert, nextVert, vStride);
    let lastDir = startDir;

    edgeVisited[curEdge] = 1;
    pts.push(vertToPoint(nextVert));
    curVert = nextVert;

    while (true) {
      if (isClosed) {
        if (curVert === startVert) break;
      } else {
        if (vertDeg[curVert] !== 2) break;
      }

      // Find the other incident edge at curVert (deg === 2)
      const base = curVert * 4;
      const eA = vertEdges[base];
      const eB = vertEdges[base + 1];
      const nextEdge = eA === curEdge ? eB : eA;
      if (edgeVisited[nextEdge]) break;

      edgeVisited[nextEdge] = 1;
      const nu = edgeU[nextEdge];
      const nv = edgeV[nextEdge];
      nextVert = nu === curVert ? nv : nu;
      lastDir = stepDir(curVert, nextVert, vStride);
      curEdge = nextEdge;
      curVert = nextVert;
      if (!(isClosed && curVert === startVert)) {
        pts.push(vertToPoint(curVert));
      }
    }

    chains.push({
      points: pts,
      closed: isClosed,
      startVert,
      endVert: curVert,
      startDir,
      endDir: lastDir,
      labelPos,
      labelNeg,
    });
  };

  // Pass 1: Trace all open chains starting at junction vertices (deg !== 2)
  for (let vId = 0; vId < numVerts; vId++) {
    const deg = vertDeg[vId];
    if (deg === 0 || deg === 2) continue;
    const base = vId * 4;
    for (let k = 0; k < deg; k++) {
      const eIdx = vertEdges[base + k];
      if (!edgeVisited[eIdx]) {
        traceFrom(vId, eIdx, false);
      }
    }
  }

  // Pass 2: Trace remaining pure closed loops (every vertex has deg === 2)
  for (let eIdx = 0; eIdx < numEdges; eIdx++) {
    if (!edgeVisited[eIdx]) {
      traceFrom(edgeU[eIdx], eIdx, true);
    }
  }

  // Fit every shared chain ONCE so adjacent colors share exact curves
  const fittedForward = chains.map((ch) =>
    fitChainToSegments(ch.points, ch.closed, options)
  );

  // Assemble contours per active color label
  const contoursByLabel = new Map<number, VectorContour[]>();
  const openEdgesByLabel = new Map<number, Map<number, OrientedChainEdge[]>>();

  const addContour = (label: number, contour: VectorContour) => {
    let list = contoursByLabel.get(label);
    if (!list) {
      list = [];
      contoursByLabel.set(label, list);
    }
    list.push(contour);
  };

  const addOpenEdge = (label: number, ce: OrientedChainEdge) => {
    let vMap = openEdgesByLabel.get(label);
    if (!vMap) {
      vMap = new Map();
      openEdgesByLabel.set(label, vMap);
    }
    let list = vMap.get(ce.fromVert);
    if (!list) {
      list = [];
      vMap.set(ce.fromVert, list);
    }
    list.push(ce);
  };

  for (let cIdx = 0; cIdx < chains.length; cIdx++) {
    const ch = chains[cIdx];
    const fit = fittedForward[cIdx];
    if (ch.closed) {
      if (ch.labelPos >= 0 && activeColorMap.has(ch.labelPos)) {
        addContour(ch.labelPos, {
          start: fit.start,
          segments: fit.segments,
          closed: true,
        });
      }
      if (ch.labelNeg >= 0 && activeColorMap.has(ch.labelNeg)) {
        const rev = reverseFittedChain(fit.start, fit.segments);
        addContour(ch.labelNeg, {
          start: rev.start,
          segments: rev.segments,
          closed: true,
        });
      }
    } else {
      if (ch.labelPos >= 0 && activeColorMap.has(ch.labelPos)) {
        addOpenEdge(ch.labelPos, {
          chainIdx: cIdx,
          forward: true,
          fromVert: ch.startVert,
          toVert: ch.endVert,
          outDir: ch.startDir,
          inDir: ch.endDir,
          used: false,
        });
      }
      if (ch.labelNeg >= 0 && activeColorMap.has(ch.labelNeg)) {
        addOpenEdge(ch.labelNeg, {
          chainIdx: cIdx,
          forward: false,
          fromVert: ch.endVert,
          toVert: ch.startVert,
          outDir: (ch.endDir + 2) % 4,
          inDir: (ch.startDir + 2) % 4,
          used: false,
        });
      }
    }
  }

  // Walk Eulerian cycles of open chains for each label using rightmost-turn priority
  for (const [label, vMap] of openEdgesByLabel.entries()) {
    for (const edgeList of vMap.values()) {
      for (const startEdge of edgeList) {
        if (startEdge.used) continue;

        const cycleSegments: PathSegment[] = [];
        let cycleStart: Point | null = null;
        let cur: OrientedChainEdge | null = startEdge;
        let safety = 0;

        while (cur && !cur.used && safety < 200000) {
          safety++;
          cur.used = true;
          const fit = fittedForward[cur.chainIdx];
          const oriented = cur.forward
            ? fit
            : reverseFittedChain(fit.start, fit.segments);

          if (!cycleStart) cycleStart = oriented.start;
          for (let i = 0; i < oriented.segments.length; i++) {
            cycleSegments.push(oriented.segments[i]);
          }

          if (cur.toVert === startEdge.fromVert) {
            // Check if startEdge is the immediate rightmost turn closing this simple cycle
            const candidates = vMap.get(cur.toVert);
            const hasMoreUnused = candidates?.some((c) => !c.used) ?? false;
            if (!hasMoreUnused) break;
            // Even when 4-way saddle has 2 cycles sharing startEdge.fromVert,
            // close if rightmost turn leads back to startEdge.outDir
            const pref0 = (cur.inDir + 1) % 4;
            if (startEdge.outDir === pref0) break;
          }

          const candidates = vMap.get(cur.toVert);
          if (!candidates || candidates.length === 0) break;

          // Rightmost turn priority: right, straight, left, back
          const prefs = [
            (cur.inDir + 1) % 4,
            cur.inDir,
            (cur.inDir + 3) % 4,
            (cur.inDir + 2) % 4,
          ];
          let nextEdge: OrientedChainEdge | null = null;
          for (const prefDir of prefs) {
            for (const cand of candidates) {
              if (!cand.used && cand.outDir === prefDir) {
                nextEdge = cand;
                break;
              }
            }
            if (nextEdge) break;
          }
          cur = nextEdge;
        }

        if (cycleStart && cycleSegments.length > 0) {
          addContour(label, {
            start: cycleStart,
            segments: cycleSegments,
            closed: true,
          });
        }
      }
    }
  }

  // Build final VectorLayer list ordered with background first, then largest to smallest
  const layers: VectorLayer[] = [];
  for (const [colorId, meta] of activeColorMap.entries()) {
    const contours = contoursByLabel.get(colorId);
    if (!contours || contours.length === 0) continue;

    let segmentCount = 0;
    for (const c of contours) segmentCount += c.segments.length;
    const anchorCount = segmentCount; // closed contours have 1 anchor per segment

    layers.push({
      colorId,
      hex: meta.hex,
      originalHex: meta.originalHex,
      isBackground: meta.isBackground,
      contours,
      pathData: contoursToPathData(contours),
      anchorCount,
      segmentCount,
    });
  }

  // Background layer painted first, then foreground layers
  layers.sort((a, b) => {
    if (a.isBackground !== b.isBackground) return a.isBackground ? -1 : 1;
    return a.colorId - b.colorId;
  });

  return layers;
}
