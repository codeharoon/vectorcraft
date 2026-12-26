'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  Loader2,
  Maximize2,
  Merge,
  MoveHorizontal,
  Palette,
  Redo2,
  RotateCcw,
  Scan,
  Shapes,
  Spline,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  checkBackendHealth,
  DEFAULT_OPTIONS,
  loadImageFromUrl,
  quantizeLoadedImage,
  retraceViaApi,
  traceQuantizedGrid,
  vectorizeViaApi,
  type BgRemovalMode,
  type ExportPreset,
  type LoadedImage,
  type PaletteOverride,
  type QuantizedGrid,
  type VectorizeOptions,
  type VectorResult,
} from '@/engine';
import { useTransfer } from '@/context/TransferContext';
import { DEMO_IMAGES } from '@/components/VectorizerStudio';
import { ExportModal, type ExportFormat } from '@/components/ExportModal';

type EditorViewMode = 'compare' | 'vector' | 'outlines';
type RefineSection = null | 'background' | 'palette' | 'regions' | 'geometry' | 'corners';

interface HistorySnapshot {
  options: VectorizeOptions;
  overrides: Record<number, PaletteOverride>;
}

function cloneSnapshot(
  options: VectorizeOptions,
  overrides: Record<number, PaletteOverride>,
): HistorySnapshot {
  const ovCopy: Record<number, PaletteOverride> = {};
  for (const [k, v] of Object.entries(overrides)) {
    ovCopy[Number(k)] = { ...v };
  }
  return { options: { ...options }, overrides: ovCopy };
}

