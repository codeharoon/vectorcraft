const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

export interface RemoveBgResult {
  width: number;
  height: number;
  detectedBgHex: string;
  removedPercent: number;
  pngDataUrl: string;
}

export interface UpscaleResult {
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  pngDataUrl: string;
}

export interface PaletteSwatch {
  id: number;
  hex: string;
  r: number;
  g: number;
  b: number;
  rgb: string;
  hsl: string;
  percentage: number;
  isBackground: boolean;
}

export interface PaletteExtractResult {
  width: number;
  height: number;
  swatches: PaletteSwatch[];
  cssVariables: string;
  swatchSvg: string;
  durationMs: number;
}

export interface SvgOptimizeResult {
  originalBytes: number;
  optimizedBytes: number;
  savingsPercent: number;
  elementCount: number;
  optimizedSvg: string;
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (body?.detail) return String(body.detail);
  } catch {
    // ignore
  }
  return `Request failed (${res.status})`;
}

export async function apiRemoveBackground(
  blob: Blob,
  filename: string,
  params: { mode: 'flood' | 'color'; tolerance: number; feather: number; bgHex?: string }
): Promise<RemoveBgResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('mode', params.mode);
  form.append('tolerance', String(params.tolerance));
  form.append('feather', String(params.feather));
  if (params.bgHex) form.append('bg_hex', params.bgHex);

  const res = await fetch(`${API_BASE}/tools/remove-background`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as RemoveBgResult;
}

export async function apiUpscaleDenoise(
  blob: Blob,
  filename: string,
  params: { scale: 2 | 4; denoise: number; sharpen: number }
): Promise<UpscaleResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('scale', String(params.scale));
  form.append('denoise', String(params.denoise));
  form.append('sharpen', String(params.sharpen));

  const res = await fetch(`${API_BASE}/tools/upscale-denoise`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as UpscaleResult;
}

export async function apiExtractPalette(
  blob: Blob,
  filename: string,
  params: { autoColors: boolean; colorCount: number }
): Promise<PaletteExtractResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('auto_colors', String(params.autoColors));
  form.append('color_count', String(params.colorCount));

  const res = await fetch(`${API_BASE}/tools/extract-palette`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as PaletteExtractResult;
}

export async function apiOptimizeSvg(params: {
  svg: string;
  precision: number;
  stripMetadata: boolean;
  stripComments: boolean;
  collapseWhitespace: boolean;
}): Promise<SvgOptimizeResult> {
  const res = await fetch(`${API_BASE}/tools/optimize-svg`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as SvgOptimizeResult;
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}
