import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { SvgToPngPage } from '@/components/tools/SvgToPngPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free SVG to PNG Converter — Custom Print DPI & Transparent Background | VectorCraft',
  description:
    'Convert SVG vectors into crisp high-resolution PNG images at 72, 150, 300, or 600 DPI with transparent or custom solid backgrounds.',
  path: '/tools/svg-to-png',
  keywords: ['svg to png', 'svg to png 300 dpi', 'transparent svg to png'],
});

export default function Page() {
  const faqs = TOOL_FAQS['svg-to-png'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft SVG to PNG Converter',
    description:
      'Free SVG to PNG converter supporting custom 72-600 DPI print scaling and transparent backgrounds.',
    path: '/tools/svg-to-png',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgToPngPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-to-png" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
