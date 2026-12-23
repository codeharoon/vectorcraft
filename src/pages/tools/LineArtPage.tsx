import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import {
  apiPhotoToLineArt,
  dataUrlToBlob,
  type BinaryTraceResult,
} from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const LineArtPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Photo to Line Art, Sketch & Stencil Vector Converter | VectorCraft',
    description:
      'Turn photos and illustrations into clean vector line art sketches or bold stencils (SVG & transparent PNG) for coloring books, tattoos, Cricut, and laser engraving.',
    path: '/tools/photo-to-line-art',
  });

  const [sourceName, setSourceName] = useState('botanical-badge.jpg');
  const [sourceUrl, setSourceUrl] = useState('/demos/botanical-badge.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [mode, setMode] = useState<'sketch' | 'stencil'>('sketch');
  const [detail, setDetail] = useState(55);
  const [lineWeight, setLineWeight] = useState(2);
  const [invert, setInvert] = useState(false);
  const [inkHex, setInkHex] = useState('#171614');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BinaryTraceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDemo = async (url: string, name: string) => {
    setSourceUrl(url);
    setSourceName(name);
    const res = await fetch(url);
    setSourceBlob(await res.blob());
  };

  useEffect(() => {
    loadDemo('/demos/botanical-badge.jpg', 'botanical-badge.jpg');
  }, []);

  useEffect(() => {
    if (!sourceBlob) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiPhotoToLineArt(sourceBlob, sourceName, {
          mode,
          detail,
          lineWeight,
          invert,
          inkHex,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Line art trace failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 110);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, mode, detail, lineWeight, invert, inkHex]);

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
          <span className="eyebrow">Niche Converter</span>
          <h1>Photo to Line Art &amp; Stencil Converter</h1>
          <p className="tool-lead">
            Extract crisp ink outlines for coloring books and tattoos—or switch to Bold Stencil mode for Cricut, spray art, and wood engraving.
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
            id="lineart-download-svg"
            className="btn btn-primary"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              triggerDownload(
                new Blob([result.svgString], { type: 'image/svg+xml;charset=utf-8' }),
                `${sourceName.replace(/\.[^.]+$/, '')}-${mode}.svg`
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
              <span className="stat-val" id="lineart-stats">
                {result.shapes} paths · {result.anchors} nodes · {result.durationMs} ms
              </span>
            )}
          </div>

          <div className="tool-dual-grid">
            <div className="tool-preview-box">
              <span className="preview-tag">Original</span>
              <img src={sourceUrl} alt="Original image" className="tool-img" />
            </div>
            <div className="tool-preview-box" style={{ background: '#ffffff' }}>
              <span className="preview-tag">
                {mode === 'sketch' ? 'Vector Line Art' : 'Vector Stencil'}
              </span>
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Extracting {mode}…
                </div>
              )}
              {result && (
                <div
                  id="lineart-svg-preview"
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
            <h2 className="section-title">Conversion Style</h2>
            <div className="preset-grid-2">
              <button
                type="button"
                id="lineart-mode-sketch"
                className={`chip-btn ${mode === 'sketch' ? 'active' : ''}`}
                onClick={() => setMode('sketch')}
              >
                Line Art Sketch
              </button>
              <button
                type="button"
                id="lineart-mode-stencil"
                className={`chip-btn ${mode === 'stencil' ? 'active' : ''}`}
                onClick={() => setMode('stencil')}
              >
                Bold Stencil
              </button>
            </div>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Edge Detail</span>
                <span className="slider-value">{detail}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={detail}
                className="studio-range"
                onChange={(e) => setDetail(Number(e.target.value))}
              />
            </div>

            {mode === 'sketch' && (
              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Stroke Weight</span>
                  <span className="slider-value">{lineWeight} px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={lineWeight}
                  className="studio-range"
                  onChange={(e) => setLineWeight(Number(e.target.value))}
                />
              </div>
            )}

            <div className="toggle-row">
              <span className="toggle-title">Line Ink Color</span>
              <input
                type="color"
                value={inkHex}
                onChange={(e) => setInkHex(e.target.value)}
                className="ink-color-input"
              />
            </div>

            <div className="toggle-row">
              <span className="toggle-title">Invert Mask</span>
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
              onClick={async () => {
                if (!result) return;
                const blob = await dataUrlToBlob(result.pngDataUrl);
                triggerDownload(
                  blob,
                  `${sourceName.replace(/\.[^.]+$/, '')}-${mode}.png`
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
