import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Eraser, Loader2, PenLine, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import {
  apiSignatureToVector,
  dataUrlToBlob,
  type BinaryTraceResult,
} from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';

function createSampleSignatureCanvas(): Promise<{ blob: Blob; url: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  // Simulate slightly warm uneven paper lighting to showcase shadow normalization
  const grad = ctx.createLinearGradient(0, 0, 640, 240);
  grad.addColorStop(0, '#f4f0e6');
  grad.addColorStop(0.55, '#ebe5d8');
  grad.addColorStop(1, '#ded7c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 240);

  // Subtle ruled paper line
  ctx.strokeStyle = 'rgba(120, 130, 145, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 168);
  ctx.lineTo(600, 168);
  ctx.stroke();

  // Flowing stylized handwritten signature
  ctx.strokeStyle = '#1b263b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(92, 162);
  ctx.bezierCurveTo(118, 70, 152, 46, 168, 52);
  ctx.bezierCurveTo(182, 58, 136, 154, 142, 162);
  ctx.bezierCurveTo(152, 174, 198, 108, 224, 114);
  ctx.bezierCurveTo(240, 118, 228, 156, 250, 154);
  ctx.bezierCurveTo(272, 152, 294, 96, 314, 102);
  ctx.bezierCurveTo(328, 106, 310, 156, 336, 154);
  ctx.bezierCurveTo(364, 152, 404, 72, 424, 76);
  ctx.bezierCurveTo(436, 80, 396, 158, 428, 156);
  ctx.bezierCurveTo(458, 154, 492, 118, 536, 126);
  ctx.stroke();

  // Signature underline flourish
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(156, 184);
  ctx.quadraticCurveTo(320, 166, 514, 178);
  ctx.stroke();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      const b = blob!;
      resolve({ blob: b, url: URL.createObjectURL(b) });
    }, 'image/png');
  });
}

const INK_PRESETS = [
  { label: 'Classic Black', hex: '#111827' },
  { label: 'Fountain Blue', hex: '#1b3b7a' },
  { label: 'Forest Ink', hex: '#14533c' },
  { label: 'Crimson', hex: '#991b1b' },
];

