import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  RotateCw,
  Shirt,
  Upload,
} from 'lucide-react';
import { triggerDownload } from '../../engine';
import { useTransfer } from '../../context/TransferContext';
import { usePageSeo } from '../../hooks/usePageSeo';

const SAMPLE_EDITABLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <rect x="20" y="20" width="200" height="200" rx="38" fill="#171614" />
  <circle cx="120" cy="108" r="54" fill="#d44726" />
  <path d="M62 172 L120 78 L178 172 Z" fill="#f4f2ec" />
  <path d="M98 172 L120 132 L142 172 Z" fill="#2c746d" />
  <circle cx="164" cy="70" r="10" fill="#e5a832" />
</svg>`;

const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

function normalizeHex(raw: string): string {
  const low = raw.toLowerCase();
  if (low.length === 4) {
    return `#${low[1]}${low[1]}${low[2]}${low[2]}${low[3]}${low[3]}`;
  }
  return low;
}

function extractUniqueHexColors(svg: string): string[] {
  const found = new Set<string>();
  const matches = svg.match(HEX_COLOR_RE) || [];
  for (const m of matches) {
    found.add(normalizeHex(m));
  }
  return Array.from(found);
}

function parseViewBox(svg: string): { x: number; y: number; w: number; h: number } {
  const vb = svg.match(
    /viewBox=["']\s*([\d.-]+)\s+([\d.-]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i
  );
  if (vb) {
    return {
      x: parseFloat(vb[1]),
      y: parseFloat(vb[2]),
      w: parseFloat(vb[3]) || 240,
      h: parseFloat(vb[4]) || 240,
    };
  }
  const wm = svg.match(/\bwidth=["']([\d.]+)/i);
  const hm = svg.match(/\bheight=["']([\d.]+)/i);
  return {
    x: 0,
    y: 0,
    w: wm ? parseFloat(wm[1]) || 240 : 240,
    h: hm ? parseFloat(hm[1]) || 240 : 240,
  };
}

function buildTransformedSvg(
  rawSvg: string,
  colorMap: Record<string, string>,
  opts: {
    flipH: boolean;
    flipV: boolean;
    rotation: number;
    paddingPct: number;
    bgHex: string | null;
    wireframe: boolean;
  }
): string {
  // Replace hex colors safely via single-pass regex so swapped colors don't collide
  let recolored = rawSvg.replace(HEX_COLOR_RE, (match) => {
    const norm = normalizeHex(match);
    return colorMap[norm] || match;
  });

  const vb = parseViewBox(recolored);
  const padX = (vb.w * opts.paddingPct) / 100;
  const padY = (vb.h * opts.paddingPct) / 100;
  const newX = vb.x - padX;
  const newY = vb.y - padY;
  const newW = vb.w + padX * 2;
  const newH = vb.h + padY * 2;
  const cx = vb.x + vb.w / 2;
  const cy = vb.y + vb.h / 2;

  const transforms: string[] = [];
  if (opts.rotation !== 0) {
    transforms.push(`rotate(${opts.rotation} ${cx} ${cy})`);
  }
  if (opts.flipH || opts.flipV) {
    const sx = opts.flipH ? -1 : 1;
    const sy = opts.flipV ? -1 : 1;
    transforms.push(`translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`);
  }

  // Extract inner content of <svg ...>...</svg>
  const openMatch = recolored.match(/<svg\b[^>]*>/i);
  const closeIdx = recolored.toLowerCase().lastIndexOf('</svg>');
  if (!openMatch || closeIdx < 0) return recolored;

  const openTag = openMatch[0];
  const openEnd = (openMatch.index || 0) + openTag.length;
  let inner = recolored.slice(openEnd, closeIdx);

  if (transforms.length > 0) {
    inner = `<g transform="${transforms.join(' ')}">${inner}</g>`;
  }

  const bgRect = opts.bgHex
    ? `<rect x="${newX}" y="${newY}" width="${newW}" height="${newH}" fill="${opts.bgHex}" />`
    : '';

  const wireStyle = opts.wireframe
    ? '<style>path,circle,rect,polygon,ellipse,polyline,line{fill-opacity:0.12 !important;stroke:#1f5ba8 !important;stroke-width:1.4 !important;}</style>'
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${Math.round(newX * 100) / 100} ${
    Math.round(newY * 100) / 100
  } ${Math.round(newW * 100) / 100} ${Math.round(newH * 100) / 100}" width="${Math.round(
    newW
  )}" height="${Math.round(newH)}">${wireStyle}${bgRect}${inner}</svg>`;
}

export const SvgEditorPage: React.FC = () => {
  const navigate = useNavigate();
  const { setMockupLogo } = useTransfer();
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'Free SVG Editor & Recolor Tool Online — Change SVG Colors Instantly | VectorCraft',
    description:
      'Upload or paste any SVG file to recolor every shape live, flip, rotate, add padding or a solid background, inspect outlines, and export SVG or PNG.',
    path: '/tools/svg-editor',
  });

  const [fileName, setFileName] = useState('brand-emblem.svg');
  const [rawSvg, setRawSvg] = useState(SAMPLE_EDITABLE_SVG);
  const [colorMap, setColorMap] = useState<Record<string, string>>({});
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [paddingPct, setPaddingPct] = useState(0);
  const [hasBg, setHasBg] = useState(false);
  const [bgHex, setBgHex] = useState('#ffffff');
  const [wireframe, setWireframe] = useState(false);
  const [copied, setCopied] = useState(false);

  const detectedColors = useMemo(() => extractUniqueHexColors(rawSvg), [rawSvg]);

  const exportSvg = useMemo(
    () =>
      buildTransformedSvg(rawSvg, colorMap, {
        flipH,
        flipV,
        rotation,
        paddingPct,
        bgHex: hasBg ? bgHex : null,
        wireframe: false,
      }),
    [rawSvg, colorMap, flipH, flipV, rotation, paddingPct, hasBg, bgHex]
  );

  const previewSvg = useMemo(
    () =>
      wireframe
        ? buildTransformedSvg(rawSvg, colorMap, {
            flipH,
            flipV,
            rotation,
            paddingPct,
            bgHex: hasBg ? bgHex : null,
            wireframe: true,
          })
        : exportSvg,
    [rawSvg, colorMap, flipH, flipV, rotation, paddingPct, hasBg, bgHex, wireframe, exportSvg]
  );

  const handleReset = () => {
    setColorMap({});
    setFlipH(false);
    setFlipV(false);
    setRotation(0);
    setPaddingPct(0);
    setHasBg(false);
    setWireframe(false);
  };

  const handleDownloadPng = async () => {
    const vb = parseViewBox(exportSvg);
    const outW = Math.max(256, Math.round(vb.w * 3));
    const outH = Math.max(256, Math.round(vb.h * 3));
    const url = URL.createObjectURL(
      new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' })
    );
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const cv = document.createElement('canvas');
      cv.width = outW;
      cv.height = outH;
      cv.getContext('2d')!.drawImage(img, 0, 0, outW, outH);
      cv.toBlob((b) => {
        if (b) {
          triggerDownload(b, `${fileName.replace(/\.[^.]+$/, '')}-edited.png`);
        }
      }, 'image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleSendToMerch = () => {
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(exportSvg)}`;
    setMockupLogo({ srcUrl: dataUrl, filename: fileName });
    navigate('/tools/mockup-generator');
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
            setRawSvg(await f.text());
            handleReset();
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Free Vector Editor</span>
          <h1>SVG Editor &amp; Color Swapper</h1>
          <p className="tool-lead">
            Recolor any SVG file online without opening Illustrator—swap palette hex codes, flip, rotate, adjust canvas padding, and export SVG or PNG.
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
            className="btn btn-secondary"
            onClick={handleSendToMerch}
          >
            <Shirt size={15} />
            Preview on Merch
          </button>
          <button
            type="button"
            id="svgedit-download-svg"
            className="btn btn-primary"
            onClick={() =>
              triggerDownload(
                new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' }),
                `${fileName.replace(/\.[^.]+$/, '')}-edited.svg`
              )
            }
          >
            <Download size={15} />
            Download SVG
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div className="tool-preview-header">
            <span className="stat-val">{fileName}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="stat-val">
                {detectedColors.length} colors · {(exportSvg.length / 1024).toFixed(1)} KB
              </span>
              <button
                type="button"
                className={`chip-btn ${wireframe ? 'active' : ''}`}
                onClick={() => setWireframe((v) => !v)}
              >
                Wireframe
              </button>
            </div>
          </div>

          <div
            id="svgedit-live-canvas"
            className="tool-preview-box checker-stage"
            style={{ minHeight: 360, padding: 28 }}
            dangerouslySetInnerHTML={{ __html: previewSvg }}
          />

          <div className="svg-code-panel">
            <label htmlFor="svgedit-raw-input" className="section-title">
              Paste or Edit Raw SVG Markup
            </label>
            <textarea
              id="svgedit-raw-input"
              className="svg-textarea svg-textarea-sm"
              value={rawSvg}
              onChange={(e) => {
                setRawSvg(e.target.value);
                setColorMap({});
              }}
              spellCheck={false}
            />
          </div>
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <div className="section-header">
              <h2 className="section-title">Recolor Swatches ({detectedColors.length})</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleReset}
              >
                <RotateCcw size={12} />
                Reset
              </button>
            </div>

            {detectedColors.length === 0 ? (
              <p className="slider-hint">No hex colors detected in this SVG.</p>
            ) : (
              <div className="palette-list">
                {detectedColors.map((origHex) => {
                  const curHex = colorMap[origHex] || origHex;
                  return (
                    <div key={origHex} className="swatch-row">
                      <label
                        className="swatch-picker-wrap"
                        style={{ backgroundColor: curHex }}
                        title={`Replace ${origHex}`}
                      >
                        <input
                          type="color"
                          className="swatch-color-input"
                          value={curHex}
                          onChange={(e) =>
                            setColorMap((prev) => ({
                              ...prev,
                              [origHex]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="swatch-info">
                        <span className="swatch-hex">{curHex.toUpperCase()}</span>
                        {curHex !== origHex && (
                          <span className="swatch-pct">was {origHex.toUpperCase()}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="control-section">
            <h2 className="section-title">Transform &amp; Framing</h2>
            <div className="preset-grid-2">
              <button
                type="button"
                className={`chip-btn ${flipH ? 'active' : ''}`}
                onClick={() => setFlipH((v) => !v)}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              >
                <FlipHorizontal size={13} />
                Flip H
              </button>
              <button
                type="button"
                className={`chip-btn ${flipV ? 'active' : ''}`}
                onClick={() => setFlipV((v) => !v)}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              >
                <FlipVertical size={13} />
                Flip V
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              >
                <RotateCw size={13} />
                Rotate ({rotation}°)
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => setRotation(0)}
              >
                Reset Angle
              </button>
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Canvas Padding</span>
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

            <div className="toggle-row">
              <span className="toggle-title">Solid Background Fill</span>
              <button
                type="button"
                role="switch"
                aria-checked={hasBg}
                className={`switch ${hasBg ? 'on' : ''}`}
                onClick={() => setHasBg((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
            {hasBg && (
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
          </div>

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDownloadPng}
            >
              <Download size={15} />
              Export 3× PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(exportSvg);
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
