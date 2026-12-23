import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { LineArtPage } from '@/components/tools/LineArtPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Photo to Line Art, Sketch & Stencil Vector Converter | VectorCraft',
  description:
    'Turn photos and illustrations into clean vector line art sketches or bold stencils (SVG & transparent PNG) for coloring books, tattoos, Cricut, and laser engraving.',
  path: '/tools/photo-to-line-art',
  keywords: ['photo to line art', 'image to stencil', 'convert photo to sketch svg'],
});

export default function Page() {
  const faqs = TOOL_FAQS['photo-to-line-art'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Photo to Line Art & Stencil Converter',
    description:
      'Convert photos into clean vector line art outlines or bold stencils for coloring books, tattoos, and engraving.',
    path: '/tools/photo-to-line-art',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LineArtPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/photo-to-line-art" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
