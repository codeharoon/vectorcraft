'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  Maximize2,
  MoveHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LoadedImage, VectorResult } from '../engine';

export type ViewMode = 'split' | 'vector' | 'pixels' | 'outlines';
export type StageBackdrop = 'checker' | 'light' | 'dark';

interface CanvasStageProps {
  loadedImage: LoadedImage | null;
  result: VectorResult | null;
  viewMode: ViewMode;
  showNodes: boolean;
  isProcessing: boolean;
  antiGapStroke: number;
  isCuttingPreset: boolean;
  engineMode: 'fastapi' | 'browser';
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  loadedImage,
  result,
  viewMode,
  showNodes,
  isProcessing,
  antiGapStroke,
  isCuttingPreset,
  engineMode,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [splitPos, setSplitPos] = useState(50); // percentage 0..100
  const [backdrop, setBackdrop] = useState<StageBackdrop>('checker');
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Reset pan/zoom when image changes
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSplitPos(50);
  }, [loadedImage?.srcUrl]);

  const clampZoom = (z: number) => Math.max(0.4, Math.min(12, z));

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      setZoom((prev) => clampZoom(prev * factor));
    };
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNative);
  }, []);

  const handlePointerDownStage = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('[data-split-handle]')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan]
  );

  const handlePointerMoveStage = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDraggingSplit && frameRef.current) {
        const rect = frameRef.current.getBoundingClientRect();
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setSplitPos(Math.max(2, Math.min(98, pct)));
        return;
      }
      if (!isPanning) return;
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
    },
    [isDraggingSplit, isPanning]
  );

  const handlePointerUpStage = useCallback(() => {
    setIsPanning(false);
    setIsDraggingSplit(false);
  }, []);

  const handleSplitPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      viewportRef.current?.setPointerCapture(e.pointerId);
      setIsDraggingSplit(true);
    },
    []
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Compute responsive display box preserving aspect ratio
  const aspect = useMemo(() => {
    if (result) return result.width / result.height;
    if (loadedImage) return loadedImage.naturalWidth / loadedImage.naturalHeight;
    return 1;
  }, [result, loadedImage]);

  const frameStyle = useMemo<React.CSSProperties>(() => {
    const baseMax = 430;
    if (aspect >= 1) {
      return { width: `${baseMax}px`, height: `${Math.round(baseMax / aspect)}px` };
    }
    return { width: `${Math.round(baseMax * aspect)}px`, height: `${baseMax}px` };
  }, [aspect]);

  // Collect sampled anchor points for optional Nodes inspection overlay
  const anchorNodes = useMemo(() => {
    if (!result || (!showNodes && viewMode !== 'outlines')) return [];
    const pts: Array<{ x: number; y: number; corner: boolean }> = [];
    const cap = 2800;
    for (const layer of result.layers) {
      for (const c of layer.contours) {
        for (const seg of c.segments) {
          pts.push({ x: seg.to.x, y: seg.to.y, corner: seg.type === 'L' });
          if (pts.length >= cap) return pts;
        }
      }
    }
    return pts;
  }, [result, showNodes, viewMode]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <section className="stage-column" aria-label="Vector Inspection Canvas">
      <div
        ref={viewportRef}
        id="stage-viewport"
        className={`stage-viewport backdrop-${backdrop} ${isPanning ? 'panning' : ''}`}
        onPointerDown={handlePointerDownStage}
        onPointerMove={handlePointerMoveStage}
        onPointerUp={handlePointerUpStage}
        onPointerCancel={handlePointerUpStage}
        onDoubleClick={resetView}
      >
        {isProcessing && (
          <div className="processing-toast" role="status">
            <Loader2 size={14} className="spin" />
            Tracing geometry…
          </div>
        )}

        {viewMode === 'split' && loadedImage && (
          <>
            <span className="stage-pill-label stage-pill-left">Original Pixels</span>
            <span className="stage-pill-label stage-pill-right">Vector Paths</span>
          </>
        )}

        {viewMode === 'outlines' && (
          <span className="stage-pill-label stage-pill-left">
            Vector Wireframe{showNodes ? ' + Anchor Nodes' : ''}
          </span>
        )}

        {loadedImage && (
          <div
            className="artwork-transform"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            <div ref={frameRef} className="artwork-frame" style={frameStyle}>
              {/* Original Pixels Layer */}
              {(viewMode === 'pixels' || viewMode === 'split') && (
                <div
                  className="artwork-layer"
                  style={
                    viewMode === 'split'
                      ? { clipPath: `inset(0 ${100 - splitPos}% 0 0)` }
                      : undefined
                  }
                >
                  <img
                    src={loadedImage.srcUrl}
                    alt={loadedImage.name}
                    draggable={false}
                    className={`artwork-raster ${zoom >= 1.6 ? 'pixelated' : ''}`}
                  />
                </div>
              )}

              {/* Vector Layer */}
              {result && viewMode !== 'pixels' && (
                <div
                  className="artwork-layer"
                  style={
                    viewMode === 'split'
                      ? { clipPath: `inset(0 0 0 ${splitPos}%)` }
                      : undefined
                  }
                >
                  <svg
                    className="artwork-svg"
                    viewBox={`0 0 ${result.width} ${result.height}`}
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    {viewMode === 'outlines' ? (
                      <>
                        {result.layers.map((layer) => (
                          <path
                            key={layer.colorId}
                            d={layer.pathData}
                            fill={layer.hex}
                            fillOpacity={0.14}
                            stroke="#1f5ba8"
                            strokeWidth={1.15}
                            vectorEffect="non-scaling-stroke"
                            fillRule="evenodd"
                          />
                        ))}
                      </>
                    ) : (
                      <>
                        {result.layers.map((layer) => (
                          <path
                            key={layer.colorId}
                            d={layer.pathData}
                            fill={isCuttingPreset ? 'none' : layer.hex}
                            stroke={
                              isCuttingPreset
                                ? layer.hex
                                : antiGapStroke > 0
                                  ? layer.hex
                                  : 'none'
                            }
                            strokeWidth={
                              isCuttingPreset ? 0.75 : antiGapStroke > 0 ? antiGapStroke : 0
                            }
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            fillRule="evenodd"
                          />
                        ))}
                      </>
                    )}

                    {/* Optional Anchor Nodes Overlay */}
                    {showNodes &&
                      anchorNodes.map((pt, idx) => (
                        <circle
                          key={idx}
                          cx={pt.x}
                          cy={pt.y}
                          r={Math.max(1.2, 2.4 / zoom)}
                          fill={pt.corner ? '#d44726' : '#ffffff'}
                          stroke="#1f5ba8"
                          strokeWidth={Math.max(0.55, 1.1 / zoom)}
                        />
                      ))}
                  </svg>
                </div>
              )}

              {/* Split Curtain Handle */}
              {viewMode === 'split' && (
                <div
                  className="split-line"
                  data-split-handle="true"
                  style={{ left: `${splitPos}%` }}
                  onPointerDown={handleSplitPointerDown}
                >
                  <div
                    id="split-slider-handle"
                    className="split-handle"
                    data-split-handle="true"
                    title="Drag to compare pixels and vectors"
                  >
                    <MoveHorizontal size={16} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Telemetry & Zoom Strip */}
      <footer className="stage-footer">
        <div className="telemetry-group">
          {loadedImage && (
            <span className="stat-item" title={loadedImage.name}>
              <strong
                className="stat-val"
                style={{
                  maxWidth: 165,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  display: 'inline-block',
                }}
              >
                {loadedImage.name}
              </strong>
              <span>
                {loadedImage.naturalWidth} × {loadedImage.naturalHeight}
              </span>
            </span>
          )}
          {result && (
            <>
              <span className="stat-item">
                Shapes <span className="stat-val">{result.stats.shapes}</span>
              </span>
              <span className="stat-item">
                Anchors <span className="stat-val">{result.stats.anchors.toLocaleString()}</span>
              </span>
              <span className="stat-item">
                SVG <span className="stat-val">{formatBytes(result.stats.svgBytes)}</span>
              </span>
              <span className="stat-item">
                Traced in <span className="stat-val">{result.stats.durationMs} ms</span>
              </span>
              <span
                id="engine-status-badge"
                className="stat-item"
                style={{
                  padding: '2px 7px',
                  borderRadius: 5,
                  background: engineMode === 'fastapi' ? '#e7f5ee' : 'var(--bg-subtle)',
                  color: engineMode === 'fastapi' ? '#1f7a4d' : 'var(--ink-secondary)',
                  fontWeight: 600,
                  fontSize: 11,
                  flexShrink: 0,
                }}
              >
                {engineMode === 'fastapi' ? 'Python FastAPI' : 'Browser Engine'}
              </span>
            </>
          )}
        </div>

        <div className="stage-controls">
          <div className="backdrop-switcher" role="group" aria-label="Canvas backdrop">
            <button
              type="button"
              id="backdrop-checker"
              className={`backdrop-dot checker ${backdrop === 'checker' ? 'active' : ''}`}
              title="Transparency checkerboard"
              onClick={() => setBackdrop('checker')}
            />
            <button
              type="button"
              id="backdrop-light"
              className={`backdrop-dot light ${backdrop === 'light' ? 'active' : ''}`}
              title="Light paper backdrop"
              onClick={() => setBackdrop('light')}
            />
            <button
              type="button"
              id="backdrop-dark"
              className={`backdrop-dot dark ${backdrop === 'dark' ? 'active' : ''}`}
              title="Dark studio backdrop"
              onClick={() => setBackdrop('dark')}
            />
          </div>

          <div className="zoom-box">
            <button
              type="button"
              id="zoom-out-btn"
              className="btn-icon"
              title="Zoom out"
              onClick={() => setZoom((z) => clampZoom(z / 1.35))}
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              id="zoom-reset-btn"
              className="zoom-readout"
              title="Reset zoom to 100%"
              onClick={resetView}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              id="zoom-in-btn"
              className="btn-icon"
              title="Zoom in"
              onClick={() => setZoom((z) => clampZoom(z * 1.35))}
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              id="zoom-fit-btn"
              className="btn-icon"
              title="Fit to screen"
              onClick={resetView}
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
};
