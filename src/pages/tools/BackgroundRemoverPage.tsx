import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { apiRemoveBackground, dataUrlToBlob, type RemoveBgResult } from '../../engine/toolsApi';
import { useTransfer } from '../../context/TransferContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const BackgroundRemoverPage: React.FC = () => {
  const navigate = useNavigate();
  const { setTransfer } = useTransfer();
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'AI Background Remover — Transparent PNG Maker | VectorCraft',
    description:
      'Remove image backgrounds cleanly with outer flood-fill or color-matching modes and edge feathering. Download transparent PNGs or send straight to the SVG vectorizer.',
    path: '/tools/background-remover',
  });

  const [sourceName, setSourceName] = useState('wolf-mascot.jpg');
  const [sourceUrl, setSourceUrl] = useState('/demos/wolf-mascot.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [mode, setMode] = useState<'flood' | 'color'>('flood');
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RemoveBgResult | null>(null);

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
        const res = await apiRemoveBackground(sourceBlob, sourceName, {
          mode,
          tolerance,
          feather,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Background removal failed');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, mode, tolerance, feather]);

  const handleFile = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    setSourceBlob(file);
    setSourceName(file.name);
    setSourceUrl(URL.createObjectURL(file));
  };

  const handleDownload = async () => {
    if (!result) return;
    const blob = await dataUrlToBlob(result.pngDataUrl);
    const stem = sourceName.replace(/\.[^.]+$/, '') || 'image';
    triggerDownload(blob, `${stem}-transparent.png`);
  };

  const handleSendToVectorizer = async () => {
    if (!result) return;
    const blob = await dataUrlToBlob(result.pngDataUrl);
    const stem = sourceName.replace(/\.[^.]+$/, '') || 'image';
    setTransfer({
      blob,
      srcUrl: result.pngDataUrl,
      filename: `${stem}-transparent.png`,
      presetOptions: { removeBackground: false },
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
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Pre-Processing Tool</span>
          <h1>Background Remover &amp; Transparent PNG Maker</h1>
          <p className="tool-lead">
            Strip outer canvas backgrounds while preserving interior highlights—then export a crisp transparent PNG or send directly into VectorCraft.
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
            id="bg-send-to-vectorizer"
            className="btn btn-primary"
            disabled={!result}
            onClick={handleSendToVectorizer}
          >
            Send to Vectorizer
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
                Removed {result.removedPercent.toFixed(1)}% · BG {result.detectedBgHex.toUpperCase()}
              </span>
            )}
          </div>

          <div className="tool-dual-grid">
            <div className="tool-preview-box">
              <span className="preview-tag">Original</span>
              <img src={sourceUrl} alt="Original upload" className="tool-img" />
            </div>
            <div className="tool-preview-box checker-stage">
              <span className="preview-tag">Transparent PNG</span>
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Removing background…
                </div>
              )}
              {result && (
                <img
                  id="bg-result-img"
                  src={result.pngDataUrl}
                  alt="Background removed"
                  className="tool-img"
                />
              )}
            </div>
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Cutout Mode</h2>
            <div className="preset-grid-2">
              <button
                type="button"
                className={`chip-btn ${mode === 'flood' ? 'active' : ''}`}
                onClick={() => setMode('flood')}
              >
                Outer Flood-Fill
              </button>
              <button
                type="button"
                className={`chip-btn ${mode === 'color' ? 'active' : ''}`}
                onClick={() => setMode('color')}
              >
                Whole Color
              </button>
            </div>
            <p className="slider-hint">
              Outer Flood-Fill keeps interior white fur, eyes, or highlights untouched.
            </p>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Color Tolerance</span>
                <span className="slider-value">{tolerance}</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={tolerance}
                className="studio-range"
                onChange={(e) => setTolerance(Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Edge Feathering</span>
                <span className="slider-value">{feather} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                value={feather}
                className="studio-range"
                onChange={(e) => setFeather(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              id="bg-download-btn"
              className="btn btn-primary"
              disabled={!result}
              onClick={handleDownload}
            >
              <Download size={15} />
              Download Transparent PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!result}
              onClick={handleSendToVectorizer}
            >
              Vectorize Cutout →
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
