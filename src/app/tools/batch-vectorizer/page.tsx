import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { BatchVectorizerPage } from '@/components/tools/BatchVectorizerPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/batch-vectorizer');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/batch-vectorizer',
    keywords: ['batch image to svg', 'bulk png to svg converter', 'bulk vectorizer free'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/batch-vectorizer');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free Batch Image Vectorizer',
    description: resolved.seoDescription,
    path: '/tools/batch-vectorizer',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BatchVectorizerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/batch-vectorizer" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
