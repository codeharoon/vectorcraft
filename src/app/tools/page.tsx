import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { CONVERTER_SEO_ROUTES, UTILITY_TOOLS } from '@/data/seoRoutes';
import { TOOLS_HUB_FAQS } from '@/data/toolFaqs';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title:
    'All 24 Free Image & Vector Tools — Converters, BG Remover, Upscaler & SVG Utilities | VectorCraft',
  description:
    'Explore all 24 free VectorCraft tools: PNG/JPG/WebP/GIF/BMP to SVG, EPS, PDF, DXF, Cricut & LightBurn converters, Background Remover, Upscaler, Signature, Halftone, Favicon Pack, SVG Editor & Batch Vectorizer.',
  path: '/tools',
});

export default function ToolsHubPage() {
  const formatConverters = CONVERTER_SEO_ROUTES.filter((r) => r.category !== 'maker');
  const makerConverters = CONVERTER_SEO_ROUTES.filter((r) => r.category === 'maker');

  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Free Image & Vector Toolkit',
    description:
      'Directory of 24 free browser and FastAPI tools for vectorizing images, removing backgrounds, upscaling logos, optimizing SVGs, and generating maker cut files.',
    path: '/tools',
    faqs: TOOLS_HUB_FAQS,
  });

  return (
    <main className="tool-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">100% Free · Zero Signup · 24 Tools</span>
          <h1>Image Cleanup, Vector Converters &amp; Maker Utilities</h1>
          <p className="tool-lead">
            Pre-process messy logos, convert raster artwork to SVG, EPS, Vector PDF, or AutoCAD DXF, edit SVGs, and batch-export ZIP archives—all completely free.
          </p>
        </div>
        <div className="tool-hero-actions">
          <Link href="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            Open Core Vectorizer
            <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <ToolsDirectoryGrid showHubLink={false} />

      <section className="hub-section">
        <h2 className="seo-section-heading">
          Free Pre-Processing, SVG &amp; Maker Utilities ({UTILITY_TOOLS.length})
        </h2>
        <div className="hub-grid">
          {UTILITY_TOOLS.map((tool) => (
            <Link key={tool.id} href={tool.path} className="hub-card" id={`hub-${tool.id}`}>
              <div className="hub-card-top">
                <span className="swatch-tag">{tool.badge}</span>
                <ArrowRight size={15} />
              </div>
              <h3>{tool.title}</h3>
              <p>{tool.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="hub-section">
        <h2 className="seo-section-heading">
          Raster to Vector Format Converters ({formatConverters.length})
        </h2>
        <div className="hub-grid">
          {formatConverters.map((route) => (
            <Link key={route.slug} href={route.path} className="hub-card" id={`hub-${route.slug}`}>
              <div className="hub-card-top">
                <span className="swatch-tag">
                  {route.inputLabel} → {route.outputLabel}
                </span>
                <ArrowRight size={15} />
              </div>
              <h3>{route.shortTitle}</h3>
              <p>{route.subtitle}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="hub-section">
        <h2 className="seo-section-heading">
          Maker, Cricut &amp; Laser Cut Converters ({makerConverters.length})
        </h2>
        <div className="hub-grid">
          {makerConverters.map((route) => (
            <Link key={route.slug} href={route.path} className="hub-card" id={`hub-${route.slug}`}>
              <div className="hub-card-top">
                <span className="swatch-tag">
                  {route.inputLabel} → {route.outputLabel}
                </span>
                <ArrowRight size={15} />
              </div>
              <h3>{route.shortTitle}</h3>
              <p>{route.subtitle}</p>
            </Link>
          ))}
        </div>
      </section>

      <FaqSection faqs={TOOLS_HUB_FAQS} id="tools-hub-faq-heading" />
    </main>
  );
}
