import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { PaletteExtractorPage } from '@/components/tools/PaletteExtractorPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/palette-extractor');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/palette-extractor',
    keywords: ['color palette from image', 'image to hex', 'hex color picker from image'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/palette-extractor');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Color Palette Extractor',
    description: resolved.seoDescription,
    path: '/tools/palette-extractor',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PaletteExtractorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/palette-extractor" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
