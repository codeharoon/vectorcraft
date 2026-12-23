import React, { useMemo, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { usePageSeo } from '../../hooks/usePageSeo';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <rect x="20" y="20" width="200" height="200" rx="42" fill="#171614" />
  <circle cx="120" cy="112" r="54" fill="#d44726" />
  <path d="M72 162 L120 82 L168 162 Z" fill="#f4f2ec" />
</svg>`;

function extractSvgSize(svg: string): { w: number; h: number } {
  const vb = svg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vb) {
    const w = parseFloat(vb[1]);
    const h = parseFloat(vb[2]);
    if (w > 0 && h > 0) return { w, h };
  }
  const wm = svg.match(/\bwidth=["']([\d.]+)/i);
  const hm = svg.match(/\bheight=["']([\d.]+)/i);
  if (wm && hm) {
    const w = parseFloat(wm[1]);
    const h = parseFloat(hm[1]);
    if (w > 0 && h > 0) return { w, h };
  }
  return { w: 512, h: 512 };
}

export const SvgToPngPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'SVG to PNG Converter — Custom DPI & Transparent Background | VectorCraft',
    description:
      'Convert SVG vectors into ultra-crisp high-resolution PNG images at 72, 150, 300, or 600 DPI with transparent or custom solid backgrounds.',
    path: '/tools/svg-to-png',
  });

  const [svgText, setSvgText] = useState(SAMPLE_SVG);
  const [fileName, setFileName] = useState('vector-badge.svg');
  const [dpi, setDpi] = useState<number>(300);
  const [transparentBg, setTransparentBg] = useState(true);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [exporting, setExporting] = useState(false);

  const baseSize = useMemo(() => extractSvgSize(svgText), [svgText]);
  const scaleFactor = dpi / 72;
  const outW = Math.max(16, Math.round(baseSize.w * scaleFactor));
  const outH = Math.max(16, Math.round(baseSize.h * scaleFactor));

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        if (!transparentBg) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))),
            'image/png'
          );
        });
        const stem = fileName.replace(/\.[^.]+$/, '') || 'graphic';
        triggerDownload(pngBlob, `${stem}-${dpi}dpi.png`);
      } finally {
        URL.revokeObjectURL(url);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="tool-page">
      <input
        ref={fileRef}
        type="file"
        accept=".svg,image/svg+xml"
        style={{ display: 'none' }}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            setFileName(f.name);
            setSvgText(await f.text());
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Format Utility</span>
          <h1>SVG to PNG Converter (Custom DPI)</h1>
          <p className="tool-lead">
            Rasterize any SVG vector to pixel-perfect PNG at 72, 150, 300, or 600 DPI with full transparency or a custom solid backdrop.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Upload .SVG
          </button>
          <button
            type="button"
            id="svg2png-download-btn"
            className="btn btn-primary"
            disabled={exporting}
            onClick={handleExportPng}
          >
            <Download size={15} />
            {exporting ? 'Rendering…' : `Download PNG (${outW}×${outH})`}
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div className="tool-preview-header">
            <span className="stat-val">{fileName}</span>
            <span className="stat-val">
              Output: {outW} × {outH} px ({dpi} DPI)
            </span>
          </div>

          <div className="tool-dual-grid">
            <div className="svg-code-panel">
              <label htmlFor="svg2png-source" className="section-title">
                SVG Markup
              </label>
              <textarea
                id="svg2png-source"
                className="svg-textarea"
                value={svgText}
                onChange={(e) => setSvgText(e.target.value)}
                spellCheck={false}
              />
            </div>

            <div
              className={`tool-preview-box ${transparentBg ? 'checker-stage' : ''}`}
              style={{
                minHeight: 300,
                padding: 24,
                backgroundColor: transparentBg ? undefined : bgColor,
              }}
              dangerouslySetInnerHTML={{ __html: svgText }}
            />
          </div>
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Export DPI / Resolution</h2>
            <div className="preset-grid-2">
              {[
                { label: '72 DPI (Web 1×)', val: 72 },
                { label: '150 DPI (Retina 2×)', val: 150 },
                { label: '300 DPI (Print 4×)', val: 300 },
                { label: '600 DPI (Ultra)', val: 600 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`chip-btn ${dpi === opt.val ? 'active' : ''}`}
                  onClick={() => setDpi(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-section">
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
                <span className="toggle-title">Solid Backdrop Color</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  style={{ width: 34, height: 28, border: '1px solid var(--border)', borderRadius: 6 }}
                />
              </div>
            )}
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={exporting}
              onClick={handleExportPng}
            >
              <Download size={15} />
              Download {dpi} DPI PNG
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
