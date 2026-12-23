import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { HalftonePage } from '@/components/tools/HalftonePage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Halftone Dot & Screen-Print SVG Generator | VectorCraft',
  description:
    'Convert images into resolution-independent Vector SVG halftone dots, diamonds, and engraving lines at 0-45 degree screen angles for screen printing, DTF, and laser engraving.',
  path: '/tools/halftone-generator',
  keywords: ['halftone image generator', 'halftone svg', 'dtf halftone dot maker'],
});

export default function Page() {
  const faqs = TOOL_FAQS['halftone-generator'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Halftone Dot SVG Generator',
    description:
      'Free geometric SVG halftone dot, diamond, and engraving-line generator for DTF, screen printing, and lasers.',
    path: '/tools/halftone-generator',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HalftonePage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/halftone-generator" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
