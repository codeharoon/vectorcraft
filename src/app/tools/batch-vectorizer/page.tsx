import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { BatchVectorizerPage } from '@/components/tools/BatchVectorizerPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Batch Image Vectorizer — Bulk Convert PNG/JPG to SVG, DXF, PDF, EPS ZIP | VectorCraft',
  description:
    'Bulk convert up to 20 PNG, JPG, WebP, GIF, or BMP images at once into clean SVG, AutoCAD DXF, Vector PDF, or EPS files packaged in a single ZIP archive.',
  path: '/tools/batch-vectorizer',
  keywords: ['batch image to svg', 'bulk png to svg converter', 'bulk vectorizer free'],
});

export default function Page() {
  const faqs = TOOL_FAQS['batch-vectorizer'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free Batch Image Vectorizer',
    description:
      'Convert up to 20 raster images at once into SVG, DXF, Vector PDF, or EPS inside a single ZIP download.',
    path: '/tools/batch-vectorizer',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BatchVectorizerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/batch-vectorizer" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
