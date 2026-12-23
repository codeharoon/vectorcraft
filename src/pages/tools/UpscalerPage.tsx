import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { apiUpscaleDenoise, dataUrlToBlob, type UpscaleResult } from '../../engine/toolsApi';
import { useTransfer } from '../../context/TransferContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const UpscalerPage: React.FC = () => {
  const navigate = useNavigate();
  const { setTransfer } = useTransfer();
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Logo Upscaler & JPEG Artifact Denoiser — Sharpen Before Vectorizing | VectorCraft',
    description:
      'Upscale blurry low-resolution logos 2× or 4× while removing JPEG compression blocks and sharpening edges for dramatically cleaner SVG vector paths.',
    path: '/tools/upscaler',
  });

  const [sourceName, setSourceName] = useState('wolf-mascot.jpg');
  const [sourceUrl, setSourceUrl] = useState('/demos/wolf-mascot.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [scale, setScale] = useState<2 | 4>(2);
  const [denoise, setDenoise] = useState(40);
  const [sharpen, setSharpen] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UpscaleResult | null>(null);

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
        const res = await apiUpscaleDenoise(sourceBlob, sourceName, {
          scale,
          denoise,
          sharpen,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Upscaling failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, scale, denoise, sharpen]);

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
    triggerDownload(blob, `${stem}-${scale}x-clean.png`);
  };

  const handleSendToVectorizer = async () => {
    if (!result) return;
    const blob = await dataUrlToBlob(result.pngDataUrl);
    const stem = sourceName.replace(/\.[^.]+$/, '') || 'image';
    setTransfer({
      blob,
      srcUrl: result.pngDataUrl,
      filename: `${stem}-${scale}x-clean.png`,
      presetOptions: { maxDimension: 760 },
    });
    navigate('/logo-to-vector');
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
          <h1>Logo Upscaler &amp; JPEG Artifact Denoiser</h1>
          <p className="tool-lead">
            Clean compressed JPEGs and upscale blurry logos 2× or 4× with edge-preserving sharpening before converting them to SVG.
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
            id="upscale-send-btn"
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
                {result.originalWidth}×{result.originalHeight} → {result.width}×{result.height}
              </span>
            )}
          </div>

          <div className="tool-dual-grid">
            <div className="tool-preview-box">
              <span className="preview-tag">Original</span>
              <img src={sourceUrl} alt="Original raster" className="tool-img" />
            </div>
            <div className="tool-preview-box">
              <span className="preview-tag">Enhanced {scale}× PNG</span>
              {loading && (
                <div className="processing-toast">
                  <Loader2 size={14} className="spin" />
                  Enhancing &amp; denoising…
                </div>
              )}
              {result && (
                <img
                  id="upscale-result-img"
                  src={result.pngDataUrl}
                  alt="Upscaled and denoised"
                  className="tool-img"
                />
              )}
            </div>
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Upscale Factor</h2>
            <div className="preset-grid-2">
              <button
                type="button"
                className={`chip-btn ${scale === 2 ? 'active' : ''}`}
                onClick={() => setScale(2)}
              >
                2× Resolution
              </button>
              <button
                type="button"
                className={`chip-btn ${scale === 4 ? 'active' : ''}`}
                onClick={() => setScale(4)}
              >
                4× Resolution
              </button>
            </div>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">JPEG Artifact Denoise</span>
                <span className="slider-value">{denoise}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={denoise}
                className="studio-range"
                onChange={(e) => setDenoise(Number(e.target.value))}
              />
              <p className="slider-hint">
                Edge-aware median smoothing removes flat-area JPEG blockiness without blurring sharp lines.
              </p>
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Edge Sharpening</span>
                <span className="slider-value">{sharpen}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sharpen}
                className="studio-range"
                onChange={(e) => setSharpen(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!result}
              onClick={handleDownload}
            >
              <Download size={15} />
              Download Enhanced PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!result}
              onClick={handleSendToVectorizer}
            >
              Trace Enhanced Logo →
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
