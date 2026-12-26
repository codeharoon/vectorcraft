import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { FaqSection } from '@/components/FaqSection';
import { HeroDropzone } from '@/components/HeroDropzone';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { CONVERTER_SEO_ROUTES, getConverterRoute } from '@/data/seoRoutes';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const dynamicParams = false;

export function generateStaticParams(): Array<{ converter: string }> {
  return CONVERTER_SEO_ROUTES.map((route) => ({ converter: route.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ converter: string }>;
}): Promise<Metadata> {
  const { converter } = await params;
  const route = getConverterRoute(converter);
  if (!route) return {};

  const resolved = await getResolvedPageContent(route.path);

  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    path: route.path,
    keywords: [
      route.shortTitle.toLowerCase(),
      `free ${route.shortTitle.toLowerCase()}`,
      `${route.inputLabel.toLowerCase()} to ${route.outputLabel.toLowerCase()}`,
      'vectorcraft',
    ],
  });
}

export default async function ConverterPage({
  params,
}: {
  params: Promise<{ converter: string }>;
}) {
  const { converter } = await params;
  const route = getConverterRoute(converter);
  if (!route) notFound();

  const resolved = await getResolvedPageContent(route.path);

  const jsonLd = buildSoftwareJsonLd({
    name: resolved.h1,
    description: resolved.seoDescription,
    path: route.path,
    faqs: resolved.faqs,
    steps: route.workflowSteps,
  });

  return (
    <main className="seo-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Server-Rendered SEO Hero Above the Dropzone */}
      <section className="seo-hero">
        <div className="seo-hero-inner">
          <nav className="seo-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">VectorCraft</Link>
            <ChevronRight size={13} />
            <Link href="/tools">Converters</Link>
            <ChevronRight size={13} />
            <span>{route.shortTitle}</span>
          </nav>

          <div className="seo-hero-row">
            <div className="seo-hero-copy">
              <div className="seo-format-line">
                <span className="seo-format-tag">{route.inputLabel}</span>
                <span className="seo-format-arrow">→</span>
                <span className="seo-format-tag seo-format-tag-out">
                  {route.outputLabel}
                </span>
                <span className="seo-format-tag">100% Free · No Signup</span>
              </div>
              <h1 id="seo-h1">{resolved.h1}</h1>
              <p className="seo-subtitle">{resolved.subtitle}</p>
            </div>

            <div className="seo-prep-links">
              <span className="seo-prep-label">Prepare artwork first:</span>
              <Link href="/tools/background-remover" className="seo-prep-chip">
                Remove Background →
              </Link>
              <Link href="/tools/upscaler" className="seo-prep-chip">
                Upscale &amp; Denoise →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Upload Dropzone -> Opens Full-Screen Dark /editor Pre-Configured for this Format */}
      <section className="seo-studio-wrap" aria-label={`${route.shortTitle} Upload`}>
        <HeroDropzone
          compactHeader
          dropLabel={`Drop your ${route.inputLabel} file here`}
          sizeNote={`Exports ${route.outputLabel} · PNG, JPG, WebP, GIF, BMP up to 30 MB`}
          presetOptions={route.presetOptions}
          defaultExportFormat={route.defaultExportFormat}
          returnPath={route.path}
        />
      </section>

      {/* Server-Rendered SEO & AEO Content */}
      <div className="seo-content-container">
        <section className="seo-section">
          <h2 className="seo-section-heading">
            Why use VectorCraft for {route.shortTitle}
          </h2>
          <div className="seo-grid-3">
            {route.highlights.map((item) => (
              <article key={item.title} className="seo-card">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="seo-section">
          <h2 className="seo-section-heading">How it works</h2>
          <div className="seo-grid-3">
            {route.workflowSteps.map((s) => (
              <div key={s.step} className="seo-step-card">
                <span className="seo-step-num">{s.step}</span>
                <h3>{s.title}</h3>
                <p>{s.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <FaqSection faqs={resolved.faqs} id="converter-faq-heading" defaultOpenAll />

        <ToolsDirectoryGrid currentHref={route.path} />
      </div>
    </main>
  );
}
