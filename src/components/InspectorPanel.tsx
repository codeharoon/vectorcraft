'use client';

import React, { useState } from 'react';
import {
  Eraser,
  Eye,
  EyeOff,
  Merge,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type {
  BgRemovalMode,
  ExportPreset,
  PaletteColor,
  PaletteOverride,
  VectorizeOptions,
} from '../engine';

export type InspectorTab = 'geometry' | 'palette' | 'background';

interface InspectorPanelProps {
  options: VectorizeOptions;
  onUpdateOptions: (patch: Partial<VectorizeOptions>) => void;
  onResetOptions: () => void;
  palette: PaletteColor[];
  detectedBgId: number;
  overrides: Record<number, PaletteOverride>;
  onUpdateOverride: (colorId: number, patch: Partial<PaletteOverride>) => void;
  onMergeColors: (fromId: number, intoId: number) => void;
  onResetPalette: () => void;
  onTriggerUpload: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  options,
  onUpdateOptions,
  onResetOptions,
  palette,
  detectedBgId,
  overrides,
  onUpdateOverride,
  onMergeColors,
  onResetPalette,
  onTriggerUpload,
}) => {
  const [tab, setTab] = useState<InspectorTab>('geometry');
  const [mergeSourceId, setMergeSourceId] = useState<number | null>(null);

  const hasPaletteEdits = Object.keys(overrides).length > 0;
  const visibleSwatches = palette.filter(
    (p) => overrides[p.id]?.mergedInto === undefined
  );

  const cornerPreset = (val: number) => {
    onUpdateOptions({ cornerSharpness: val });
  };

  return (
    <aside className="inspector-sidebar" aria-label="Vectorization Controls">
      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          id="tab-geometry"
          role="tab"
          aria-selected={tab === 'geometry'}
          className={`inspector-tab ${tab === 'geometry' ? 'active' : ''}`}
          onClick={() => setTab('geometry')}
        >
          <SlidersHorizontal size={14} />
          Geometry
        </button>
        <button
          type="button"
          id="tab-palette"
          role="tab"
          aria-selected={tab === 'palette'}
          className={`inspector-tab ${tab === 'palette' ? 'active' : ''}`}
          onClick={() => setTab('palette')}
        >
          <Palette size={14} />
          Palette ({visibleSwatches.length})
        </button>
        <button
          type="button"
          id="tab-background"
          role="tab"
          aria-selected={tab === 'background'}
          className={`inspector-tab ${tab === 'background' ? 'active' : ''}`}
          onClick={() => setTab('background')}
        >
          <Eraser size={14} />
          BG & Style
        </button>
      </div>

      <div className="inspector-scroll">
        {/* Upload / Drop Box */}
        <div
          id="sidebar-upload-box"
          className="upload-box"
          role="button"
          tabIndex={0}
          onClick={onTriggerUpload}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onTriggerUpload();
          }}
        >
          <div className="upload-icon">
            <Upload size={16} />
          </div>
          <div>
            <div className="upload-text-title">Drop, paste (Ctrl+V), or upload</div>
            <div className="upload-text-sub">PNG, JPG, WebP, GIF, BMP · 100% local</div>
          </div>
        </div>

        {tab === 'geometry' && (
          <>
            <div className="control-section">
              <div className="section-header">
                <h3 className="section-title">Color Quantization</h3>
                <button
                  type="button"
                  id="reset-options-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={onResetOptions}
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              </div>

              <div className="toggle-row">
                <div className="toggle-text">
                  <span className="toggle-title">Auto-Detect Colors</span>
                  <span className="toggle-desc">
                    Automatically finds flat palette modes
                  </span>
                </div>
                <button
                  type="button"
                  id="toggle-auto-colors"
                  role="switch"
                  aria-checked={options.autoColors}
                  className={`switch ${options.autoColors ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateOptions({
                      autoColors: !options.autoColors,
                      colorCount: options.autoColors
                        ? Math.max(2, palette.length)
                        : options.colorCount,
                    })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>

              {!options.autoColors && (
                <div className="slider-field">
                  <div className="slider-top">
                    <span className="slider-label">Palette Colors</span>
                    <span className="slider-value">{options.colorCount}</span>
                  </div>
                  <input
                    id="slider-color-count"
                    type="range"
                    min={2}
                    max={24}
                    value={options.colorCount}
                    className="studio-range"
                    onChange={(e) =>
                      onUpdateOptions({ colorCount: Number(e.target.value) })
                    }
                  />
                </div>
              )}

              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Speckle Cleanup</span>
                  <span className="slider-value">{options.speckleFilter} px²</span>
                </div>
                <input
                  id="slider-speckle"
                  type="range"
                  min={0}
                  max={48}
                  value={options.speckleFilter}
                  className="studio-range"
                  onChange={(e) =>
                    onUpdateOptions({ speckleFilter: Number(e.target.value) })
                  }
                />
                <p className="slider-hint">
                  Absorbs stray JPEG dust and tiny isolated pixel islands.
                </p>
              </div>
            </div>

            <div className="control-section">
              <div className="section-header">
                <h3 className="section-title">Curves & Corners</h3>
              </div>

              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Corner Sharpness</span>
                  <span className="slider-value">{options.cornerSharpness}%</span>
                </div>
                <input
                  id="slider-corners"
                  type="range"
                  min={0}
                  max={100}
                  value={options.cornerSharpness}
                  className="studio-range"
                  onChange={(e) =>
                    onUpdateOptions({ cornerSharpness: Number(e.target.value) })
                  }
                />
                <div className="preset-grid">
                  <button
                    type="button"
                    className={`chip-btn ${options.cornerSharpness <= 30 ? 'active' : ''}`}
                    onClick={() => cornerPreset(22)}
                  >
                    Smooth
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${
                      options.cornerSharpness > 30 && options.cornerSharpness < 80
                        ? 'active'
                        : ''
                    }`}
                    onClick={() => cornerPreset(58)}
                  >
                    Balanced
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${options.cornerSharpness >= 80 ? 'active' : ''}`}
                    onClick={() => cornerPreset(88)}
                  >
                    Crisp
                  </button>
                </div>
              </div>

              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Curve Smoothing</span>
                  <span className="slider-value">{options.smoothing}%</span>
                </div>
                <input
                  id="slider-smoothing"
                  type="range"
                  min={0}
                  max={100}
                  value={options.smoothing}
                  className="studio-range"
                  onChange={(e) =>
                    onUpdateOptions({ smoothing: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-field">
                <div className="slider-top">
                  <span className="slider-label">Path Precision</span>
                  <span className="slider-value">{options.pathPrecision}%</span>
                </div>
                <input
                  id="slider-precision"
                  type="range"
                  min={10}
                  max={100}
                  value={options.pathPrecision}
                  className="studio-range"
                  onChange={(e) =>
                    onUpdateOptions({ pathPrecision: Number(e.target.value) })
                  }
                />
                <p className="slider-hint">
                  Higher values preserve fine detail; lower values use fewer nodes.
                </p>
              </div>
            </div>

            <div className="control-section">
              <div className="section-header">
                <h3 className="section-title">Trace Resolution</h3>
              </div>
              <div className="preset-grid">
                {[
                  { label: 'Fast 520px', val: 520 },
                  { label: 'High 760px', val: 760 },
                  { label: 'Ultra 1024px', val: 1024 },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    className={`chip-btn ${
                      options.maxDimension === item.val ? 'active' : ''
                    }`}
                    onClick={() => onUpdateOptions({ maxDimension: item.val })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'palette' && (
          <div className="control-section">
            <div className="section-header">
              <h3 className="section-title">Active Color Layers</h3>
              {hasPaletteEdits && (
                <button
                  type="button"
                  id="reset-palette-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMergeSourceId(null);
                    onResetPalette();
                  }}
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              )}
            </div>

            <p className="slider-hint">
              Click any swatch to recolor, toggle visibility, or merge similar colors into a single unified shape.
            </p>

            {mergeSourceId !== null && (
              <div className="merge-banner">
                <span>Click another swatch to merge into</span>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setMergeSourceId(null)}
                  title="Cancel merge"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="palette-list">
              {visibleSwatches.map((swatch) => {
                const ov = overrides[swatch.id];
                const activeHex = ov?.hex || swatch.hex;
                const isHidden = Boolean(ov?.hidden);
                const isBgRemovedByColor =
                  options.removeBackground &&
                  options.bgMode === 'color' &&
                  swatch.id === detectedBgId;
                const isMergeSrc = mergeSourceId === swatch.id;
                const isMergeTarget =
                  mergeSourceId !== null && mergeSourceId !== swatch.id;

                return (
                  <div
                    key={swatch.id}
                    className={`swatch-row ${
                      isHidden || isBgRemovedByColor ? 'hidden-swatch' : ''
                    } ${isMergeSrc ? 'merge-source' : ''} ${
                      isMergeTarget ? 'merge-target' : ''
                    }`}
                    onClick={() => {
                      if (isMergeTarget && mergeSourceId !== null) {
                        onMergeColors(mergeSourceId, swatch.id);
                        setMergeSourceId(null);
                      }
                    }}
                  >
                    <label
                      className="swatch-picker-wrap"
                      style={{ backgroundColor: activeHex }}
                      title="Click to recolor this layer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="color"
                        className="swatch-color-input"
                        value={activeHex}
                        onChange={(e) =>
                          onUpdateOverride(swatch.id, { hex: e.target.value })
                        }
                      />
                    </label>

                    <div className="swatch-info">
                      <div className="swatch-meta">
                        <span className="swatch-hex">{activeHex}</span>
                        {swatch.id === detectedBgId && (
                          <span className="swatch-tag">BG</span>
                        )}
                        <span className="swatch-pct">
                          {swatch.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="swatch-bar-track">
                        <div
                          className="swatch-bar-fill"
                          style={{
                            width: `${Math.max(4, Math.min(100, swatch.percentage))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className="swatch-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className={`btn-icon ${isMergeSrc ? 'active' : ''}`}
                        title="Merge into another color"
                        onClick={() =>
                          setMergeSourceId((prev) =>
                            prev === swatch.id ? null : swatch.id
                          )
                        }
                      >
                        <Merge size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title={isHidden ? 'Show layer' : 'Hide layer'}
                        onClick={() =>
                          onUpdateOverride(swatch.id, { hidden: !isHidden })
                        }
                      >
                        {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'background' && (
          <>
            <div className="control-section">
              <div className="section-header">
                <h3 className="section-title">Background Removal</h3>
              </div>

              <div className="toggle-row">
                <div className="toggle-text">
                  <span className="toggle-title">Remove Background</span>
                  <span className="toggle-desc">
                    {detectedBgId >= 0
                      ? 'Auto-detected outer canvas color'
                      : 'No uniform border background detected'}
                  </span>
                </div>
                <button
                  type="button"
                  id="toggle-remove-bg"
                  role="switch"
                  aria-checked={options.removeBackground}
                  className={`switch ${options.removeBackground ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateOptions({ removeBackground: !options.removeBackground })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>

              <div className="preset-grid-2">
                {(
                  [
                    { id: 'flood', label: 'Outer Mask (Flood)' },
                    { id: 'color', label: 'Whole Color' },
                  ] as Array<{ id: BgRemovalMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`chip-btn ${options.bgMode === mode.id ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateOptions({ bgMode: mode.id, removeBackground: true })
                    }
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <p className="slider-hint">
                Outer Mask strips only border-connected background pixels while keeping interior white highlights intact.
              </p>
            </div>

            <div className="control-section">
              <div className="section-header">
                <h3 className="section-title">Output Geometry Preset</h3>
              </div>

              <div className="preset-grid">
                {(
                  [
                    { id: 'standard', label: 'Standard' },
                    { id: 'exact', label: 'No-Overlap' },
                    { id: 'cutting', label: 'Cut / Laser' },
                  ] as Array<{ id: ExportPreset; label: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    id={`preset-${p.id}`}
                    className={`chip-btn ${options.preset === p.id ? 'active' : ''}`}
                    onClick={() => onUpdateOptions({ preset: p.id })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {options.preset === 'standard' && (
                <div className="slider-field">
                  <div className="slider-top">
                    <span className="slider-label">Anti-Seam Hairline</span>
                    <span className="slider-value">
                      {options.antiGapStroke.toFixed(2)} px
                    </span>
                  </div>
                  <input
                    id="slider-antigap"
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.05}
                    value={options.antiGapStroke}
                    className="studio-range"
                    onChange={(e) =>
                      onUpdateOptions({ antiGapStroke: Number(e.target.value) })
                    }
                  />
                  <p className="slider-hint">
                    Eliminates sub-pixel browser antialiasing seams between shared edges.
                  </p>
                </div>
              )}

              {options.preset === 'cutting' && (
                <p className="slider-hint">
                  Cutting & Engraving draws outlines as thin strokes with no fill, ideal for LightBurn, Cricut, vinyl, and CNC.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
