import type {
  ExportPreset,
  PaletteOverride,
  VectorizeOptions,
  VectorResult,
} from './types';

export interface BackendVectorResult extends VectorResult {
  jobId: string;
}

export interface BackendHealth {
  status: string;
  engine: string;
  version: string;
  cachedJobs: number;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

export async function checkBackendHealth(): Promise<BackendHealth | null> {
  try {
    const res = await fetch(`${API_BASE}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendHealth;
  } catch {
    return null;
  }
}

export async function vectorizeViaApi(
  blob: Blob,
  filename: string,
  options: VectorizeOptions,
  overrides: Record<number, PaletteOverride>,
  signal?: AbortSignal
): Promise<BackendVectorResult> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('options_json', JSON.stringify(options));
  form.append('overrides_json', JSON.stringify(overrides));

  const res = await fetch(`${API_BASE}/vectorize`, {
    method: 'POST',
    body: form,
    signal,
  });

  if (!res.ok) {
    let msg = `Backend error (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = String(body.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }

  return (await res.json()) as BackendVectorResult;
}

export async function retraceViaApi(
  jobId: string,
  options: VectorizeOptions,
  overrides: Record<number, PaletteOverride>,
  signal?: AbortSignal
): Promise<BackendVectorResult> {
  const res = await fetch(`${API_BASE}/retrace/${encodeURIComponent(jobId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ options, overrides }),
    signal,
  });

  if (!res.ok) {
    let msg = `Retrace error (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = String(body.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await res.json()) as BackendVectorResult;
}

export async function exportViaApi(
  jobId: string,
  format: 'svg' | 'dxf' | 'pdf' | 'eps' | 'png',
  params: {
    options: VectorizeOptions;
    overrides: Record<number, PaletteOverride>;
    preset?: ExportPreset;
    pretty?: boolean;
    pngScale?: number;
    pngBgHex?: string | null;
    filename: string;
  }
): Promise<Blob> {
  const res = await fetch(
    `${API_BASE}/export/${encodeURIComponent(jobId)}/${format}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    }
  );

  if (!res.ok) {
    let msg = `Export error (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = String(body.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return await res.blob();
}
