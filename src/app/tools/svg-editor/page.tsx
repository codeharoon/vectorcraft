import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { SvgEditorPage } from '@/components/tools/SvgEditorPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/svg-editor');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/svg-editor',
    keywords: ['change svg color online', 'free svg editor', 'svg recolor tool'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/svg-editor');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free SVG Editor & Color Swapper',
    description: resolved.seoDescription,
    path: '/tools/svg-editor',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgEditorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-editor" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