export function FullscreenVectorEditor() {
  const router = useRouter();
  const { pending, consumeTransfer } = useTransfer();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const gridCacheRef = useRef<{ grid: QuantizedGrid; quantizeMs: number } | null>(null);
  const didInitRef = useRef(false);

  const [returnPath, setReturnPath] = useState<string>('/');
  const [defaultExportFormat, setDefaultExportFormat] = useState<ExportFormat>('svg');

  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [options, setOptions] = useState<VectorizeOptions>(DEFAULT_OPTIONS);
  const [overrides, setOverrides] = useState<Record<number, PaletteOverride>>({});

  // Undo / Redo history stack
  const [history, setHistory] = useState<HistorySnapshot[]>([
    cloneSnapshot(DEFAULT_OPTIONS, {}),
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [viewMode, setViewMode] = useState<EditorViewMode>('vector');
  const [showNodes, setShowNodes] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<RefineSection>(null);
  const [mergeSourceId, setMergeSourceId] = useState<number | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);

  const [engineMode, setEngineMode] = useState<'fastapi' | 'browser'>('fastapi');
  const [backendReady, setBackendReady] = useState<boolean | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [result, setResult] = useState<VectorResult | null>(null);

  // Canvas zoom / pan / compare split
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [splitPos, setSplitPos] = useState(50);
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Probe FastAPI backend health once
  useEffect(() => {
    let active = true;
    checkBackendHealth().then((health) => {
      if (!active) return;
      const up = Boolean(health && health.status === 'ok');
      setBackendReady(up);
      setEngineMode(up ? 'fastapi' : 'browser');
    });
    return () => {
      active = false;
    };
  }, []);

  const pushHistory = useCallback(
    (nextOpts: VectorizeOptions, nextOverrides: Record<number, PaletteOverride>) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const next = [...sliced, cloneSnapshot(nextOpts, nextOverrides)].slice(-30);
        setHistoryIdx(next.length - 1);
        return next;
      });
    },
    [historyIdx],
  );

  const updateOptions = useCallback(
    (patch: Partial<VectorizeOptions>) => {
      setOptions((prev) => {
        const next = { ...prev, ...patch };
        pushHistory(next, overrides);
        return next;
      });
    },
    [overrides, pushHistory],
  );

  const updateOverride = useCallback(
    (colorId: number, patch: Partial<PaletteOverride>) => {
      setOverrides((prev) => {
        const next = {
          ...prev,
          [colorId]: { ...(prev[colorId] || {}), ...patch },
        };
        pushHistory(options, next);
        return next;
      });
    },
    [options, pushHistory],
  );

  const handleMergeColors = useCallback(
    (fromId: number, intoId: number) => {
      if (fromId === intoId) return;
      setOverrides((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          const cid = Number(key);
          if (next[cid]?.mergedInto === fromId) {
            next[cid] = { ...next[cid], mergedInto: intoId };
          }
        }
        next[fromId] = { ...(next[fromId] || {}), mergedInto: intoId };
        pushHistory(options, next);
        return next;
      });
    },
    [options, pushHistory],
  );

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    const nextIdx = historyIdx - 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    setOptions({ ...snap.options });
    setOverrides({ ...snap.overrides });
  }, [canUndo, history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const nextIdx = historyIdx + 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    setOptions({ ...snap.options });
    setOverrides({ ...snap.overrides });
  }, [canRedo, history, historyIdx]);

  const loadImageSource = useCallback(
    async (
      url: string,
      name: string,
      sourceBlob?: Blob,
      initialOpts?: VectorizeOptions,
    ) => {
      setIsProcessing(true);
      setLoadError(null);
      try {
        const loaded = await loadImageFromUrl(url, name, sourceBlob);
        const nextOpts = initialOpts || options;
        setLoadedImage(loaded);
        setOverrides({});
        setJobId(null);
        gridCacheRef.current = null;
        setHistory([cloneSnapshot(nextOpts, {})]);
        setHistoryIdx(0);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setSplitPos(50);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : `Could not load ${name}`);
      } finally {
        setIsProcessing(false);
      }
    },
    [options],
  );

  // Initialize from TransferContext or default to Retro Rocket sample if visited directly
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    const incoming = pending ? consumeTransfer() : null;
    if (incoming) {
      const nextOpts: VectorizeOptions = {
        ...DEFAULT_OPTIONS,
        ...(incoming.presetOptions || {}),
      };
      setOptions(nextOpts);
      setDefaultExportFormat(incoming.defaultExportFormat || 'svg');
      setReturnPath(incoming.returnPath || '/');
      loadImageSource(incoming.srcUrl, incoming.filename, incoming.blob, nextOpts);
      return;
    }

    const fallbackDemo = DEMO_IMAGES.find((d) => d.id === 'rocket') || DEMO_IMAGES[0];
    loadImageSource(fallbackDemo.url, fallbackDemo.file, undefined, DEFAULT_OPTIONS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step 1: Quantize + trace via FastAPI (or local browser fallback)
  useEffect(() => {
    if (!loadedImage || backendReady === null) return;
    const controller = new AbortController();
    setIsProcessing(true);

    const timer = window.setTimeout(async () => {
      try {
        if (backendReady && loadedImage.sourceBlob) {
          const apiResult = await vectorizeViaApi(
            loadedImage.sourceBlob,
            loadedImage.name,
            options,
            overrides,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setJobId(apiResult.jobId);
          setEngineMode('fastapi');
          setResult(apiResult);
          setLoadError(null);
          return;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.warn('FastAPI backend unavailable, falling back to browser tracer:', err);
        setEngineMode('browser');
      }

      if (controller.signal.aborted) return;
      try {
        const quantized = quantizeLoadedImage(loadedImage, options);
        gridCacheRef.current = quantized;
        setJobId(null);
        const traced = traceQuantizedGrid(
          quantized.grid,
          overrides,
          options,
          quantized.quantizeMs,
        );
        setResult(traced);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Vectorization failed');
      } finally {
        if (!controller.signal.aborted) setIsProcessing(false);
      }
    }, 30);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loadedImage,
    backendReady,
    options.autoColors,
    options.colorCount,
    options.speckleFilter,
    options.maxDimension,
  ]);

  useEffect(() => {
    if (result) setIsProcessing(false);
  }, [result]);

  // Step 2: Fast re-trace on curve/corner/palette/BG edits
  useEffect(() => {
    if (!loadedImage) return;
    if (!jobId && !gridCacheRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        if (jobId && engineMode === 'fastapi') {
          const retraced = await retraceViaApi(
            jobId,
            options,
            overrides,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setResult(retraced);
          return;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.warn('FastAPI retrace error, using local fallback:', err);
      }

      const cached = gridCacheRef.current;
      if (cached && !controller.signal.aborted) {
        const traced = traceQuantizedGrid(cached.grid, overrides, options, 0);
        setResult(traced);
      }
    }, 24);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    overrides,
    options.smoothing,
    options.cornerSharpness,
    options.pathPrecision,
    options.removeBackground,
    options.bgMode,
    options.antiGapStroke,
    options.preset,
  ]);

  // Wheel zoom (non-passive native listener)
  const clampZoom = (z: number) => Math.max(0.3, Math.min(12, z));

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setZoom((prev) => clampZoom(prev * factor));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Keyboard shortcuts (Ctrl+Z / Ctrl+Y / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleFileUpload = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    loadImageSource(url, file.name, file, options);
  };

  // Pointer pan & split compare divider
  const handlePointerDownStage = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('[data-split-handle]')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    },
    [pan],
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
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
    },
    [isDraggingSplit, isPanning],
  );

  const handlePointerUpStage = useCallback(() => {
    setIsPanning(false);
    setIsDraggingSplit(false);
  }, []);

  const handleSplitPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    viewportRef.current?.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Responsive centered artwork sizing
  const aspect = useMemo(() => {
    if (result) return result.width / result.height;
    if (loadedImage) return loadedImage.naturalWidth / loadedImage.naturalHeight;
    return 1;
  }, [result, loadedImage]);

  const frameStyle = useMemo<React.CSSProperties>(() => {
    const baseMax = 560;
    if (aspect >= 1) {
      return { width: `${baseMax}px`, height: `${Math.round(baseMax / aspect)}px` };
    }
    return { width: `${Math.round(baseMax * aspect)}px`, height: `${baseMax}px` };
  }, [aspect]);

  // Count palette swatches, regions, and corners for live badges
  const palette = useMemo(() => result?.palette ?? [], [result]);
  const visibleSwatches = useMemo(
    () => palette.filter((p) => overrides[p.id]?.mergedInto === undefined),
    [palette, overrides],
  );

  const { cornerCount, regionCount, anchorNodes } = useMemo(() => {
    if (!result) return { cornerCount: 0, regionCount: 0, anchorNodes: [] as Array<{ x: number; y: number; corner: boolean }> };
    let corners = 0;
    let regions = 0;
    const pts: Array<{ x: number; y: number; corner: boolean }> = [];
    for (const layer of result.layers) {
      regions += layer.contours.length;
      for (const c of layer.contours) {
        for (const seg of c.segments) {
          const isCorner = seg.type === 'L';
          if (isCorner) corners++;
          if ((showNodes || viewMode === 'outlines') && pts.length < 2800) {
            pts.push({ x: seg.to.x, y: seg.to.y, corner: isCorner });
          }
        }
      }
    }
    return { cornerCount: corners, regionCount: regions, anchorNodes: pts };
  }, [result, showNodes, viewMode]);

  const isCuttingPreset = options.preset === 'cutting';
  const topPillLabel =
    viewMode === 'compare'
      ? 'Original vs VectorCraft'
      : viewMode === 'outlines'
        ? 'Vector Outlines'
        : 'VectorCraft Result';

  const dimsText = loadedImage
    ? `${loadedImage.naturalWidth} × ${loadedImage.naturalHeight} px`
    : result
      ? `${result.width} × ${result.height} px`
      : '';

  return (
    <div className="veditor-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFileUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Top-Left Floating Dark Bar (Matches Screenshot 2) */}
      <header className="veditor-topbar" aria-label="Editor view and zoom toolbar">
        <div className="veditor-segmented" role="tablist" aria-label="Canvas View Mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'compare'}
            className={viewMode === 'compare' ? 'active' : ''}
            onClick={() => setViewMode('compare')}
          >
            Compare
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'vector'}
            className={viewMode === 'vector' ? 'active' : ''}
            onClick={() => setViewMode('vector')}
          >
            Vector
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'outlines'}
            className={viewMode === 'outlines' ? 'active' : ''}
            onClick={() => setViewMode('outlines')}
          >
            Outlines
          </button>
        </div>

        <div className="veditor-tool-icons">
          <button
            type="button"
            title="Zoom out"
            onClick={() => setZoom((z) => clampZoom(z / 1.25))}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            title="Zoom in"
            onClick={() => setZoom((z) => clampZoom(z * 1.25))}
          >
            <ZoomIn size={16} />
          </button>
          <button type="button" title="Fit to screen" onClick={resetView}>
            <Maximize2 size={15} />
          </button>
          <button
            type="button"
            title="Actual size (1:1)"
            className="veditor-1to1-btn"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            1:1
          </button>
          <button
            type="button"
            title="Upload another image"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
          </button>
        </div>

        <button
          type="button"
          id="veditor-top-download"
          className="veditor-primary-btn"
          disabled={!result}
          onClick={() => setShowExportModal(true)}
        >
          <Download size={15} />
          Download
        </button>
      </header>

      {/* Top-Right Close Button */}
      <button
        type="button"
        className="veditor-close-btn"
        title="Close editor"
        aria-label="Close editor and go back"
        onClick={() => router.push(returnPath)}
      >
        <X size={20} />
      </button>

      {/* Left Collapsible Dark Sidebar ("Refine result") */}
      {sidebarOpen ? (
        <aside className="veditor-sidebar" aria-label="Refine vector result">
          <div className="veditor-sidebar-head">
            {activeSection ? (
              <button
                type="button"
                className="veditor-back-btn"
                onClick={() => {
                  setActiveSection(null);
                  setMergeSourceId(null);
                }}
              >
                <ArrowLeft size={16} />
                <span>
                  {activeSection === 'background'
                    ? 'Background'
                    : activeSection === 'palette'
                      ? 'Palette'
                      : activeSection === 'regions'
                        ? 'Regions'
                        : activeSection === 'geometry'
                          ? 'Geometry'
                          : 'Corners'}
                </span>
              </button>
            ) : (
              <h1>Refine result</h1>
            )}
            <button
              type="button"
              className="veditor-collapse-btn"
              title="Collapse sidebar"
              onClick={() => setSidebarOpen(false)}
            >
              <ChevronsLeft size={15} />
            </button>
          </div>

          <div className="veditor-sidebar-body">
            {!activeSection && (
              <div className="veditor-menu-list">
                <button
                  type="button"
                  className="veditor-menu-row"
                  onClick={() => setActiveSection('background')}
                >
                  <span className="veditor-menu-icon">
                    <Scan size={18} />
                  </span>
                  <div className="veditor-menu-copy">
                    <div className="veditor-menu-title-row">
                      <strong>Background</strong>
                      {options.removeBackground && (
                        <span className="veditor-badge veditor-badge-on">On</span>
                      )}
                    </div>
                    <p>Remove the background and correct what to keep.</p>
                  </div>
                  <ChevronRight size={16} className="veditor-menu-arrow" />
                </button>

                <button
                  type="button"
                  className="veditor-menu-row"
                  onClick={() => setActiveSection('palette')}
                >
                  <span className="veditor-menu-icon">
                    <Palette size={18} />
                  </span>
                  <div className="veditor-menu-copy">
                    <div className="veditor-menu-title-row">
                      <strong>Palette</strong>
                      <span className="veditor-badge">{visibleSwatches.length}</span>
                    </div>
                    <p>Choose and edit the colors used throughout your image.</p>
                  </div>
                  <ChevronRight size={16} className="veditor-menu-arrow" />
                </button>

                <button
                  type="button"
                  className="veditor-menu-row"
                  onClick={() => setActiveSection('regions')}
                >
                  <span className="veditor-menu-icon">
                    <LayoutGrid size={18} />
                  </span>
                  <div className="veditor-menu-copy">
                    <div className="veditor-menu-title-row">
                      <strong>Regions</strong>
                      {regionCount > 0 && (
                        <span className="veditor-badge">{regionCount}</span>
                      )}
                    </div>
                    <p>Recolor, merge, or remove individual regions.</p>
                  </div>
                  <ChevronRight size={16} className="veditor-menu-arrow" />
                </button>

                <button
                  type="button"
                  className="veditor-menu-row"
                  onClick={() => setActiveSection('geometry')}
                >
                  <span className="veditor-menu-icon">
                    <Shapes size={18} />
                  </span>
                  <div className="veditor-menu-copy">
                    <div className="veditor-menu-title-row">
                      <strong>Geometry</strong>
                    </div>
                    <p>Symmetries, repeating shapes, and simplified shapes.</p>
                  </div>
                  <ChevronRight size={16} className="veditor-menu-arrow" />
                </button>

                <button
                  type="button"
                  className="veditor-menu-row"
                  onClick={() => setActiveSection('corners')}
                >
                  <span className="veditor-menu-icon">
                    <Spline size={18} />
                  </span>
                  <div className="veditor-menu-copy">
                    <div className="veditor-menu-title-row">
                      <strong>Corners</strong>
                      {cornerCount > 0 && (
                        <span className="veditor-badge">{cornerCount}</span>
                      )}
                    </div>
                    <p>Sharpen or round corners individually or throughout the image.</p>
                  </div>
                  <ChevronRight size={16} className="veditor-menu-arrow" />
                </button>
              </div>
            )}

            {/* Sub-panel: Background */}
            {activeSection === 'background' && (
              <div className="veditor-subpanel">
                <div className="veditor-switch-row">
                  <div>
                    <div className="veditor-field-title">Remove Background</div>
                    <div className="veditor-field-sub">Make canvas background transparent</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={options.removeBackground}
                    className={`veditor-switch${options.removeBackground ? ' on' : ''}`}
                    onClick={() =>
                      updateOptions({ removeBackground: !options.removeBackground })
                    }
                  >
                    <span />
                  </button>
                </div>

                {options.removeBackground && (
                  <div className="veditor-field">
                    <label>Removal Mode</label>
                    <div className="veditor-pill-row">
                      {(
                        [
                          ['flood', 'Outer Mask'],
                          ['color', 'Global Color'],
                        ] as Array<[BgRemovalMode, string]>
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          className={options.bgMode === mode ? 'active' : ''}
                          onClick={() => updateOptions({ bgMode: mode })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="veditor-field">
                  <label>Draw Style</label>
                  <div className="veditor-pill-col">
                    {(
                      [
                        ['standard', 'Standard Shapes (Clean SVG)'],
                        ['exact', 'Exact Cutout (Cricut Vinyl)'],
                        ['cutting', 'Cutting Strokes (Laser / CNC)'],
                      ] as Array<[ExportPreset, string]>
                    ).map(([preset, label]) => (
                      <button
                        key={preset}
                        type="button"
                        className={options.preset === preset ? 'active' : ''}
                        onClick={() => updateOptions({ preset })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="veditor-field">
                  <div className="veditor-slider-head">
                    <label>Anti-Gap Seam Stroke</label>
                    <span>{options.antiGapStroke.toFixed(2)} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.antiGapStroke}
                    onChange={(e) =>
                      updateOptions({ antiGapStroke: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            )}

            {/* Sub-panel: Palette */}
            {activeSection === 'palette' && (
              <div className="veditor-subpanel">
                <div className="veditor-switch-row">
                  <div>
                    <div className="veditor-field-title">Auto-Detect Colors</div>
                    <div className="veditor-field-sub">Find optimal flat palette</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={options.autoColors}
                    className={`veditor-switch${options.autoColors ? ' on' : ''}`}
                    onClick={() =>
                      updateOptions({
                        autoColors: !options.autoColors,
                        colorCount: options.autoColors
                          ? Math.max(2, palette.length)
                          : options.colorCount,
                      })
                    }
                  >
                    <span />
                  </button>
                </div>

                {!options.autoColors && (
                  <div className="veditor-field">
                    <div className="veditor-slider-head">
                      <label>Color Count</label>
                      <span>{options.colorCount}</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={24}
                      value={options.colorCount}
                      onChange={(e) =>
                        updateOptions({ colorCount: Number(e.target.value) })
                      }
                    />
                  </div>
                )}

                {mergeSourceId !== null && (
                  <div className="veditor-merge-hint">
                    <span>Click a target swatch to merge into it</span>
                    <button type="button" onClick={() => setMergeSourceId(null)}>
                      Cancel
                    </button>
                  </div>
                )}

                <div className="veditor-swatch-list">
                  {visibleSwatches.map((swatch) => {
                    const ov = overrides[swatch.id] || {};
                    const activeHex = ov.hex || swatch.hex;
                    const isHidden = Boolean(ov.hidden);
                    const isBg = result?.detectedBgId === swatch.id;
                    return (
                      <div
                        key={swatch.id}
                        className={`veditor-swatch-row${isHidden ? ' hidden-layer' : ''}${
                          mergeSourceId === swatch.id ? ' merging' : ''
                        }`}
                        onClick={() => {
                          if (mergeSourceId !== null && mergeSourceId !== swatch.id) {
                            handleMergeColors(mergeSourceId, swatch.id);
                            setMergeSourceId(null);
                          }
                        }}
                      >
                        <label
                          className="veditor-color-chip"
                          style={{ backgroundColor: activeHex }}
                          title="Click to recolor"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="color"
                            value={activeHex}
                            onChange={(e) =>
                              updateOverride(swatch.id, { hex: e.target.value })
                            }
                          />
                        </label>
                        <div className="veditor-swatch-info">
                          <span className="veditor-swatch-hex">{activeHex.toUpperCase()}</span>
                          <span className="veditor-swatch-pct">
                            {swatch.percentage.toFixed(1)}%
                            {isBg ? ' · BG' : ''}
                          </span>
                        </div>
                        <div
                          className="veditor-swatch-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            title="Merge into another color"
                            onClick={() =>
                              setMergeSourceId((cur) =>
                                cur === swatch.id ? null : swatch.id,
                              )
                            }
                          >
                            <Merge size={13} />
                          </button>
                          <button
                            type="button"
                            title={isHidden ? 'Show color' : 'Hide color'}
                            onClick={() =>
                              updateOverride(swatch.id, { hidden: !isHidden })
                            }
                          >
                            {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {Object.keys(overrides).length > 0 && (
                  <button
                    type="button"
                    className="veditor-ghost-btn"
                    onClick={() => {
                      setOverrides({});
                      pushHistory(options, {});
                    }}
                  >
                    <RotateCcw size={13} /> Reset Palette Changes
                  </button>
                )}
              </div>
            )}

            {/* Sub-panel: Regions */}
            {activeSection === 'regions' && (
              <div className="veditor-subpanel">
                <div className="veditor-field">
                  <div className="veditor-slider-head">
                    <label>Speckle Cleanup</label>
                    <span>{options.speckleFilter} px²</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={options.speckleFilter}
                    onChange={(e) =>
                      updateOptions({ speckleFilter: Number(e.target.value) })
                    }
                  />
                  <p className="veditor-help">
                    Removes tiny stray pixel islands and JPEG dust spots.
                  </p>
                </div>

                <div className="veditor-field">
                  <label>Trace Resolution</label>
                  <div className="veditor-pill-row">
                    {[600, 900, 1200].map((dim) => (
                      <button
                        key={dim}
                        type="button"
                        className={options.maxDimension === dim ? 'active' : ''}
                        onClick={() => updateOptions({ maxDimension: dim })}
                      >
                        {dim}px
                      </button>
                    ))}
                  </div>
                </div>

                <div className="veditor-field">
                  <label>Toggle Color Regions ({visibleSwatches.length})</label>
                  <div className="veditor-swatch-list">
                    {visibleSwatches.map((swatch) => {
                      const ov = overrides[swatch.id] || {};
                      const activeHex = ov.hex || swatch.hex;
                      const isHidden = Boolean(ov.hidden);
                      return (
                        <div
                          key={swatch.id}
                          className={`veditor-swatch-row${isHidden ? ' hidden-layer' : ''}`}
                        >
                          <span
                            className="veditor-color-dot"
                            style={{ backgroundColor: activeHex }}
                          />
                          <div className="veditor-swatch-info">
                            <span className="veditor-swatch-hex">
                              {activeHex.toUpperCase()}
                            </span>
                            <span className="veditor-swatch-pct">
                              {swatch.percentage.toFixed(1)}% area
                            </span>
                          </div>
                          <button
                            type="button"
                            className="veditor-icon-mini"
                            onClick={() =>
                              updateOverride(swatch.id, { hidden: !isHidden })
                            }
                          >
                            {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Sub-panel: Geometry */}
            {activeSection === 'geometry' && (
              <div className="veditor-subpanel">
                <div className="veditor-field">
                  <div className="veditor-slider-head">
                    <label>Curve Smoothing</label>
                    <span>{options.smoothing}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={options.smoothing}
                    onChange={(e) =>
                      updateOptions({ smoothing: Number(e.target.value) })
                    }
                  />
                  <p className="veditor-help">
                    Higher values fit cleaner, lighter cubic Bezier arcs.
                  </p>
                </div>

                <div className="veditor-field">
                  <div className="veditor-slider-head">
                    <label>Path Precision</label>
                    <span>{options.pathPrecision}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={options.pathPrecision}
                    onChange={(e) =>
                      updateOptions({ pathPrecision: Number(e.target.value) })
                    }
                  />
                  <p className="veditor-help">
                    Controls how tightly vector curves hug original pixel contours.
                  </p>
                </div>

                <button
                  type="button"
                  className="veditor-ghost-btn"
                  onClick={() => {
                    setOptions(DEFAULT_OPTIONS);
                    pushHistory(DEFAULT_OPTIONS, overrides);
                  }}
                >
                  <RotateCcw size={13} /> Reset Geometry Settings
                </button>
              </div>
            )}

            {/* Sub-panel: Corners */}
            {activeSection === 'corners' && (
              <div className="veditor-subpanel">
                <div className="veditor-field">
                  <div className="veditor-slider-head">
                    <label>Corner Sharpness</label>
                    <span>{options.cornerSharpness}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={options.cornerSharpness}
                    onChange={(e) =>
                      updateOptions({ cornerSharpness: Number(e.target.value) })
                    }
                  />
                  <div className="veditor-pill-row">
                    <button
                      type="button"
                      className={options.cornerSharpness <= 30 ? 'active' : ''}
                      onClick={() => updateOptions({ cornerSharpness: 22 })}
                    >
                      Smooth
                    </button>
                    <button
                      type="button"
                      className={
                        options.cornerSharpness > 30 && options.cornerSharpness < 80
                          ? 'active'
                          : ''
                      }
                      onClick={() => updateOptions({ cornerSharpness: 58 })}
                    >
                      Balanced
                    </button>
                    <button
                      type="button"
                      className={options.cornerSharpness >= 80 ? 'active' : ''}
                      onClick={() => updateOptions({ cornerSharpness: 88 })}
                    >
                      Crisp
                    </button>
                  </div>
                </div>

                <div className="veditor-switch-row">
                  <div>
                    <div className="veditor-field-title">Show Anchor Nodes</div>
                    <div className="veditor-field-sub">Inspect corner &amp; curve points</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showNodes}
                    className={`veditor-switch${showNodes ? ' on' : ''}`}
                    onClick={() => setShowNodes((v) => !v)}
                  >
                    <span />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Sidebar Footer: Undo / Redo + Full-width Download */}
          <div className="veditor-sidebar-footer">
            <div className="veditor-undo-row">
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                title="Undo (Ctrl+Z)"
              >
                <Undo2 size={14} /> Undo
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={handleRedo}
                title="Redo (Ctrl+Y)"
              >
                <Redo2 size={14} /> Redo
              </button>
            </div>

            <button
              type="button"
              id="veditor-sidebar-download"
              className="veditor-primary-btn veditor-download-full"
              disabled={!result}
              onClick={() => setShowExportModal(true)}
            >
              <Download size={15} />
              Download
            </button>
          </div>
        </aside>
      ) : (
        <button
          type="button"
          className="veditor-expand-btn"
          title="Open Refine result panel"
          onClick={() => setSidebarOpen(true)}
        >
          <ChevronsRight size={16} />
          <span>Refine</span>
        </button>
      )}

      {/* Center Full-Bleed Checkered Canvas */}
      <main
        ref={viewportRef}
        className={`veditor-canvas${isPanning ? ' panning' : ''}${
          !sidebarOpen ? ' sidebar-collapsed' : ''
        }`}
        onPointerDown={handlePointerDownStage}
        onPointerMove={handlePointerMoveStage}
        onPointerUp={handlePointerUpStage}
        onPointerCancel={handlePointerUpStage}
        onDoubleClick={resetView}
      >
        {isProcessing && (
          <div className="veditor-loading-pill" role="status">
            <Loader2 size={14} className="spin" />
            Tracing vector geometry…
          </div>
        )}

        {loadError && (
          <div className="veditor-error-pill" role="alert">
            {loadError}
          </div>
        )}

        {loadedImage && (
          <div
            className="artwork-transform"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            <div className="veditor-art-wrap">
              <span className="veditor-art-pill veditor-art-pill-top">
                {topPillLabel}
              </span>

              <div ref={frameRef} className="veditor-art-frame" style={frameStyle}>
                {/* Original Raster Layer (shown in Compare mode) */}
                {viewMode === 'compare' && (
                  <div
                    className="artwork-layer"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={loadedImage.srcUrl}
                      alt={loadedImage.name}
                      draggable={false}
                      className={`artwork-raster ${zoom >= 1.6 ? 'pixelated' : ''}`}
                    />
                  </div>
                )}

                {/* Traced Vector Layer */}
                {result && (
                  <div
                    className="artwork-layer"
                    style={
                      viewMode === 'compare'
                        ? { clipPath: `inset(0 0 0 ${splitPos}%)` }
                        : undefined
                    }
                  >
                    <svg
                      className="artwork-svg"
                      viewBox={`0 0 ${result.width} ${result.height}`}
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      {viewMode === 'outlines'
                        ? result.layers.map((layer) => (
                            <path
                              key={layer.colorId}
                              d={layer.pathData}
                              fill={layer.hex}
                              fillOpacity={0.14}
                              stroke="#3b82f6"
                              strokeWidth={1.15}
                              vectorEffect="non-scaling-stroke"
                              fillRule="evenodd"
                            />
                          ))
                        : result.layers.map((layer) => (
                            <path
                              key={layer.colorId}
                              d={layer.pathData}
                              fill={isCuttingPreset ? 'none' : layer.hex}
                              stroke={
                                isCuttingPreset
                                  ? layer.hex
                                  : options.antiGapStroke > 0
                                    ? layer.hex
                                    : 'none'
                              }
                              strokeWidth={
                                isCuttingPreset
                                  ? 0.75
                                  : options.antiGapStroke > 0
                                    ? options.antiGapStroke
                                    : 0
                              }
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              fillRule="evenodd"
                            />
                          ))}

                      {(showNodes || viewMode === 'outlines') &&
                        anchorNodes.map((pt, idx) => (
                          <circle
                            key={idx}
                            cx={pt.x}
                            cy={pt.y}
                            r={Math.max(1.2, 2.3 / zoom)}
                            fill={pt.corner ? '#ef4444' : '#ffffff'}
                            stroke="#2563eb"
                            strokeWidth={Math.max(0.55, 1.05 / zoom)}
                          />
                        ))}
                    </svg>
                  </div>
                )}

                {/* Split Compare Curtain Handle */}
                {viewMode === 'compare' && (
                  <div
                    className="split-line"
                    data-split-handle="true"
                    style={{ left: `${splitPos}%` }}
                    onPointerDown={handleSplitPointerDown}
                  >
                    <div
                      className="split-handle"
                      data-split-handle="true"
                      title="Drag to compare original vs vector"
                    >
                      <MoveHorizontal size={16} />
                    </div>
                  </div>
                )}
              </div>

              {dimsText && (
                <span className="veditor-art-pill veditor-art-pill-bottom">
                  {dimsText}
                </span>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Multi-Format Export Modal */}
      {showExportModal && result && loadedImage && (
        <ExportModal
          result={result}
          jobId={jobId}
          options={options}
          overrides={overrides}
          baseName={loadedImage.name}
          initialPreset={options.preset}
          initialFormat={defaultExportFormat}
          antiGapStroke={options.antiGapStroke}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
