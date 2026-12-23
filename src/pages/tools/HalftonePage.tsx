import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { apiGenerateHalftone, type HalftoneResult } from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const HalftonePage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Halftone Image & SVG Dot Generator — Screen Printing, DTF & Laser | VectorCraft',
    description:
      'Convert images into resolution-independent Vector SVG halftone dots, diamonds, and engraving lines at 0°–45° screen angles for screen printing, DTF transfers, and laser engraving.',
    path: '/tools/halftone-generator',
  });

  const [sourceName, setSourceName] = useState('wolf-mascot.jpg');
  const [sourceUrl, setSourceUrl] = useState('/demos/wolf-mascot.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);

  const [shape, setShape] = useState<'circle' | 'diamond' | 'line'>('circle');
  const [spacing, setSpacing] = useState(11);
  const [angle, setAngle] = useState(45);
  const [contrast, setContrast] = useState(15);
  const [inkHex, setInkHex] = useState('#171614');
  const [transparentBg, setTransparentBg] = useState(true);
  const [bgHex, setBgHex] = useState('#f4f2ec');
  const [invert, setInvert] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HalftoneResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDemo = async (url: string, name: string) => {
    setSourceUrl(url);
    setSourceName(name);
    const res = await fetch(url);
    setSourceBlob(await res.blob());
  };

  useEffect(() => {
    loadDemo('/demos/wolf-mascot.jpg', 'wolf-mascot.jpg');
  }, []);

  useEffect(() => {
    if (!sourceBlob) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiGenerateHalftone(sourceBlob, sourceName, {
          shape,
          spacing,
          angle,
          contrast,
          inkHex,
          bgHex: transparentBg ? null : bgHex,
          invert,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Halftone generation failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, shape, spacing, angle, contrast, inkHex, transparentBg, bgHex, invert]);

  const handleDownloadPng = async () => {
    if (!result) return;
    const svgBlob = new Blob([result.svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = result.width * 2;
      canvas.height = result.height * 2;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => {
        if (b) {
          triggerDownload(b, `${sourceName.replace(/\.[^.]+$/, '')}-halftone-2x.png`);
        }
      }, 'image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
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
            setSourceBlob(f);
            setSourceName(f.name);
            setSourceUrl(URL.createObjectURL(f));
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Maker &amp; Print Tool</span>
          <h1>Halftone Dot &amp; Screen-Print SVG Generator</h1>
          <p className="tool-lead">
            Convert photos and logos into clean geometric SVG halftone dots, diamonds, or woodcut lines for DTF transfers, screen printing, and laser engraving.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Upload Image
          </button>
          <button
            type="button"
            id="halftone-download-svg"
            className="btn btn-primary"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              triggerDownload(
                new Blob([result.svgString], { type: 'image/svg+xml;charset=utf-8' }),
                `${sourceName.replace(/\.[^.]+$/, '')}-halftone.svg`
              );
            }}
          >
            <Download size={15} />
            Download Halftone SVG
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div className="tool-preview-header">
            <div className="demo-strip">
              {DEMO_IMAGES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`demo-btn ${sourceName === d.file ? 'active' : ''}`}
                  onClick={() => loadDemo(d.url, d.file)}
                >
                  <img src={d.url} alt="" className="demo-thumb" />
                  {d.label}
                </button>
              ))}
            </div>
            {result && (
              <span className="stat-val" id="halftone-stats">
                {result.dotCount.toLocaleString()} elements · {(result.svgBytes / 1024).toFixed(1)} KB · {result.durationMs} ms
              </span>
            )}
          </div>

          <div className="tool-dual-grid">
            <div className="tool-preview-box">
              <span className="preview-tag">Original</span>
              <img src={sourceUrl} alt="Original" className="tool-img" />
            </div>
            <div
              className={`tool-preview-box ${transparentBg ? 'checker-stage' : ''}`}
              style={{ backgroundColor: transparentBg ? undefined : bgHex }}
            >
              <span className="preview-tag">Vector Halftone SVG</span>
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Generating halftone…
                </div>
              )}
              {result && (
                <div
                  id="halftone-svg-preview"
                  style={{ width: '100%', display: 'grid', placeItems: 'center' }}
                  dangerouslySetInnerHTML={{ __html: result.svgString }}
                />
              )}
            </div>
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Pattern Geometry</h2>
            <div className="preset-grid">
              {(
                [
                  { id: 'circle', label: 'Dots' },
                  { id: 'diamond', label: 'Diamonds' },
                  { id: 'line', label: 'Lines' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip-btn ${shape === s.id ? 'active' : ''}`}
                  onClick={() => setShape(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Grid Pitch (Spacing)</span>
                <span className="slider-value">{spacing} px</span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                value={spacing}
                className="studio-range"
                onChange={(e) => setSpacing(Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Screen Angle</span>
                <span className="slider-value">{angle}°</span>
              </div>
              <div className="preset-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {[0, 15, 30, 45].map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={`chip-btn ${angle === a ? 'active' : ''}`}
                    onClick={() => setAngle(a)}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Contrast</span>
                <span className="slider-value">{contrast > 0 ? `+${contrast}` : contrast}</span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={contrast}
                className="studio-range"
                onChange={(e) => setContrast(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="control-section">
            <div className="toggle-row">
              <span className="toggle-title">Ink Color</span>
              <input
                type="color"
                value={inkHex}
                onChange={(e) => setInkHex(e.target.value)}
                className="ink-color-input"
              />
            </div>
            <div className="toggle-row">
              <span className="toggle-title">Transparent Background</span>
              <button
                type="button"
                role="switch"
                aria-checked={transparentBg}
                className={`switch ${transparentBg ? 'on' : ''}`}
                onClick={() => setTransparentBg((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
            {!transparentBg && (
              <div className="toggle-row">
                <span className="toggle-title">Backdrop Color</span>
                <input
                  type="color"
                  value={bgHex}
                  onChange={(e) => setBgHex(e.target.value)}
                  className="ink-color-input"
                />
              </div>
            )}
            <div className="toggle-row">
              <span className="toggle-title">Invert (Light Dots)</span>
              <button
                type="button"
                role="switch"
                aria-checked={invert}
                className={`switch ${invert ? 'on' : ''}`}
                onClick={() => setInvert((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!result}
              onClick={handleDownloadPng}
            >
              <Download size={15} />
              Download 2× PNG (DTF)
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
