import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { MockupGeneratorPage } from '@/components/tools/MockupGeneratorPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/mockup-generator');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/mockup-generator',
    keywords: ['free logo mockup generator', 't-shirt logo preview', 'mug mockup online'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/mockup-generator');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Logo Merch Mockup Studio',
    description: resolved.seoDescription,
    path: '/tools/mockup-generator',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MockupGeneratorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/mockup-generator" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
