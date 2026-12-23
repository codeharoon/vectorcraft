'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Download, Shirt, X } from 'lucide-react';
import {
  buildSvgString,
  exportCleanPng,
  exportDxf,
  exportVectorEps,
  exportVectorPdf,
  exportViaApi,
  triggerDownload,
  type ExportPreset,
  type PaletteOverride,
  type VectorizeOptions,
  type VectorResult,
} from '../engine';
import { useTransfer } from '../context/TransferContext';

export type ExportFormat = 'svg' | 'dxf' | 'pdf' | 'eps' | 'png';

interface ExportModalProps {
  result: VectorResult;
  jobId: string | null;
  options: VectorizeOptions;
  overrides: Record<number, PaletteOverride>;
  baseName: string;
  initialPreset: ExportPreset;
  initialFormat?: ExportFormat;
  antiGapStroke: number;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  result,
  jobId,
  options,
  overrides,
  baseName,
  initialPreset,
  initialFormat = 'svg',
  antiGapStroke,
  onClose,
}) => {
  const router = useRouter();
  const { setMockupLogo } = useTransfer();

  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [preset, setPreset] = useState<ExportPreset>(initialPreset);
  const [prettySvg, setPrettySvg] = useState(true);
  const [pngScale, setPngScale] = useState<number>(2);
  const [pngTransparent, setPngTransparent] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const cleanStem = baseName.replace(/\.[^.]+$/, '') || 'vectorcraft';

  const handleCopySvg = async () => {
    const svg = buildSvgString(
      result.width,
      result.height,
      result.layers,
      preset,
      antiGapStroke,
      prettySvg
    );
    await navigator.clipboard.writeText(svg);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePreviewOnMerch = () => {
    const svg = buildSvgString(
      result.width,
      result.height,
      result.layers,
      preset,
      antiGapStroke,
      false
    );
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    setMockupLogo({ srcUrl: dataUrl, filename: `${cleanStem}.svg` });
    onClose();
    router.push('/tools/mockup-generator');
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      if (jobId) {
        const blob = await exportViaApi(jobId, format, {
          options,
          overrides,
          preset,
          pretty: prettySvg,
          pngScale,
          pngBgHex: pngTransparent ? null : '#ffffff',
          filename: baseName,
        });
        const suffix = format === 'png' ? `-${pngScale}x.png` : `.${format}`;
        triggerDownload(blob, `${cleanStem}${suffix}`);
        return;
      }

      if (format === 'svg') {
        const svg = buildSvgString(
          result.width,
          result.height,
          result.layers,
          preset,
          antiGapStroke,
          prettySvg
        );
        triggerDownload(
          new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
          `${cleanStem}.svg`
        );
      } else if (format === 'dxf') {
        triggerDownload(exportDxf(result), `${cleanStem}.dxf`);
      } else if (format === 'pdf') {
        triggerDownload(exportVectorPdf(result, preset), `${cleanStem}.pdf`);
      } else if (format === 'eps') {
        triggerDownload(exportVectorEps(result, preset), `${cleanStem}.eps`);
      } else if (format === 'png') {
        const blob = await exportCleanPng(
          result,
          pngScale,
          pngTransparent ? null : '#ffffff'
        );
        triggerDownload(blob, `${cleanStem}-${pngScale}x.png`);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Export Vector Artwork</h2>
          <button
            type="button"
            id="close-export-modal"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close export modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="format-grid format-grid-5">
            {(
              [
                { id: 'svg', ext: 'SVG', sub: 'Web & UI' },
                { id: 'pdf', ext: 'PDF', sub: 'Vector Print' },
                { id: 'eps', ext: 'EPS', sub: 'PostScript' },
                { id: 'dxf', ext: 'DXF', sub: 'CAD / Laser' },
                { id: 'png', ext: 'PNG', sub: 'Clean Raster' },
              ] as Array<{ id: ExportFormat; ext: string; sub: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                id={`format-${f.id}`}
                className={`format-card ${format === f.id ? 'active' : ''}`}
                onClick={() => setFormat(f.id)}
              >
                <span className="format-ext">{f.ext}</span>
                <span className="format-sub">{f.sub}</span>
              </button>
            ))}
          </div>

          {(format === 'svg' || format === 'pdf' || format === 'eps') && (
            <div className="control-section" style={{ paddingBottom: 0, borderBottom: 'none' }}>
              <span className="section-title">Drawing Mode</span>
              <div className="preset-grid">
                {(
                  [
                    { id: 'standard', label: 'Standard Fill' },
                    { id: 'exact', label: 'Exact Cutout' },
                    { id: 'cutting', label: 'Cutting Strokes' },
                  ] as Array<{ id: ExportPreset; label: string }>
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
              {format === 'eps' && (
                <p className="slider-hint" style={{ marginTop: 4 }}>
                  Exports standards-compliant Encapsulated PostScript (EPSF-3.0) with native cubic Bezier operators for Adobe Illustrator, CorelDRAW, and print shops.
                </p>
              )}
              {format === 'svg' && (
                <div className="toggle-row" style={{ marginTop: 6 }}>
                  <div className="toggle-text">
                    <span className="toggle-title">Formatted XML</span>
                    <span className="toggle-desc">
                      Readable indentation vs minified single-line SVG
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prettySvg}
                    className={`switch ${prettySvg ? 'on' : ''}`}
                    onClick={() => setPrettySvg((v) => !v)}
                  >
                    <span className="switch-knob" />
                  </button>
                </div>
              )}
            </div>
          )}

          {format === 'dxf' && (
            <p className="slider-hint">
              Exports AutoCAD R2000 ASCII DXF with color-separated layers and closed{' '}
              <code>LWPOLYLINE</code> contours via Python FastAPI for LightBurn, Cricut, Fusion 360, and CNC software.
            </p>
          )}

          {format === 'png' && (
            <div className="control-section" style={{ paddingBottom: 0, borderBottom: 'none' }}>
              <span className="section-title">Upscale Multiplier</span>
              <div className="preset-grid">
                {[1, 2, 4].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    className={`chip-btn ${pngScale === scale ? 'active' : ''}`}
                    onClick={() => setPngScale(scale)}
                  >
                    {scale}× ({result.width * scale}×{result.height * scale})
                  </button>
                ))}
              </div>
              <div className="toggle-row" style={{ marginTop: 6 }}>
                <span className="toggle-title">Transparent Background</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pngTransparent}
                  className={`switch ${pngTransparent ? 'on' : ''}`}
                  onClick={() => setPngTransparent((v) => !v)}
                >
                  <span className="switch-knob" />
                </button>
              </div>
            </div>
          )}

          <div className="export-summary">
            <span>
              <strong>{result.stats.colors}</strong> color layers ·{' '}
              <strong>{result.stats.shapes}</strong> shapes ·{' '}
              <strong>{result.stats.anchors.toLocaleString()}</strong> anchor nodes
            </span>
            <span className="stat-val">
              {result.width} × {result.height}
            </span>
          </div>
        </div>

        <div className="modal-footer">
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              id="copy-svg-btn"
              className="btn btn-secondary btn-sm"
              onClick={handleCopySvg}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy SVG'}
            </button>
            <button
              type="button"
              id="preview-merch-btn"
              className="btn btn-secondary btn-sm"
              onClick={handlePreviewOnMerch}
            >
              <Shirt size={14} />
              Preview on Merch
            </button>
          </div>

          <button
            type="button"
            id="confirm-export-btn"
            className="btn btn-primary"
            disabled={downloading}
            onClick={handleDownload}
          >
            <Download size={15} />
            {downloading ? 'Exporting…' : `Download .${format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
