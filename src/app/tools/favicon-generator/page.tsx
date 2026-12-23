import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { FaviconGeneratorPage } from '@/components/tools/FaviconGeneratorPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Favicon & App Icon Pack Generator (ICO, Apple Touch, PWA) | VectorCraft',
  description:
    'Generate multi-size favicon.ico (16/32/48px), Apple Touch 180px, Android Chrome 192/512px, site.webmanifest, and HTML head tags in one ZIP.',
  path: '/tools/favicon-generator',
  keywords: ['favicon generator from png', 'svg to ico', 'app icon pack generator'],
});

export default function Page() {
  const faqs = TOOL_FAQS['favicon-generator'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Favicon & App Icon Pack Generator',
    description:
      'Free favicon.ico, Apple Touch, Android PWA icon, and site.webmanifest ZIP generator.',
    path: '/tools/favicon-generator',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FaviconGeneratorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/favicon-generator" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
