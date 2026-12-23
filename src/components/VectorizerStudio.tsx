'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleDot,
  Columns2,
  Download,
  Image as ImageIcon,
  Layers,
  Spline,
  Upload,
} from 'lucide-react';
import {
  buildSvgString,
  checkBackendHealth,
  DEFAULT_OPTIONS,
  exportViaApi,
  loadImageFromUrl,
  quantizeLoadedImage,
  retraceViaApi,
  traceQuantizedGrid,
  triggerDownload,
  vectorizeViaApi,
  type LoadedImage,
  type PaletteOverride,
  type QuantizedGrid,
  type VectorizeOptions,
  type VectorResult,
} from '../engine';
import { useTransfer } from '../context/TransferContext';
import { CanvasStage, type ViewMode } from './CanvasStage';
import { InspectorPanel } from './InspectorPanel';
import { ExportModal } from './ExportModal';

interface DemoItem {
  id: 'wolf' | 'badge' | 'rocket';
  label: string;
  file: string;
  url: string;
}

export const DEMO_IMAGES: DemoItem[] = [
  {
    id: 'wolf',
    label: 'Wolf Mascot',
    file: 'wolf-mascot.jpg',
    url: '/demos/wolf-mascot.jpg',
  },
  {
    id: 'badge',
    label: 'Botanical Badge',
    file: 'botanical-badge.jpg',
    url: '/demos/botanical-badge.jpg',
  },
  {
    id: 'rocket',
    label: 'Retro Rocket',
    file: 'retro-rocket.jpg',
    url: '/demos/retro-rocket.jpg',
  },
];

interface VectorizerStudioProps {
  routeKey?: string;
  initialDemoId?: 'wolf' | 'badge' | 'rocket';
  presetOptions?: Partial<VectorizeOptions>;
  defaultExportFormat?: 'svg' | 'dxf' | 'pdf' | 'eps' | 'png';
  embedded?: boolean;
}

