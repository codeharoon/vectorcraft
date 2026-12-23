import Link from 'next/link';
import {
  Crop,
  Eraser,
  FileCode2,
  FolderArchive,
  Grid2x2,
  Image as ImageIcon,
  Palette,
  PenLine,
  PenTool,
  Scissors,
  Shirt,
  Sliders,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';

interface ToolDirItem {
  label: string;
  href: string;
  color: string;
  badgeText?: string;
  icon?: ReactNode;
}

interface ToolDirGroup {
  heading: string;
  items: ToolDirItem[];
}

interface ToolDirColumn {
  groups: ToolDirGroup[];
}

const DIRECTORY_COLUMNS: ToolDirColumn[] = [
  {
    groups: [
      {
        heading: 'Image to SVG',
        items: [
          { label: 'PNG to SVG', href: '/png-to-svg', color: '#2563eb', badgeText: 'PNG' },
          { label: 'JPG to SVG', href: '/jpg-to-svg', color: '#f59e0b', badgeText: 'JPG' },
          { label: 'WebP to SVG', href: '/webp-to-svg', color: '#10b981', badgeText: 'WEBP' },
          { label: 'GIF to SVG', href: '/gif-to-svg', color: '#8b5cf6', badgeText: 'GIF' },
          { label: 'BMP to SVG', href: '/bmp-to-svg', color: '#0ea5e9', badgeText: 'BMP' },
        ],
      },
    ],
  },
  {
    groups: [
      {
        heading: 'Print & CAD Vectors',
        items: [
          { label: 'JPG to EPS', href: '/jpg-to-eps', color: '#ea580c', badgeText: 'EPS' },
          { label: 'PNG to EPS', href: '/png-to-eps', color: '#f97316', badgeText: 'EPS' },
          { label: 'PNG to Vector PDF', href: '/png-to-pdf', color: '#dc2626', badgeText: 'PDF' },
          { label: 'PNG to DXF', href: '/png-to-dxf', color: '#0d9488', badgeText: 'DXF' },
        ],
      },
      {
        heading: 'Brand & Bulk',
        items: [
          { label: 'Logo to Vector', href: '/logo-to-vector', color: '#1d4ed8', icon: <PenTool size={14} /> },
          { label: 'Batch Vectorizer', href: '/tools/batch-vectorizer', color: '#4f46e5', icon: <FolderArchive size={14} /> },
        ],
      },
    ],
  },
  {
    groups: [
      {
        heading: 'Cleanup & Prep',
        items: [
          { label: 'Background Remover', href: '/tools/background-remover', color: '#e11d48', icon: <Eraser size={14} /> },
          { label: 'Logo Upscaler', href: '/tools/upscaler', color: '#7c3aed', icon: <Sparkles size={14} /> },
          { label: 'Palette Extractor', href: '/tools/palette-extractor', color: '#d97706', icon: <Palette size={14} /> },
        ],
      },
      {
        heading: 'Maker & Cut Files',
        items: [
          { label: 'Cricut SVG Maker', href: '/cricut-svg', color: '#16a34a', icon: <Scissors size={14} /> },
          { label: 'Laser / LightBurn DXF', href: '/laser-dxf', color: '#0f766e', icon: <Zap size={14} /> },
        ],
      },
    ],
  },
  {
    groups: [
      {
        heading: 'Edit & Optimize SVG',
        items: [
          { label: 'SVG Editor & Recolor', href: '/tools/svg-editor', color: '#0891b2', icon: <Sliders size={14} /> },
          { label: 'SVG Optimizer', href: '/tools/svg-optimizer', color: '#059669', icon: <FileCode2 size={14} /> },
          { label: 'SVG to PNG (DPI)', href: '/tools/svg-to-png', color: '#0284c7', icon: <ImageIcon size={14} /> },
          { label: 'Favicon & Icon Pack', href: '/tools/favicon-generator', color: '#6366f1', icon: <Grid2x2 size={14} /> },
        ],
      },
    ],
  },
  {
    groups: [
      {
        heading: 'Creative & Print',
        items: [
          { label: 'Signature to Vector', href: '/tools/signature-to-vector', color: '#db2777', icon: <PenLine size={14} /> },
          { label: 'Photo to Line Art', href: '/tools/photo-to-line-art', color: '#2563eb', icon: <Wand2 size={14} /> },
          { label: 'Halftone Generator', href: '/tools/halftone-generator', color: '#334155', icon: <Crop size={14} /> },
          { label: 'Logo Merch Mockups', href: '/tools/mockup-generator', color: '#d44726', icon: <Shirt size={14} /> },
        ],
      },
    ],
  },
];

interface ToolsDirectoryColumnsProps {
  currentHref?: string;
  onItemClick?: () => void;
}

export function ToolsDirectoryColumns({
  currentHref,
  onItemClick,
}: ToolsDirectoryColumnsProps) {
  return (
    <div className="tools-dir-grid">
      {DIRECTORY_COLUMNS.map((col, colIdx) => (
        <div key={colIdx} className="tools-dir-col">
          {col.groups.map((group) => (
            <div key={group.heading} className="tools-dir-group">
              <h3 className="tools-dir-heading">{group.heading}</h3>
              <ul className="tools-dir-list">
                {group.items.map((item) => {
                  const isActive = currentHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`tools-dir-link${isActive ? ' tools-dir-link-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={onItemClick}
                      >
                        <span
                          className="tool-badge-tile"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        >
                          {item.icon ? (
                            item.icon
                          ) : (
                            <span className="tool-badge-code">{item.badgeText}</span>
                          )}
                        </span>
                        <span className="tools-dir-label">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

interface ToolsDirectoryGridProps {
  showHubLink?: boolean;
  currentHref?: string;
}

export function ToolsDirectoryGrid({
  showHubLink = true,
  currentHref,
}: ToolsDirectoryGridProps) {
  return (
    <section className="tools-dir-section" aria-label="All Free VectorCraft Tools">
      <div className="tools-dir-header">
        <div>
          <h2>Explore All 24 Free Vector &amp; Image Tools</h2>
          <p>
            Every converter and cleanup utility runs free with zero login and zero watermarks.
          </p>
        </div>
        {showHubLink && (
          <Link href="/tools" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
            View Full Hub →
          </Link>
        )}
      </div>

      <ToolsDirectoryColumns currentHref={currentHref} />
    </section>
  );
}
