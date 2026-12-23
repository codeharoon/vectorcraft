import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { SignatureToVectorPage } from '@/components/tools/SignatureToVectorPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/signature-to-vector');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/signature-to-vector',
    keywords: ['signature to png', 'transparent signature maker', 'convert signature to svg'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/signature-to-vector');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Signature to Vector & Transparent PNG Maker',
    description: resolved.seoDescription,
    path: '/tools/signature-to-vector',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SignatureToVectorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/signature-to-vector" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