export const SignatureToVectorPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const padRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  usePageSeo({
    title: 'Signature to Vector & Transparent PNG Maker | VectorCraft',
    description:
      'Convert a photo of a handwritten signature on paper—or draw one directly—into a crisp transparent PNG or scalable SVG for contracts, stamps, and engraving.',
    path: '/tools/signature-to-vector',
  });

  const [inputMode, setInputMode] = useState<'upload' | 'draw'>('upload');
  const [sourceName, setSourceName] = useState('handwritten-signature.png');
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);

  const [inkHex, setInkHex] = useState('#111827');
  const [thresholdOffset, setThresholdOffset] = useState(0);
  const [smoothness, setSmoothness] = useState(64);
  const [cropTight, setCropTight] = useState(true);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BinaryTraceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    createSampleSignatureCanvas().then(({ blob, url }) => {
      setSourceBlob(blob);
      setSourceUrl(url);
    });
  }, []);

  useEffect(() => {
    if (!sourceBlob) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiSignatureToVector(sourceBlob, sourceName, {
          thresholdOffset,
          inkHex,
          smoothness,
          cropTight,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Signature trace failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, thresholdOffset, inkHex, smoothness, cropTight]);

  // Signature drawing pad helpers
  const initPad = () => {
    const cv = padRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
  };

  useEffect(() => {
    if (inputMode === 'draw') initPad();
  }, [inputMode]);

  const getPadPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = padRef.current!;
    const rect = cv.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * cv.width,
      y: ((e.clientY - rect.top) / rect.height) * cv.height,
    };
  };

  const commitDrawing = () => {
    const cv = padRef.current;
    if (!cv) return;
    cv.toBlob((blob) => {
      if (!blob) return;
      setSourceBlob(blob);
      setSourceName('drawn-signature.png');
      setSourceUrl(URL.createObjectURL(blob));
    }, 'image/png');
  };

  return (
    <main className="tool-page">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && f.type.startsWith('image/')) {
            setInputMode('upload');
            setSourceBlob(f);
            setSourceName(f.name);
            setSourceUrl(URL.createObjectURL(f));
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Niche Converter</span>
          <h1>Signature &amp; Handwriting to Vector</h1>
          <p className="tool-lead">
            Remove uneven paper lighting and shadows from photographed signatures—or sign directly on the pad—and export a transparent PNG or scalable SVG.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Upload Photo
          </button>
          <button
            type="button"
            id="sig-download-svg"
            className="btn btn-primary"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              triggerDownload(
                new Blob([result.svgString], { type: 'image/svg+xml;charset=utf-8' }),
                `${sourceName.replace(/\.[^.]+$/, '')}-signature.svg`
              );
            }}
          >
            <Download size={15} />
            Download Vector SVG
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div className="tool-preview-header">
            <div className="segmented">
              <button
                type="button"
                className={`seg-btn ${inputMode === 'upload' ? 'active' : ''}`}
                onClick={() => setInputMode('upload')}
              >
                <Upload size={13} />
                Photo / Scan
              </button>
              <button
                type="button"
                id="sig-draw-tab"
                className={`seg-btn ${inputMode === 'draw' ? 'active' : ''}`}
                onClick={() => setInputMode('draw')}
              >
                <PenLine size={13} />
                Draw Signature
              </button>
            </div>
            {result && (
              <span className="stat-val" id="sig-stats">
                {result.width}×{result.height} · {result.shapes} strokes · {result.anchors} nodes · {result.durationMs} ms
              </span>
            )}
          </div>

          <div className="tool-dual-grid">
            <div className="tool-preview-box" style={{ flexDirection: 'column', gap: 8 }}>
              <span className="preview-tag">
                {inputMode === 'draw' ? 'Sign Here' : 'Original Photo'}
              </span>
              {inputMode === 'draw' ? (
                <>
                  <canvas
                    ref={padRef}
                    width={640}
                    height={260}
                    className="signature-pad-canvas"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drawingRef.current = true;
                      lastPtRef.current = getPadPoint(e);
                    }}
                    onPointerMove={(e) => {
                      if (!drawingRef.current || !lastPtRef.current || !padRef.current) return;
                      const pt = getPadPoint(e);
                      const ctx = padRef.current.getContext('2d')!;
                      ctx.strokeStyle = inkHex;
                      ctx.lineWidth = 4.5;
                      ctx.lineCap = 'round';
                      ctx.lineJoin = 'round';
                      ctx.beginPath();
                      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
                      ctx.lineTo(pt.x, pt.y);
                      ctx.stroke();
                      lastPtRef.current = pt;
                    }}
                    onPointerUp={() => {
                      if (!drawingRef.current) return;
                      drawingRef.current = false;
                      lastPtRef.current = null;
                      commitDrawing();
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={initPad}
                  >
                    <Eraser size={13} />
                    Clear Pad
                  </button>
                </>
              ) : (
                sourceUrl && <img src={sourceUrl} alt="Original signature" className="tool-img" />
              )}
            </div>

            <div className="tool-preview-box checker-stage">
              <span className="preview-tag">Transparent Vector SVG</span>
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Extracting ink…
                </div>
              )}
              {result && (
                <div
                  id="sig-svg-preview"
                  style={{ width: '100%', display: 'grid', placeItems: 'center', padding: 12 }}
                  dangerouslySetInnerHTML={{ __html: result.svgString }}
                />
              )}
            </div>
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Ink Color</h2>
            <div className="ink-swatch-row">
              {INK_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  title={p.label}
                  className={`ink-dot ${inkHex.toLowerCase() === p.hex ? 'active' : ''}`}
                  style={{ backgroundColor: p.hex }}
                  onClick={() => setInkHex(p.hex)}
                />
              ))}
              <input
                type="color"
                value={inkHex}
                onChange={(e) => setInkHex(e.target.value)}
                title="Custom ink color"
                className="ink-color-input"
              />
            </div>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Ink Sensitivity</span>
                <span className="slider-value">
                  {thresholdOffset > 0 ? `+${thresholdOffset}` : thresholdOffset}
                </span>
              </div>
              <input
                type="range"
                min={-40}
                max={40}
                value={thresholdOffset}
                className="studio-range"
                onChange={(e) => setThresholdOffset(Number(e.target.value))}
              />
              <p className="slider-hint">
                Increase to capture fainter pen strokes; decrease to drop heavy paper grain.
              </p>
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Curve Smoothness</span>
                <span className="slider-value">{smoothness}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                value={smoothness}
                className="studio-range"
                onChange={(e) => setSmoothness(Number(e.target.value))}
              />
            </div>

            <div className="toggle-row">
              <span className="toggle-title">Auto Tight Crop</span>
              <button
                type="button"
                role="switch"
                aria-checked={cropTight}
                className={`switch ${cropTight ? 'on' : ''}`}
                onClick={() => setCropTight((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              id="sig-download-png"
              className="btn btn-primary"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                const blob = await dataUrlToBlob(result.pngDataUrl);
                triggerDownload(
                  blob,
                  `${sourceName.replace(/\.[^.]+$/, '')}-signature-transparent.png`
                );
              }}
            >
              <Download size={15} />
              Download Transparent PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                await navigator.clipboard.writeText(result.svgString);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied SVG' : 'Copy SVG Code'}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
