import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { SvgOptimizerPage } from '@/components/tools/SvgOptimizerPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/svg-optimizer');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/svg-optimizer',
    keywords: ['minify svg', 'compress svg', 'svg cleaner online'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/svg-optimizer');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft SVG Optimizer & Minifier',
    description: resolved.seoDescription,
    path: '/tools/svg-optimizer',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgOptimizerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-optimizer" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
