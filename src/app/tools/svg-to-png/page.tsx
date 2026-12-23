import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { SvgToPngPage } from '@/components/tools/SvgToPngPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/svg-to-png');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/svg-to-png',
    keywords: ['svg to png', 'svg to png 300 dpi', 'transparent svg to png'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/svg-to-png');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft SVG to PNG Converter',
    description: resolved.seoDescription,
    path: '/tools/svg-to-png',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgToPngPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-to-png" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
