import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { apiExtractPalette, type PaletteExtractResult } from '../../engine/toolsApi';
import { useTransfer } from '../../context/TransferContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const PaletteExtractorPage: React.FC = () => {
  const navigate = useNavigate();
  const { setTransfer } = useTransfer();
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Color Palette Extractor — Image to HEX, RGB, HSL & CSS Variables | VectorCraft',
    description:
      'Extract exact dominant brand colors from any logo or image in HEX, RGB, HSL, CSS variables, or downloadable SVG swatch strips.',
    path: '/tools/palette-extractor',
  });

  const [sourceName, setSourceName] = useState('botanical-badge.jpg');
  const [sourceUrl, setSourceUrl] = useState('/demos/botanical-badge.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [autoColors, setAutoColors] = useState(true);
  const [colorCount, setColorCount] = useState(6);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PaletteExtractResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        const res = await apiExtractPalette(sourceBlob, sourceName, {
          autoColors,
          colorCount,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Extraction failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 90);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, autoColors, colorCount]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSendToVectorizer = () => {
    if (!sourceBlob) return;
    setTransfer({
      blob: sourceBlob,
      srcUrl: sourceUrl,
      filename: sourceName,
      presetOptions: {
        autoColors,
        colorCount: result ? result.swatches.length : colorCount,
      },
    });
    navigate('/');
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
          <span className="eyebrow">Design Utility</span>
          <h1>Color Palette Extractor (Image to HEX)</h1>
          <p className="tool-lead">
            Extract clean perceptual brand palettes with one-click HEX, RGB, HSL, CSS custom properties, and downloadable SVG swatch cards.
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
            className="btn btn-primary"
            disabled={!sourceBlob}
            onClick={handleSendToVectorizer}
          >
            Vectorize with Palette
            <ArrowRight size={15} />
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
              <span className="stat-val">
                {result.swatches.length} colors · {result.durationMs} ms
              </span>
            )}
          </div>

          <div className="palette-extract-layout">
            <div className="tool-preview-box" style={{ minHeight: 280 }}>
              <img src={sourceUrl} alt="Analyzed artwork" className="tool-img" />
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Extracting palette…
                </div>
              )}
            </div>

            {result && (
              <div className="palette-cards-grid" id="extracted-swatches">
                {result.swatches.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="extracted-swatch-card"
                    onClick={() => copyText(`hex-${s.id}`, s.hex)}
                    title="Click to copy HEX"
                  >
                    <div
                      className="extracted-swatch-color"
                      style={{ backgroundColor: s.hex }}
                    />
                    <div className="extracted-swatch-body">
                      <div className="extracted-swatch-top">
                        <span className="swatch-hex">{s.hex}</span>
                        <span className="swatch-pct">
                          {copiedKey === `hex-${s.id}` ? 'Copied!' : `${s.percentage.toFixed(1)}%`}
                        </span>
                      </div>
                      <span className="extracted-swatch-sub">{s.rgb}</span>
                      <span className="extracted-swatch-sub">{s.hsl}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <div className="toggle-row">
              <div className="toggle-text">
                <span className="toggle-title">Auto-Detect Colors</span>
                <span className="toggle-desc">Finds flat palette peaks automatically</span>
              </div>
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
                  <span className="slider-label">Color Count</span>
                  <span className="slider-value">{colorCount}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={colorCount}
                  className="studio-range"
                  onChange={(e) => setColorCount(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          {result && (
            <div className="control-section">
              <div className="section-header">
                <h2 className="section-title">CSS Variables</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => copyText('css', result.cssVariables)}
                >
                  {copiedKey === 'css' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKey === 'css' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="code-snippet">{result.cssVariables}</pre>
            </div>
          )}

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                triggerDownload(
                  new Blob([result.swatchSvg], { type: 'image/svg+xml' }),
                  `${sourceName.replace(/\.[^.]+$/, '')}-palette.svg`
                );
              }}
            >
              <Download size={15} />
              Download SVG Swatch Strip
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                copyText('json', JSON.stringify(result.swatches, null, 2));
              }}
            >
              {copiedKey === 'json' ? <Check size={15} /> : <Copy size={15} />}
              {copiedKey === 'json' ? 'Copied JSON' : 'Copy Palette JSON'}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
