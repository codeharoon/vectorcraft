import type { Metadata } from 'next';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { SvgEditorPage } from '@/components/tools/SvgEditorPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free SVG Editor & Recolor Tool Online — Change SVG Colors Instantly | VectorCraft',
  description:
    'Upload or paste any SVG file to recolor every shape live, flip, rotate, add canvas padding or solid backdrop, inspect wireframe outlines, and export SVG or PNG.',
  path: '/tools/svg-editor',
  keywords: ['change svg color online', 'free svg editor', 'svg recolor tool'],
});

export default function Page() {
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free SVG Editor & Color Swapper',
    description:
      'Recolor SVG shapes live, flip, rotate, adjust viewBox padding, and export clean SVG or 3x PNG online.',
    path: '/tools/svg-editor',
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgEditorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-editor" />
      </div>
    </>
  );
}
