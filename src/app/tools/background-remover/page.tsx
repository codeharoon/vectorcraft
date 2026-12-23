import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { BackgroundRemoverPage } from '@/components/tools/BackgroundRemoverPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/background-remover');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/background-remover',
    keywords: ['remove background free', 'transparent png maker', 'logo background remover'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/background-remover');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free Background Remover',
    description: resolved.seoDescription,
    path: '/tools/background-remover',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BackgroundRemoverPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/background-remover" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
