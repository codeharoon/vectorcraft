import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { FaviconGeneratorPage } from '@/components/tools/FaviconGeneratorPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/favicon-generator');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/favicon-generator',
    keywords: ['favicon generator from png', 'svg to ico', 'app icon pack generator'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/favicon-generator');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Favicon & App Icon Pack Generator',
    description: resolved.seoDescription,
    path: '/tools/favicon-generator',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FaviconGeneratorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/favicon-generator" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
