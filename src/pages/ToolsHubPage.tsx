import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CONVERTER_SEO_ROUTES, UTILITY_TOOLS } from '../data/seoRoutes';
import { usePageSeo } from '../hooks/usePageSeo';

export const ToolsHubPage: React.FC = () => {
  usePageSeo({
    title: 'All Image & Vector Tools — Converters, BG Remover, Upscaler & SVG Utilities | VectorCraft',
    description:
      'Explore all VectorCraft tools: PNG/JPG/WebP to SVG, PNG to DXF, Cricut & LightBurn converters, Background Remover, Logo Upscaler, Palette Extractor, and SVG Optimizer.',
    path: '/tools',
  });

  const formatConverters = CONVERTER_SEO_ROUTES.filter((r) => r.category !== 'maker');
  const makerConverters = CONVERTER_SEO_ROUTES.filter((r) => r.category === 'maker');

  return (
    <main className="tool-page">
      <header className="tool-hero">
        <div>
          <span className="eyebrow">VectorCraft Toolkit</span>
          <h1>Image Cleanup, Vector Converters &amp; SVG Utilities</h1>
          <p className="tool-lead">
            Pre-process messy logos, convert raster artwork to SVG, DXF, or Vector PDF, and optimize clean SVGs—all powered by our Python FastAPI engine.
          </p>
        </div>
        <div className="tool-hero-actions">
          <Link to="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            Open Core Vectorizer
            <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <section className="hub-section">
        <h2 className="seo-section-heading">Pre-Processing &amp; SVG Utilities</h2>
        <div className="hub-grid">
          {UTILITY_TOOLS.map((tool) => (
            <Link key={tool.id} to={tool.path} className="hub-card" id={`hub-${tool.id}`}>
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
        <h2 className="seo-section-heading">Raster to Vector Format Converters</h2>
        <div className="hub-grid">
          {formatConverters.map((route) => (
            <Link key={route.slug} to={route.path} className="hub-card" id={`hub-${route.slug}`}>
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
        <h2 className="seo-section-heading">Maker, Cricut &amp; Laser Cut Converters</h2>
        <div className="hub-grid">
          {makerConverters.map((route) => (
            <Link key={route.slug} to={route.path} className="hub-card" id={`hub-${route.slug}`}>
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
    </main>
  );
};
