import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { MockupGeneratorPage } from '@/components/tools/MockupGeneratorPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Logo Merch Mockup Studio — T-Shirt, Mug & Business Card Preview | VectorCraft',
  description:
    'Preview your vectorized SVG or PNG logo on a crewneck t-shirt, ceramic coffee mug, or letterpress business card and download high-resolution PNG mockups.',
  path: '/tools/mockup-generator',
  keywords: ['free logo mockup generator', 't-shirt logo preview', 'mug mockup online'],
});

export default function Page() {
  const faqs = TOOL_FAQS['mockup-generator'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Logo Merch Mockup Studio',
    description:
      'Preview SVG and PNG logos on t-shirts, coffee mugs, and business cards and download high-resolution PNG mockups for free.',
    path: '/tools/mockup-generator',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MockupGeneratorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/mockup-generator" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
