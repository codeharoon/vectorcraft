'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Sparkles } from 'lucide-react';
import type { VectorizeOptions } from '@/engine';
import type { ExportFormat } from '@/components/ExportModal';
import { DEMO_IMAGES } from '@/components/VectorizerStudio';
import { useTransfer } from '@/context/TransferContext';

interface HeroDropzoneProps {
  heading?: string;
  subtitle?: string;
  dropLabel?: string;
  sizeNote?: string;
  presetOptions?: Partial<VectorizeOptions>;
  defaultExportFormat?: ExportFormat;
  returnPath?: string;
  compactHeader?: boolean;
}

export function HeroDropzone({
  heading = 'Online Image Vectorizer for All Your Needs',
  subtitle = 'Convert PNG, JPG, WebP, GIF, and BMP images into crisp vectors — anytime, anywhere.',
  dropLabel = 'Drop your Image here',
  sizeNote = 'PNG, JPG, WebP, GIF, BMP · Size up to 30 MB',
  presetOptions,
  defaultExportFormat = 'svg',
  returnPath = '/',
  compactHeader = false,
}: HeroDropzoneProps) {
  const router = useRouter();
  const { setTransfer } = useTransfer();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openEditorWithFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        setErrorMsg('Please select a valid image file (PNG, JPG, WebP, GIF, or BMP).');
        return;
      }
      if (file.size > 30 * 1024 * 1024) {
        setErrorMsg('Image exceeds the 30 MB limit.');
        return;
      }
      setErrorMsg(null);
      const objectUrl = URL.createObjectURL(file);
      setTransfer({
        blob: file,
        srcUrl: objectUrl,
        filename: file.name,
        demoId: 'custom',
        presetOptions,
        defaultExportFormat,
        returnPath,
      });
      router.push('/editor');
    },
    [defaultExportFormat, presetOptions, returnPath, router, setTransfer],
  );

  const openEditorWithDemo = useCallback(
    (demoId: 'wolf' | 'badge' | 'rocket') => {
      const demo = DEMO_IMAGES.find((d) => d.id === demoId) || DEMO_IMAGES[0];
      setErrorMsg(null);
      setTransfer({
        srcUrl: demo.url,
        filename: demo.file,
        demoId: demo.id,
        presetOptions,
        defaultExportFormat,
        returnPath,
      });
      router.push('/editor');
    },
    [defaultExportFormat, presetOptions, returnPath, router, setTransfer],
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            openEditorWithFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [openEditorWithFile]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) openEditorWithFile(file);
  };

  return (
    <section
      className={`hero-drop-section${compactHeader ? ' hero-drop-compact' : ''}`}
      aria-label="Image Upload Dropzone"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) openEditorWithFile(file);
          e.target.value = '';
        }}
      />

      {!compactHeader && (
        <div className="hero-drop-head">
          <h1>{heading}</h1>
          {subtitle && <p className="hero-drop-sub">{subtitle}</p>}
        </div>
      )}

      <div
        className={`hero-drop-outer${isDragging ? ' dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <button
          type="button"
          id="hero-upload-dropzone"
          className="hero-drop-card"
          onClick={() => fileInputRef.current?.click()}
        >
          <span className="hero-drop-plus" aria-hidden="true">
            <Plus size={30} strokeWidth={2.2} />
          </span>
          <span className="hero-drop-label">
            {isDragging ? 'Release to open Vector Editor' : dropLabel}
          </span>
          <span className="hero-drop-note">{sizeNote}</span>
        </button>
      </div>

      {errorMsg && (
        <p className="hero-drop-error" role="alert">
          {errorMsg}
        </p>
      )}

      <div className="hero-drop-samples">
        <span className="hero-samples-label">
          <Sparkles size={13} />
          Or try a sample in the editor:
        </span>
        <div className="hero-samples-list">
          {DEMO_IMAGES.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className="hero-sample-chip"
              onClick={() => openEditorWithDemo(demo.id)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={demo.url} alt="" aria-hidden="true" />
              <span>{demo.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="hero-drop-trust">
        <span>100% Free</span>
        <span className="hero-trust-dot">·</span>
        <span>Zero Signup</span>
        <span className="hero-trust-dot">·</span>
        <span>Zero Watermarks</span>
        <span className="hero-trust-dot">·</span>
        <span>SVG · DXF · EPS · Vector PDF · PNG</span>
      </div>
    </section>
  );
}
