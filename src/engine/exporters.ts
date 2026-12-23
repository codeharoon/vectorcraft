import { hexToRgb } from './quantize';
import type { ExportPreset, Point, VectorLayer, VectorResult } from './types';

function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Builds a clean, standards-compliant SVG string supporting Standard,
 * Strict No-Overlap (Exact), and Cutting & Engraving (Laser / Cricut) presets.
 */
export function buildSvgString(
  width: number,
  height: number,
  layers: VectorLayer[],
  preset: ExportPreset,
  antiGapStroke: number,
  pretty = false
): string {
  const nl = pretty ? '\n' : '';
  const indent = pretty ? '  ' : '';
  const pathLines: string[] = [];

  for (const layer of layers) {
    if (!layer.pathData) continue;
    if (preset === 'cutting') {
      pathLines.push(
        `${indent}<path d="${layer.pathData}" fill="none" stroke="${layer.hex}" stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd" data-color="${layer.hex}" />`
      );
    } else if (preset === 'exact' || antiGapStroke <= 0) {
      pathLines.push(
        `${indent}<path d="${layer.pathData}" fill="${layer.hex}" fill-rule="evenodd" data-color="${layer.hex}" />`
      );
    } else {
      pathLines.push(
        `${indent}<path d="${layer.pathData}" fill="${layer.hex}" stroke="${layer.hex}" stroke-width="${fmt(
          antiGapStroke
        )}" stroke-linejoin="round" fill-rule="evenodd" data-color="${layer.hex}" />`
      );
    }
  }

  return (
    `<?xml version="1.0" encoding="UTF-8"?>${nl}` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${nl}` +
    pathLines.join(nl) +
    `${nl}</svg>`
  );
}

/**
 * Samples a cubic Bezier curve into polyline vertices for DXF compatibility
 * with laser cutters, CNC routers, LightBurn, Cricut, and CAD tools.
 */
function sampleCubic(
  p0: Point,
  cp1: Point,
  cp2: Point,
  p3: Point,
  steps: number
): Point[] {
  const pts: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    pts.push({
      x:
        mt2 * mt * p0.x +
        3 * mt2 * t * cp1.x +
        3 * mt * t2 * cp2.x +
        t2 * t * p3.x,
      y:
        mt2 * mt * p0.y +
        3 * mt2 * t * cp1.y +
        3 * mt * t2 * cp2.y +
        t2 * t * p3.y,
    });
  }
  return pts;
}

/**
 * Generates an AutoCAD R2000 ASCII DXF file with color-separated layers
 * and closed LWPOLYLINE entities (Y-flipped to standard CAD orientation).
 */
export function exportDxf(result: VectorResult, curveSubdivisions = 10): Blob {
  const h = result.height;
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1015',
    '9',
    '$INSUNITS',
    '70',
    '4',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    String(result.layers.length),
  ];

  // AutoCAD basic ACI colors cycling nicely per layer
  result.layers.forEach((layer, idx) => {
    const layerName = `COLOR_${idx + 1}_${layer.hex.replace('#', '').toUpperCase()}`;
    const [r, g, b] = hexToRgb(layer.hex);
    const trueColor = (r << 16) | (g << 8) | b;
    lines.push(
      '0',
      'LAYER',
      '2',
      layerName,
      '70',
      '0',
      '62',
      String((idx % 7) + 1),
      '420',
      String(trueColor),
      '6',
      'CONTINUOUS'
    );
  });

  lines.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  result.layers.forEach((layer, idx) => {
    const layerName = `COLOR_${idx + 1}_${layer.hex.replace('#', '').toUpperCase()}`;
    for (const contour of layer.contours) {
      const verts: Point[] = [contour.start];
      let cur = contour.start;
      for (const seg of contour.segments) {
        if (seg.type === 'L') {
          verts.push(seg.to);
          cur = seg.to;
        } else {
          const chord = Math.hypot(seg.to.x - cur.x, seg.to.y - cur.y);
          const steps = Math.max(4, Math.min(20, Math.round(chord / 4) || curveSubdivisions));
          const sampled = sampleCubic(cur, seg.cp1, seg.cp2, seg.to, steps);
          for (const p of sampled) verts.push(p);
          cur = seg.to;
        }
      }
      // Remove closing duplicate if it matches start
      if (
        verts.length > 2 &&
        Math.hypot(
          verts[verts.length - 1].x - verts[0].x,
          verts[verts.length - 1].y - verts[0].y
        ) < 1e-4
      ) {
        verts.pop();
      }
      if (verts.length < 2) continue;

      lines.push(
        '0',
        'LWPOLYLINE',
        '8',
        layerName,
        '90',
        String(verts.length),
        '70',
        contour.closed ? '1' : '0'
      );
      for (const v of verts) {
        lines.push('10', v.x.toFixed(4), '20', (h - v.y).toFixed(4));
      }
    }
  });

  lines.push('0', 'ENDSEC', '0', 'EOF', '');
  return new Blob([lines.join('\r\n')], { type: 'application/dxf' });
}

/**
 * Generates a genuine resolution-independent Vector PDF 1.4 document using native
 * PDF vector drawing operators (m, l, c, h, f*, S, rg, RG) — zero raster embedding.
 */
export function exportVectorPdf(
  result: VectorResult,
  preset: ExportPreset
): Blob {
  const w = result.width;
  const h = result.height;
  const cmds: string[] = ['q', '1 J 1 j'];

  const pdfNum = (n: number) => (Math.round(n * 1000) / 1000).toString();

  for (const layer of result.layers) {
    if (layer.contours.length === 0) continue;
    const [r, g, b] = hexToRgb(layer.hex);
    const rf = (r / 255).toFixed(4);
    const gf = (g / 255).toFixed(4);
    const bf = (b / 255).toFixed(4);

    if (preset === 'cutting') {
      cmds.push(`${rf} ${gf} ${bf} RG 0.6 w`);
    } else {
      cmds.push(`${rf} ${gf} ${bf} rg`);
      if (preset === 'standard') {
        cmds.push(`${rf} ${gf} ${bf} RG 0.25 w`);
      }
    }

    for (const c of layer.contours) {
      if (c.segments.length === 0) continue;
      cmds.push(`${pdfNum(c.start.x)} ${pdfNum(h - c.start.y)} m`);
      for (const seg of c.segments) {
        if (seg.type === 'L') {
          cmds.push(`${pdfNum(seg.to.x)} ${pdfNum(h - seg.to.y)} l`);
        } else {
          cmds.push(
            `${pdfNum(seg.cp1.x)} ${pdfNum(h - seg.cp1.y)} ${pdfNum(seg.cp2.x)} ${pdfNum(
              h - seg.cp2.y
            )} ${pdfNum(seg.to.x)} ${pdfNum(h - seg.to.y)} c`
          );
        }
      }
      if (c.closed) cmds.push('h');
    }

    if (preset === 'cutting') {
      cmds.push('S');
    } else if (preset === 'standard') {
      cmds.push('B*'); // fill (even-odd) and hairline stroke
    } else {
      cmds.push('f*'); // pure even-odd fill
    }
  }
  cmds.push('Q');

  const streamContent = cmds.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfNum(w)} ${pdfNum(
      h
    )}] /Contents 4 0 R /Resources << >> >>\nendobj\n`,
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function exportVectorEps(
  result: VectorResult,
  preset: ExportPreset
): Blob {
  const w = Math.round(result.width);
  const h = Math.round(result.height);
  const pnum = (n: number) => (Math.round(n * 1000) / 1000).toString();
  const lines: string[] = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: 0 0 ${w} ${h}`,
    `%%HiResBoundingBox: 0.0 0.0 ${pnum(result.width)} ${pnum(result.height)}`,
    '%%Creator: VectorCraft Studio',
    '%%LanguageLevel: 2',
    '%%EndComments',
    'gsave',
    '1 setlinecap',
    '1 setlinejoin',
  ];

  for (const layer of result.layers) {
    if (layer.contours.length === 0) continue;
    const [r, g, b] = hexToRgb(layer.hex);
    lines.push(`${(r / 255).toFixed(4)} ${(g / 255).toFixed(4)} ${(b / 255).toFixed(4)} setrgbcolor`);
    lines.push('newpath');
    for (const c of layer.contours) {
      if (c.segments.length === 0) continue;
      lines.push(`${pnum(c.start.x)} ${pnum(result.height - c.start.y)} moveto`);
      for (const seg of c.segments) {
        if (seg.type === 'L') {
          lines.push(`${pnum(seg.to.x)} ${pnum(result.height - seg.to.y)} lineto`);
        } else {
          lines.push(
            `${pnum(seg.cp1.x)} ${pnum(result.height - seg.cp1.y)} ${pnum(seg.cp2.x)} ${pnum(
              result.height - seg.cp2.y
            )} ${pnum(seg.to.x)} ${pnum(result.height - seg.to.y)} curveto`
          );
        }
      }
      if (c.closed) lines.push('closepath');
    }
    if (preset === 'cutting') lines.push('0.6 setlinewidth stroke');
    else if (preset === 'standard') lines.push('gsave eofill grestore 0.25 setlinewidth stroke');
    else lines.push('eofill');
  }

  lines.push('grestore', 'showpage', '%%EOF', '');
  return new Blob([lines.join('\n')], { type: 'application/postscript' });
}

/**
 * Renders the vector artwork to a crisp upscaled PNG (1x, 2x, 4x)
 * with optional transparent or custom solid background.
 */
export async function exportCleanPng(
  result: VectorResult,
  scaleFactor = 2,
  bgHex: string | null = null
): Promise<Blob> {
  const outW = Math.round(result.width * scaleFactor);
  const outH = Math.round(result.height * scaleFactor);
  const svgBlob = new Blob([result.svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (bgHex) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(img, 0, 0, outW, outH);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))),
        'image/png'
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
