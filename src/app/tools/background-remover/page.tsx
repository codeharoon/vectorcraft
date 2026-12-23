import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { BackgroundRemoverPage } from '@/components/tools/BackgroundRemoverPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Background Remover & Transparent PNG Maker | VectorCraft',
  description:
    'Remove image backgrounds cleanly with outer flood-fill or color matching and soft edge feathering. Download transparent PNGs or send straight to the SVG vectorizer.',
  path: '/tools/background-remover',
  keywords: ['remove background free', 'transparent png maker', 'logo background remover'],
});

export default function Page() {
  const faqs = TOOL_FAQS['background-remover'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free Background Remover',
    description:
      'Remove backgrounds from logos and illustrations into crisp transparent PNGs with zero signup.',
    path: '/tools/background-remover',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BackgroundRemoverPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/background-remover" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
