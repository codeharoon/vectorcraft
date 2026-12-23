import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { TOOL_FAQS } from '@/data/toolFaqs';
import { SvgOptimizerPage } from '@/components/tools/SvgOptimizerPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free SVG Optimizer & Minifier — Compress & Clean SVG Code | VectorCraft',
  description:
    'Minify and clean SVG files online by stripping editor metadata, comments, empty groups, and excess decimal precision with live byte savings.',
  path: '/tools/svg-optimizer',
  keywords: ['minify svg', 'compress svg', 'svg cleaner online'],
});

export default function Page() {
  const faqs = TOOL_FAQS['svg-optimizer'] ?? [];
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft SVG Optimizer & Minifier',
    description:
      'Free online SVG cleaner and minifier removing editor junk and shrinking SVG file sizes.',
    path: '/tools/svg-optimizer',
    faqs,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SvgOptimizerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/svg-optimizer" />
        <FaqSection faqs={faqs} id="tool-faq-heading" />
      </div>
    </>
  );
}
