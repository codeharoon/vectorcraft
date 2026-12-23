import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { apiOptimizeSvg, type SvgOptimizeResult } from '../../engine/toolsApi';
import { usePageSeo } from '../../hooks/usePageSeo';

const SAMPLE_DIRTY_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Created with Example Vector Editor v24.1 -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200.00000 200.00000" width="200.00000" height="200.00000">
  <metadata>Editor export metadata payload</metadata>
  <title>Geometric Emblem</title>
  <g></g>
  <g data-name="Outer Shield">
    <path d="M 100.00000 18.12345 L 172.45678 52.98765 L 158.11111 142.33333 L 100.00000 184.77777 L 41.88888 142.33333 L 27.54321 52.98765 Z" fill="#171614" />
  </g>
  <g data-name="Inner Accent">
    <circle cx="100.00000" cy="96.50000" r="36.25000" fill="#d44726" />
    <path d="M 84.12345 96.50000 L 96.44444 109.88888 L 120.77777 82.11111" fill="none" stroke="#ffffff" stroke-width="9.00000" stroke-linecap="round" stroke-linejoin="round" />
  </g>
</svg>`;

export const SvgOptimizerPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);

  usePageSeo({
    title: 'SVG Optimizer & Minifier — Compress & Clean SVG Code | VectorCraft',
    description:
      'Minify and clean SVG files online by stripping editor metadata, comments, empty groups, and excessive decimal precision. See live byte savings.',
    path: '/tools/svg-optimizer',
  });

  const [inputSvg, setInputSvg] = useState(SAMPLE_DIRTY_SVG);
  const [precision, setPrecision] = useState(2);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [stripComments, setStripComments] = useState(true);
  const [collapseWhitespace, setCollapseWhitespace] = useState(true);
  const [result, setResult] = useState<SvgOptimizeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!inputSvg.trim()) return;
    let cancelled = false;
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiOptimizeSvg({
          svg: inputSvg,
          precision,
          stripMetadata,
          stripComments,
          collapseWhitespace,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Invalid SVG');
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inputSvg, precision, stripMetadata, stripComments, collapseWhitespace]);

  const handleFile = async (file?: File) => {
    if (!file) return;
    const txt = await file.text();
    setInputSvg(txt);
  };

  return (
    <main className="tool-page">
      <input
        ref={fileRef}
        type="file"
        accept=".svg,image/svg+xml"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Developer Utility</span>
          <h1>SVG Optimizer &amp; Minifier</h1>
          <p className="tool-lead">
            Strip bloated Illustrator/Inkscape metadata, comments, empty groups, and redundant decimal digits to shrink SVG files instantly.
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
            className="btn btn-primary"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              triggerDownload(
                new Blob([result.optimizedSvg], { type: 'image/svg+xml;charset=utf-8' }),
                'optimized.svg'
              );
            }}
          >
            <Download size={15} />
            Download Minified SVG
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          {result && (
            <div className="savings-banner" id="svg-savings-banner">
              <span>
                <strong>{result.originalBytes.toLocaleString()} B</strong> →{' '}
                <strong>{result.optimizedBytes.toLocaleString()} B</strong>
              </span>
              <span className="savings-pill">
                {result.savingsPercent >= 0
                  ? `Saved ${result.savingsPercent}%`
                  : `${Math.abs(result.savingsPercent)}% larger`}
              </span>
              <span>{result.elementCount} vector shapes</span>
            </div>
          )}

          <div className="tool-dual-grid">
            <div className="svg-code-panel">
              <label htmlFor="svg-input-area" className="section-title">
                Input SVG Markup
              </label>
              <textarea
                id="svg-input-area"
                className="svg-textarea"
                value={inputSvg}
                onChange={(e) => setInputSvg(e.target.value)}
                spellCheck={false}
              />
            </div>

            <div className="svg-code-panel">
              <span className="section-title">Optimized Preview</span>
              <div
                className="tool-preview-box checker-stage"
                style={{ minHeight: 220, padding: 20 }}
                dangerouslySetInnerHTML={{
                  __html: result?.optimizedSvg || '',
                }}
              />
              {result && (
                <textarea
                  id="svg-output-area"
                  readOnly
                  className="svg-textarea svg-textarea-sm"
                  value={result.optimizedSvg}
                />
              )}
            </div>
          </div>
          {error && <p className="tool-error">{error}</p>}
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Coordinate Precision</span>
                <span className="slider-value">{precision} decimals</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                value={precision}
                className="studio-range"
                onChange={(e) => setPrecision(Number(e.target.value))}
              />
              <p className="slider-hint">
                1–2 decimal places keeps geometry visually identical while cutting size by 25–50%.
              </p>
            </div>
          </div>

          <div className="control-section">
            <div className="toggle-row">
              <span className="toggle-title">Strip Editor Metadata</span>
              <button
                type="button"
                role="switch"
                aria-checked={stripMetadata}
                className={`switch ${stripMetadata ? 'on' : ''}`}
                onClick={() => setStripMetadata((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
            <div className="toggle-row">
              <span className="toggle-title">Remove XML Comments</span>
              <button
                type="button"
                role="switch"
                aria-checked={stripComments}
                className={`switch ${stripComments ? 'on' : ''}`}
                onClick={() => setStripComments((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>
            <div className="toggle-row">
              <span className="toggle-title">Collapse Whitespace</span>
              <button
                type="button"
                role="switch"
                aria-checked={collapseWhitespace}
                className={`switch ${collapseWhitespace ? 'on' : ''}`}
                onClick={() => setCollapseWhitespace((v) => !v)}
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
                await navigator.clipboard.writeText(result.optimizedSvg);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied Optimized SVG' : 'Copy Optimized SVG'}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
