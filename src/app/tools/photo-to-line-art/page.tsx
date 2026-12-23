import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { LineArtPage } from '@/components/tools/LineArtPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/photo-to-line-art');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/photo-to-line-art',
    keywords: ['photo to line art', 'image to stencil', 'convert photo to sketch svg'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/photo-to-line-art');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Photo to Line Art & Stencil Converter',
    description: resolved.seoDescription,
    path: '/tools/photo-to-line-art',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LineArtPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/photo-to-line-art" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
