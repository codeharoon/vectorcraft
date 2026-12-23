import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { UpscalerPage } from '@/components/tools/UpscalerPage';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/tools/upscaler');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: '/tools/upscaler',
    keywords: ['upscale image free', 'unblur logo', 'remove jpeg artifacts'],
  });
}

export default async function Page() {
  const resolved = await getResolvedPageContent('/tools/upscaler');
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Logo Upscaler & JPEG Denoiser',
    description: resolved.seoDescription,
    path: '/tools/upscaler',
    faqs: resolved.faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <UpscalerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/upscaler" />
        <FaqSection faqs={resolved.faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
