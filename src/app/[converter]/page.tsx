import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ChevronRight } from 'lucide-react';
import {
  CONVERTER_SEO_ROUTES,
  UTILITY_TOOLS,
  getConverterRoute,
  type ConverterSeoRoute,
} from '@/data/seoRoutes';
import { VectorizerStudio } from '@/components/VectorizerStudio';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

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

  return buildPageMetadata({
    title: route.titleTag,
    description: route.metaDescription,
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

  const relatedConverters = route.relatedSlugs
    .map((slug) => CONVERTER_SEO_ROUTES.find((r) => r.slug === slug))
    .filter((r): r is ConverterSeoRoute => Boolean(r));

  const jsonLd = buildSoftwareJsonLd({
    name: route.h1,
    description: route.metaDescription,
    path: route.path,
    faqs: route.faqs,
    steps: route.workflowSteps,
  });

  return (
    <main className="seo-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Server-Rendered SEO Hero Above the Interactive Studio */}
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
              <h1 id="seo-h1">{route.h1}</h1>
              <p className="seo-subtitle">{route.subtitle}</p>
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

      {/* Embedded Live Interactive Vectorizer Pre-Configured for this Route */}
      <section className="seo-studio-wrap" aria-label={`${route.shortTitle} Workspace`}>
        <VectorizerStudio
          routeKey={route.slug}
          initialDemoId={route.defaultDemoId}
          presetOptions={route.presetOptions}
          defaultExportFormat={route.defaultExportFormat}
          embedded
        />
      </section>

      {/* Server-Rendered SEO & AEO Content: Highlights, Spec Summary, Workflow, FAQs, Internal Links */}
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

        <section className="seo-section">
          <h2 className="seo-section-heading">Frequently asked questions</h2>
          <div className="seo-faq-list">
            {route.faqs.map((faq) => (
              <details key={faq.q} className="seo-faq-item" open>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="seo-section seo-internal-links">
          <div className="seo-links-col">
            <h2 className="seo-section-heading">Related format converters</h2>
            <div className="seo-link-cards">
              {relatedConverters.map((rel) => (
                <Link key={rel.slug} href={rel.path} className="seo-link-card">
                  <div>
                    <strong>{rel.shortTitle}</strong>
                    <span>
                      {rel.inputLabel} → {rel.outputLabel}
                    </span>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          </div>

          <div className="seo-links-col">
            <h2 className="seo-section-heading">Free cleanup &amp; vector tools</h2>
            <div className="seo-link-cards">
              {UTILITY_TOOLS.slice(0, 4).map((tool) => (
                <Link key={tool.id} href={tool.path} className="seo-link-card">
                  <div>
                    <strong>{tool.title}</strong>
                    <span>{tool.badge}</span>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
