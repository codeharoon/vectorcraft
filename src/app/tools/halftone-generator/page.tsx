import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { HalftonePage } from '@/components/tools/HalftonePage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/halftone-generator');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/halftone-generator',
    keywords: ['halftone image generator', 'halftone svg', 'dtf halftone dot maker'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/halftone-generator');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Halftone Dot SVG Generator',
    description: resolved.seoDescription,
    path: '/tools/halftone-generator',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HalftonePage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/halftone-generator" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
