import type { Metadata } from 'next';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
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
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Color Palette Extractor',
    description:
      'Extract perceptual HEX, RGB, HSL palettes, CSS variables, and SVG swatch strips from any image for free.',
    path: '/tools/palette-extractor',
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PaletteExtractorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/palette-extractor" />
      </div>
    </>
  );
}
