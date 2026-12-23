import React, { useRef, useState } from 'react';
import { CheckCircle2, Loader2, Package, Trash2, Upload } from 'lucide-react';
import { triggerDownload, type ExportPreset } from '../../engine';
import { apiBatchVectorize } from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

interface QueuedFile {
  id: string;
  name: string;
  sizeBytes: number;
  previewUrl: string;
  blob: Blob;
}

export const BatchVectorizerPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Free Batch Image Vectorizer — Convert Multiple PNG/JPG to SVG, DXF, PDF, EPS ZIP | VectorCraft',
    description:
      'Bulk convert up to 20 PNG, JPG, WebP, GIF, or BMP images into clean SVG, AutoCAD DXF, Vector PDF, or EPS files at once and download a single ZIP archive.',
    path: '/tools/batch-vectorizer',
  });

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [format, setFormat] = useState<'svg' | 'dxf' | 'pdf' | 'eps'>('svg');
  const [preset, setPreset] = useState<ExportPreset>('standard');
  const [removeBackground, setRemoveBackground] = useState(false);
  const [autoColors, setAutoColors] = useState(true);
  const [colorCount, setColorCount] = useState(8);
  const [cornerSharpness, setCornerSharpness] = useState(60);

  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const added: QueuedFile[] = [];
    for (const f of Array.from(fileList)) {
      if (!f.type.startsWith('image/')) continue;
      added.push({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        sizeBytes: f.size,
        previewUrl: URL.createObjectURL(f),
        blob: f,
      });
    }
    setQueue((prev) => [...prev, ...added].slice(0, 20));
    setStatusMsg(null);
    setError(null);
  };

  const loadDemoPack = async () => {
    setError(null);
    setStatusMsg(null);
    const loaded: QueuedFile[] = [];
    for (const demo of DEMO_IMAGES) {
      const res = await fetch(demo.url);
      const blob = await res.blob();
      loaded.push({
        id: `${demo.id}-${Date.now()}`,
        name: demo.file,
        sizeBytes: blob.size,
        previewUrl: demo.url,
        blob,
      });
    }
    setQueue(loaded);
  };

  const handleRunBatch = async () => {
    if (queue.length === 0) return;
    setProcessing(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiBatchVectorize(
        queue.map((q) => ({ blob: q.blob, name: q.name })),
        format,
        {
          autoColors,
          colorCount,
          cornerSharpness,
          removeBackground,
          bgMode: 'flood',
          preset,
          maxDimension: 520,
        }
      );
      triggerDownload(res.blob, `vectorcraft-batch-${format}.zip`);
      setStatusMsg(
        `Done! Vectorized ${res.succeeded} image${res.succeeded === 1 ? '' : 's'} into vectorcraft-batch-${format}.zip` +
          (res.failed > 0 ? ` (${res.failed} skipped)` : '')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch vectorization failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <main className="tool-page">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Bulk Productivity Tool</span>
          <h1>Batch Image Vectorizer (.ZIP)</h1>
          <p className="tool-lead">
            Convert up to 20 PNG, JPG, WebP, GIF, or BMP files in one click into clean SVG, AutoCAD DXF, Vector PDF, or EPS files packaged in a single ZIP.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            id="batch-load-demos"
            className="btn btn-secondary"
            onClick={loadDemoPack}
          >
            Load 3 Sample Images
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Add Images ({queue.length}/20)
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div
            className="batch-dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={26} color="#d44726" />
            <strong>Drop up to 20 images here or click to browse</strong>
            <span className="slider-hint">
              PNG, JPG, WebP, GIF, BMP · 100% free &amp; processed on FastAPI
            </span>
          </div>

          {queue.length > 0 && (
            <>
              <div className="section-header">
                <span className="section-title">Queued Artwork ({queue.length})</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setQueue([]);
                    setStatusMsg(null);
                  }}
                >
                  Clear All
                </button>
              </div>
              <div className="batch-queue-grid" id="batch-queue-list">
                {queue.map((item) => (
                  <div key={item.id} className="batch-item-card">
                    <img src={item.previewUrl} alt={item.name} className="batch-thumb" />
                    <div className="batch-item-meta">
                      <span className="batch-item-name" title={item.name}>
                        {item.name}
                      </span>
                      <span className="slider-hint">
                        {(item.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      title="Remove from batch"
                      onClick={() =>
                        setQueue((prev) => prev.filter((q) => q.id !== item.id))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {statusMsg && (
            <div className="savings-banner" id="batch-success-banner">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#1f7a4d', fontWeight: 600 }}>
                <CheckCircle2 size={16} />
                {statusMsg}
              </span>
            </div>
          )}
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Output Format</h2>
            <div className="preset-grid-2">
              {(['svg', 'dxf', 'pdf', 'eps'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`chip-btn ${format === f ? 'active' : ''}`}
                  onClick={() => setFormat(f)}
                >
                  .{f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="control-section">
            <h2 className="section-title">Shared Vector Preset</h2>
            <div className="preset-grid">
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'exact', label: 'Exact' },
                  { id: 'cutting', label: 'Cutting' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip-btn ${preset === p.id ? 'active' : ''}`}
                  onClick={() => setPreset(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="toggle-row">
              <span className="toggle-title">Remove Outer Background</span>
              <button
                type="button"
                role="switch"
                aria-checked={removeBackground}
                className={`switch ${removeBackground ? 'on' : ''}`}
                onClick={() => setRemoveBackground((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="toggle-row">
              <span className="toggle-title">Auto-Detect Colors</span>
              <button
                type="button"
                role="switch"
                aria-checked={autoColors}
                className={`switch ${autoColors ? 'on' : ''}`}
                onClick={() => setAutoColors((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>

            {!autoColors && (
              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Palette Colors</span>
                  <span className="slider-value">{colorCount}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={24}
                  value={colorCount}
                  className="studio-range"
                  onChange={(e) => setColorCount(Number(e.target.value))}
                />
              </div>
            )}

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Corner Sharpness</span>
                <span className="slider-value">{cornerSharpness}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={cornerSharpness}
                className="studio-range"
                onChange={(e) => setCornerSharpness(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              id="batch-run-btn"
              className="btn btn-primary"
              disabled={queue.length === 0 || processing}
              onClick={handleRunBatch}
            >
              {processing ? (
                <>
                  <Loader2 size={15} className="spin" />
                  Vectorizing {queue.length} files…
                </>
              ) : (
                <>
                  <Package size={15} />
                  Vectorize &amp; Download .ZIP
                </>
              )}
            </button>
            <p className="slider-hint" style={{ textAlign: 'center' }}>
              Includes <code>summary.json</code> with shape &amp; node metrics per file.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
