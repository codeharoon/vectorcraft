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

export interface BinaryTraceResult {
  width: number;
  height: number;
  shapes: number;
  anchors: number;
  svgString: string;
  pngDataUrl: string;
  durationMs: number;
}

export interface HalftoneResult {
  width: number;
  height: number;
  dotCount: number;
  svgBytes: number;
  svgString: string;
  durationMs: number;
}

export interface FaviconPreviewResult {
  previews: Record<string, string>;
  htmlSnippet: string;
  includedFiles: string[];
}

export async function apiSignatureToVector(
  blob: Blob,
  filename: string,
  params: { thresholdOffset: number; inkHex: string; smoothness: number; cropTight: boolean }
): Promise<BinaryTraceResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('threshold_offset', String(params.thresholdOffset));
  form.append('ink_hex', params.inkHex);
  form.append('smoothness', String(params.smoothness));
  form.append('crop_tight', String(params.cropTight));

  const res = await fetch(`${API_BASE}/tools/signature-vectorize`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as BinaryTraceResult;
}

export async function apiPhotoToLineArt(
  blob: Blob,
  filename: string,
  params: { mode: 'sketch' | 'stencil'; detail: number; lineWeight: number; invert: boolean; inkHex: string }
): Promise<BinaryTraceResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('mode', params.mode);
  form.append('detail', String(params.detail));
  form.append('line_weight', String(params.lineWeight));
  form.append('invert', String(params.invert));
  form.append('ink_hex', params.inkHex);

  const res = await fetch(`${API_BASE}/tools/line-art`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as BinaryTraceResult;
}

export async function apiGenerateHalftone(
  blob: Blob,
  filename: string,
  params: {
    shape: 'circle' | 'diamond' | 'line';
    spacing: number;
    angle: number;
    contrast: number;
    inkHex: string;
    bgHex?: string | null;
    invert: boolean;
  }
): Promise<HalftoneResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('shape', params.shape);
  form.append('spacing', String(params.spacing));
  form.append('angle', String(params.angle));
  form.append('contrast', String(params.contrast));
  form.append('ink_hex', params.inkHex);
  if (params.bgHex) form.append('bg_hex', params.bgHex);
  form.append('invert', String(params.invert));

  const res = await fetch(`${API_BASE}/tools/halftone`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as HalftoneResult;
}

export async function apiFaviconPreview(
  blob: Blob,
  filename: string,
  params: {
    paddingPct: number;
    radiusPct: number;
    bgHex?: string | null;
    appName: string;
    themeColor: string;
  }
): Promise<FaviconPreviewResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('padding_pct', String(params.paddingPct));
  form.append('radius_pct', String(params.radiusPct));
  if (params.bgHex) form.append('bg_hex', params.bgHex);
  form.append('app_name', params.appName);
  form.append('theme_color', params.themeColor);

  const res = await fetch(`${API_BASE}/tools/favicon-preview`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as FaviconPreviewResult;
}

export async function apiDownloadFaviconZip(
  blob: Blob,
  filename: string,
  params: {
    paddingPct: number;
    radiusPct: number;
    bgHex?: string | null;
    appName: string;
    themeColor: string;
  }
): Promise<Blob> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('padding_pct', String(params.paddingPct));
  form.append('radius_pct', String(params.radiusPct));
  if (params.bgHex) form.append('bg_hex', params.bgHex);
  form.append('app_name', params.appName);
  form.append('theme_color', params.themeColor);

  const res = await fetch(`${API_BASE}/tools/favicon-zip`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return await res.blob();
}

export async function apiDownloadFaviconIco(
  blob: Blob,
  filename: string,
  params: { paddingPct: number; radiusPct: number; bgHex?: string | null }
): Promise<Blob> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('padding_pct', String(params.paddingPct));
  form.append('radius_pct', String(params.radiusPct));
  if (params.bgHex) form.append('bg_hex', params.bgHex);

  const res = await fetch(`${API_BASE}/tools/favicon-ico`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return await res.blob();
}

export interface BatchVectorizeResult {
  blob: Blob;
  succeeded: number;
  failed: number;
}

export async function apiBatchVectorize(
  files: Array<{ blob: Blob; name: string }>,
  outputFormat: 'svg' | 'dxf' | 'pdf' | 'eps',
  options: Record<string, unknown>
): Promise<BatchVectorizeResult> {
  const form = new FormData();
  for (const item of files) {
    form.append('files', item.blob, item.name);
  }
  form.append('output_format', outputFormat);
  form.append('options_json', JSON.stringify(options));

  const res = await fetch(`${API_BASE}/tools/batch-vectorize`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));

  const blob = await res.blob();
  const succeeded = Number(res.headers.get('X-Batch-Succeeded') || files.length);
  const failed = Number(res.headers.get('X-Batch-Failed') || 0);
  return { blob, succeeded, failed };
}
