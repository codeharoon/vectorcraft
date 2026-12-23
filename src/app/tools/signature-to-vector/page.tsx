import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { SignatureToVectorPage } from '@/components/tools/SignatureToVectorPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Signature to Vector & Transparent PNG Maker | VectorCraft',
  description:
    'Convert a photo of a handwritten signature on paper—or draw one directly—into a crisp transparent PNG or scalable SVG for contracts, stamps, and laser engraving.',
  path: '/tools/signature-to-vector',
  keywords: ['signature to png', 'transparent signature maker', 'convert signature to svg'],
});

export default function Page() {
  const faqs = TOOL_FAQS['signature-to-vector'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Signature to Vector & Transparent PNG Maker',
    description:
      'Remove paper shadows from photographed signatures or sign on a pad and export transparent PNG or Vector SVG for free.',
    path: '/tools/signature-to-vector',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SignatureToVectorPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/signature-to-vector" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