export const VectorizerStudio: React.FC<VectorizerStudioProps> = ({
  routeKey = 'home',
  initialDemoId = 'wolf',
  presetOptions,
  defaultExportFormat = 'svg',
  embedded = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { pending, consumeTransfer } = useTransfer();

  const mergedInitialOptions = useMemo<VectorizeOptions>(
    () => ({ ...DEFAULT_OPTIONS, ...(presetOptions || {}) }),
    [presetOptions]
  );

  const [activeDemoId, setActiveDemoId] = useState<string>(initialDemoId);
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [options, setOptions] = useState<VectorizeOptions>(mergedInitialOptions);
  const [overrides, setOverrides] = useState<Record<number, PaletteOverride>>({});
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [showNodes, setShowNodes] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const [engineMode, setEngineMode] = useState<'fastapi' | 'browser'>('fastapi');
  const [backendReady, setBackendReady] = useState<boolean | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  const gridCacheRef = useRef<{ grid: QuantizedGrid; quantizeMs: number } | null>(null);
  const [result, setResult] = useState<VectorResult | null>(null);

  // Probe FastAPI health once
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

  const loadAndSelectImage = useCallback(
    async (url: string, name: string, demoId: string, sourceBlob?: Blob) => {
      setIsProcessing(true);
      setLoadError(null);
      try {
        const loaded = await loadImageFromUrl(url, name, sourceBlob);
        setLoadedImage(loaded);
        setActiveDemoId(demoId);
        setOverrides({});
        setJobId(null);
        gridCacheRef.current = null;
      } catch (err) {
        console.error(err);
        setLoadError(err instanceof Error ? err.message : `Could not load ${name}`);
      } finally {
        setIsProcessing(false);
      }
    },
    []
  );

  // Apply route preset & load transferred image or route's default demo
  useEffect(() => {
    const incoming = pending ? consumeTransfer() : null;
    if (incoming) {
      setOptions({
        ...DEFAULT_OPTIONS,
        ...(presetOptions || {}),
        ...(incoming.presetOptions || {}),
      });
      loadAndSelectImage(incoming.srcUrl, incoming.filename, 'custom', incoming.blob);
      return;
    }

    setOptions({ ...DEFAULT_OPTIONS, ...(presetOptions || {}) });
    const demo = DEMO_IMAGES.find((d) => d.id === initialDemoId) || DEMO_IMAGES[0];
    loadAndSelectImage(demo.url, demo.file, demo.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // Step 1: Quantize + trace when image or quantization params change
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
            controller.signal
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
        console.warn('FastAPI backend unavailable, using local browser engine:', err);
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
          quantized.quantizeMs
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

  // Step 2: Fast re-trace on curve/palette/BG edits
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
            controller.signal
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

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const objectUrl = URL.createObjectURL(file);
      loadAndSelectImage(objectUrl, file.name, 'custom', file);
    },
    [loadAndSelectImage]
  );

  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      setIsDraggingFile(true);
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        setIsDraggingFile(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDraggingFile(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            handleFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [handleFile]);

  const handleQuickDownload = async () => {
    if (!result || !loadedImage) return;
    const stem = loadedImage.name.replace(/\.[^.]+$/, '') || 'vectorcraft';
    const fmt =
      defaultExportFormat === 'dxf'
        ? 'dxf'
        : defaultExportFormat === 'eps'
          ? 'eps'
          : defaultExportFormat === 'pdf'
            ? 'pdf'
            : 'svg';

    if (jobId && engineMode === 'fastapi') {
      try {
        const blob = await exportViaApi(jobId, fmt, {
          options,
          overrides,
          preset: options.preset,
          pretty: true,
          filename: loadedImage.name,
        });
        triggerDownload(blob, `${stem}.${fmt}`);
        return;
      } catch (err) {
        console.warn('FastAPI quick export fallback:', err);
      }
    }

    const svg = buildSvgString(
      result.width,
      result.height,
      result.layers,
      options.preset,
      options.antiGapStroke,
      true
    );
    triggerDownload(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${stem}.svg`
    );
  };

  return (
    <div className={embedded ? 'studio-shell studio-embedded' : 'studio-shell studio-full'}>
      <input
        ref={fileInputRef}
        id="hidden-file-input"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />

      {/* Studio Toolbar */}
      <div className="studio-toolbar">
        <div className="header-left">
          <button
            type="button"
            id="header-upload-btn"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            Open Image
          </button>

          <div className="demo-strip" aria-label="Sample artwork">
            {DEMO_IMAGES.map((demo) => (
              <button
                key={demo.id}
                type="button"
                id={`demo-${demo.id}`}
                className={`demo-btn ${activeDemoId === demo.id ? 'active' : ''}`}
                onClick={() => loadAndSelectImage(demo.url, demo.file, demo.id)}
              >
                <img src={demo.url} alt="" className="demo-thumb" />
                {demo.label}
              </button>
            ))}
          </div>
        </div>

        <div className="header-center">
          <div className="segmented" role="group" aria-label="Canvas view mode">
            <button
              type="button"
              id="mode-split"
              className={`seg-btn ${viewMode === 'split' ? 'active' : ''}`}
              onClick={() => setViewMode('split')}
            >
              <Columns2 size={14} />
              Split
            </button>
            <button
              type="button"
              id="mode-vector"
              className={`seg-btn ${viewMode === 'vector' ? 'active' : ''}`}
              onClick={() => setViewMode('vector')}
            >
              <Layers size={14} />
              Vector
            </button>
            <button
              type="button"
              id="mode-pixels"
              className={`seg-btn ${viewMode === 'pixels' ? 'active' : ''}`}
              onClick={() => setViewMode('pixels')}
            >
              <ImageIcon size={14} />
              Pixels
            </button>
            <button
              type="button"
              id="mode-outlines"
              className={`seg-btn ${viewMode === 'outlines' ? 'inspect-active' : ''}`}
              onClick={() => setViewMode('outlines')}
            >
              <Spline size={14} />
              Outlines
            </button>
          </div>

          <button
            type="button"
            id="toggle-nodes-btn"
            className={`seg-btn ${showNodes ? 'inspect-active' : ''}`}
            style={{ border: '1px solid var(--border)', borderRadius: 8 }}
            title="Show anchor points on vector paths"
            onClick={() => setShowNodes((v) => !v)}
          >
            <CircleDot size={14} />
            Nodes
          </button>
        </div>

        <div className="header-right">
          <button
            type="button"
            id="quick-svg-btn"
            className="btn btn-secondary btn-sm"
            disabled={!result}
            onClick={handleQuickDownload}
          >
            <Download size={14} />
            {defaultExportFormat === 'dxf'
              ? 'DXF'
              : defaultExportFormat === 'eps'
                ? 'EPS'
                : defaultExportFormat === 'pdf'
                  ? 'PDF'
                  : 'SVG'}
          </button>
          <button
            type="button"
            id="open-export-btn"
            className="btn btn-primary btn-sm"
            disabled={!result}
            onClick={() => setShowExportModal(true)}
          >
            Export…
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="studio-body">
        <CanvasStage
          loadedImage={loadedImage}
          result={result}
          viewMode={viewMode}
          showNodes={showNodes}
          isProcessing={isProcessing}
          antiGapStroke={options.preset === 'standard' ? options.antiGapStroke : 0}
          isCuttingPreset={options.preset === 'cutting'}
          engineMode={engineMode}
        />

        <InspectorPanel
          options={options}
          onUpdateOptions={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
          onResetOptions={() => setOptions(mergedInitialOptions)}
          palette={result?.palette ?? []}
          detectedBgId={result?.detectedBgId ?? -1}
          overrides={overrides}
          onUpdateOverride={(colorId, patch) =>
            setOverrides((prev) => ({
              ...prev,
              [colorId]: { ...prev[colorId], ...patch },
            }))
          }
          onMergeColors={(fromId, intoId) =>
            setOverrides((prev) => ({
              ...prev,
              [fromId]: { ...prev[fromId], mergedInto: intoId },
            }))
          }
          onResetPalette={() => setOverrides({})}
          onTriggerUpload={() => fileInputRef.current?.click()}
        />
      </div>

      {loadError && (
        <div role="alert" className="error-toast">
          <span>{loadError}</span>
          <button type="button" onClick={() => setLoadError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {isDraggingFile && (
        <div className="drag-overlay">
          <div className="drag-card">
            <Upload size={34} color="#d44726" />
            <h2>Drop image to vectorize</h2>
            <p>Supports PNG, JPG, WebP, GIF, and BMP</p>
          </div>
        </div>
      )}

      {showExportModal && result && loadedImage && (
        <ExportModal
          result={result}
          jobId={engineMode === 'fastapi' ? jobId : null}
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
};
