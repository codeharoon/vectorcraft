import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CircleDot,
  Columns2,
  Download,
  Image as ImageIcon,
  Layers,
  PenTool,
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
} from './engine';
import { CanvasStage, type ViewMode } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';

interface DemoItem {
  id: string;
  label: string;
  file: string;
  url: string;
}

const DEMO_IMAGES: DemoItem[] = [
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

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeDemoId, setActiveDemoId] = useState<string>('wolf');
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [options, setOptions] = useState<VectorizeOptions>(DEFAULT_OPTIONS);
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

  // Cached quantization grid for local browser fallback
  const gridCacheRef = useRef<{ grid: QuantizedGrid; quantizeMs: number } | null>(null);
  const [result, setResult] = useState<VectorResult | null>(null);

  // Probe Python FastAPI backend health on startup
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

  // Load initial Wolf Mascot demo image on mount
  useEffect(() => {
    const first = DEMO_IMAGES[0];
    loadAndSelectImage(first.url, first.file, first.id);
  }, [loadAndSelectImage]);

  // Step 1: Quantize + trace when image or quantization parameters change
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
        console.warn('FastAPI backend unavailable, falling back to local browser engine:', err);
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

  // Ensure processing indicator clears after successful async FastAPI vectorize
  useEffect(() => {
    if (result) setIsProcessing(false);
  }, [result]);

  // Step 2: Fast re-trace via cached FastAPI job (/api/retrace/{job_id}) or local cache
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
        console.warn('FastAPI retrace error, falling back to browser cache:', err);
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

  // Global drag-and-drop and Ctrl+V paste support
  useEffect(() => {
    let dragCounter = 0;

    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      setIsDraggingFile(true);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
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

  const handleUpdateOptions = useCallback((patch: Partial<VectorizeOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetOptions = useCallback(() => {
    setOptions(DEFAULT_OPTIONS);
  }, []);

  const handleUpdateOverride = useCallback(
    (colorId: number, patch: Partial<PaletteOverride>) => {
      setOverrides((prev) => ({
        ...prev,
        [colorId]: { ...prev[colorId], ...patch },
      }));
    },
    []
  );

  const handleMergeColors = useCallback((fromId: number, intoId: number) => {
    setOverrides((prev) => ({
      ...prev,
      [fromId]: { ...prev[fromId], mergedInto: intoId },
    }));
  }, []);

  const handleQuickDownloadSvg = async () => {
    if (!result || !loadedImage) return;
    const stem = loadedImage.name.replace(/\.[^.]+$/, '') || 'vectorcraft';
    if (jobId && engineMode === 'fastapi') {
      try {
        const blob = await exportViaApi(jobId, 'svg', {
          options,
          overrides,
          preset: options.preset,
          pretty: true,
          filename: loadedImage.name,
        });
        triggerDownload(blob, `${stem}.svg`);
        return;
      } catch (err) {
        console.warn('FastAPI SVG export fallback:', err);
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
    <div className="studio-shell">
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

      {/* Top Studio Header */}
      <header className="studio-header">
        <div className="header-left">
          <div className="brand-mark">
            <div className="brand-icon" aria-hidden="true">
              <PenTool size={16} />
            </div>
            <h1 className="brand-title">VectorCraft</h1>
          </div>

          <div className="header-divider" />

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
            className="btn btn-secondary"
            disabled={!result}
            onClick={handleQuickDownloadSvg}
          >
            <Download size={14} />
            SVG
          </button>
          <button
            type="button"
            id="open-export-btn"
            className="btn btn-primary"
            disabled={!result}
            onClick={() => setShowExportModal(true)}
          >
            Export…
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="studio-body">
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
          onUpdateOptions={handleUpdateOptions}
          onResetOptions={handleResetOptions}
          palette={result?.palette ?? []}
          detectedBgId={result?.detectedBgId ?? -1}
          overrides={overrides}
          onUpdateOverride={handleUpdateOverride}
          onMergeColors={handleMergeColors}
          onResetPalette={() => setOverrides({})}
          onTriggerUpload={() => fileInputRef.current?.click()}
        />
      </main>

      {/* Error Toast */}
      {loadError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: 58,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#b83a1d',
            color: '#ffffff',
            padding: '8px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            zIndex: 80,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => setLoadError(null)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              color: '#fff',
              borderRadius: 4,
              padding: '2px 7px',
              fontSize: 11.5,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="drag-overlay">
          <div className="drag-card">
            <Upload size={34} color="#d44726" />
            <h2>Drop image to vectorize</h2>
            <p>Supports PNG, JPG, WebP, GIF, and BMP</p>
          </div>
        </div>
      )}

      {/* Multi-Format Export Modal */}
      {showExportModal && result && loadedImage && (
        <ExportModal
          result={result}
          jobId={engineMode === 'fastapi' ? jobId : null}
          options={options}
          overrides={overrides}
          baseName={loadedImage.name}
          initialPreset={options.preset}
          antiGapStroke={options.antiGapStroke}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
