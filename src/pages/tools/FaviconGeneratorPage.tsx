import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2, Package, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import {
  apiDownloadFaviconIco,
  apiDownloadFaviconZip,
  apiFaviconPreview,
  type FaviconPreviewResult,
} from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

export const FaviconGeneratorPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Favicon & App Icon Pack Generator (ICO, Apple Touch, PWA Manifest) | VectorCraft',
    description:
      'Generate a complete multi-size favicon.ico (16/32/48px), Apple Touch 180px, Android Chrome 192/512px, site.webmanifest, and HTML head tags in one ZIP.',
    path: '/tools/favicon-generator',
  });

  const [sourceName, setSourceName] = useState('wolf-mascot.jpg');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [paddingPct, setPaddingPct] = useState(10);
  const [radiusPct, setRadiusPct] = useState(20);
  const [transparentBg, setTransparentBg] = useState(false);
  const [bgHex, setBgHex] = useState('#f4f2ec');
  const [appName, setAppName] = useState('VectorCraft App');
  const [themeColor, setThemeColor] = useState('#171614');

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<'zip' | 'ico' | null>(null);
  const [preview, setPreview] = useState<FaviconPreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDemo = async (url: string, name: string) => {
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
        const res = await apiFaviconPreview(sourceBlob, sourceName, {
          paddingPct,
          radiusPct,
          bgHex: transparentBg ? null : bgHex,
          appName,
          themeColor,
        });
        if (!cancelled) setPreview(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Preview failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBlob, sourceName, paddingPct, radiusPct, transparentBg, bgHex, appName, themeColor]);

  const handleDownloadZip = async () => {
    if (!sourceBlob) return;
    setDownloading('zip');
    try {
      const zip = await apiDownloadFaviconZip(sourceBlob, sourceName, {
        paddingPct,
        radiusPct,
        bgHex: transparentBg ? null : bgHex,
        appName,
        themeColor,
      });
      triggerDownload(zip, `${sourceName.replace(/\.[^.]+$/, '')}-favicon-pack.zip`);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadIco = async () => {
    if (!sourceBlob) return;
    setDownloading('ico');
    try {
      const ico = await apiDownloadFaviconIco(sourceBlob, sourceName, {
        paddingPct,
        radiusPct,
        bgHex: transparentBg ? null : bgHex,
      });
      triggerDownload(ico, 'favicon.ico');
    } finally {
      setDownloading(null);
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
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Developer Tool</span>
          <h1>Favicon &amp; App Icon Pack Generator</h1>
          <p className="tool-lead">
            Generate multi-size <code>favicon.ico</code>, Apple Touch, Android Chrome PWA icons, and ready-to-paste HTML tags from any logo in one ZIP.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Upload Logo
          </button>
          <button
            type="button"
            id="favicon-download-zip"
            className="btn btn-primary"
            disabled={!sourceBlob || downloading !== null}
            onClick={handleDownloadZip}
          >
            <Package size={15} />
            {downloading === 'zip' ? 'Packaging…' : 'Download .ZIP Pack'}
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
            {loading && (
              <span className="stat-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Loader2 size={13} className="spin" />
                Rendering sizes…
              </span>
            )}
          </div>

          {preview && (
            <div className="favicon-showcase" id="favicon-preview-grid">
              {/* Realistic Browser Tab Preview */}
              <div className="browser-tab-mock">
                <div className="browser-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="browser-active-tab">
                  <img src={preview.previews['32']} alt="Browser favicon" width={16} height={16} />
                  <span>{appName || 'VectorCraft App'}</span>
                </div>
              </div>

              {/* Icon Sizes Strip */}
              <div className="favicon-sizes-row">
                <div className="favicon-tile">
                  <div className="favicon-tile-stage checker-stage">
                    <img src={preview.previews['32']} alt="32px" width={32} height={32} />
                  </div>
                  <span className="stat-val">32 × 32</span>
                  <span className="slider-hint">Browser Tab</span>
                </div>
                <div className="favicon-tile">
                  <div className="favicon-tile-stage checker-stage">
                    <img src={preview.previews['180']} alt="180px" width={72} height={72} />
                  </div>
                  <span className="stat-val">180 × 180</span>
                  <span className="slider-hint">Apple Touch</span>
                </div>
                <div className="favicon-tile">
                  <div className="favicon-tile-stage checker-stage">
                    <img src={preview.previews['192']} alt="192px" width={92} height={92} />
                  </div>
                  <span className="stat-val">192 / 512</span>
                  <span className="slider-hint">Android &amp; PWA</span>
                </div>
              </div>

              {/* HTML Snippet */}
              <div className="control-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                <div className="section-header">
                  <h2 className="section-title">HTML &lt;head&gt; Snippet</h2>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(preview.htmlSnippet);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    }}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? 'Copied' : 'Copy HTML'}
                  </button>
                </div>
                <pre className="code-snippet">{preview.htmlSnippet}</pre>
              </div>
            </div>
          )}
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Icon Shape &amp; Padding</h2>
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Inner Padding</span>
                <span className="slider-value">{paddingPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                value={paddingPct}
                className="studio-range"
                onChange={(e) => setPaddingPct(Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Corner Radius</span>
                <span className="slider-value">{radiusPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={radiusPct}
                className="studio-range"
                onChange={(e) => setRadiusPct(Number(e.target.value))}
              />
              <div className="preset-grid">
                <button
                  type="button"
                  className={`chip-btn ${radiusPct === 0 ? 'active' : ''}`}
                  onClick={() => setRadiusPct(0)}
                >
                  Square
                </button>
                <button
                  type="button"
                  className={`chip-btn ${radiusPct === 22 ? 'active' : ''}`}
                  onClick={() => setRadiusPct(22)}
                >
                  Squircle
                </button>
                <button
                  type="button"
                  className={`chip-btn ${radiusPct === 50 ? 'active' : ''}`}
                  onClick={() => setRadiusPct(50)}
                >
                  Circle
                </button>
              </div>
            </div>
          </div>

          <div className="control-section">
            <div className="toggle-row">
              <span className="toggle-title">Transparent Backdrop</span>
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

            <div className="slider-field">
              <label htmlFor="favicon-app-name" className="slider-label">
                App Title (Manifest)
              </label>
              <input
                id="favicon-app-name"
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="studio-text-input"
              />
            </div>

            <div className="toggle-row">
              <span className="toggle-title">Browser Theme Color</span>
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="ink-color-input"
              />
            </div>
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!sourceBlob || downloading !== null}
              onClick={handleDownloadZip}
            >
              <Package size={15} />
              Download Full .ZIP Pack
            </button>
            <button
              type="button"
              id="favicon-download-ico"
              className="btn btn-secondary"
              disabled={!sourceBlob || downloading !== null}
              onClick={handleDownloadIco}
            >
              <Download size={15} />
              Download Standalone .ICO
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
