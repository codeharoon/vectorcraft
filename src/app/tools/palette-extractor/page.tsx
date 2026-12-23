import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { PaletteExtractorPage } from '@/components/tools/PaletteExtractorPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Color Palette Extractor — Image to HEX, RGB, HSL & CSS Variables | VectorCraft',
  description:
    'Extract exact dominant brand colors from any logo or image in HEX, RGB, HSL, CSS variables, and downloadable SVG swatch strips.',
  path: '/tools/palette-extractor',
  keywords: ['color palette from image', 'image to hex', 'hex color picker from image'],
});

export default function Page() {
  const faqs = TOOL_FAQS['palette-extractor'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Color Palette Extractor',
    description:
      'Extract perceptual HEX, RGB, HSL palettes, CSS variables, and SVG swatch strips from any image for free.',
    path: '/tools/palette-extractor',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PaletteExtractorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/palette-extractor" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
