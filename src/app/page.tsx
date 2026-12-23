import type { Metadata } from 'next';
import { VectorizerStudio } from '@/components/VectorizerStudio';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';
import type { SeoFaqItem } from '@/data/seoRoutes';

const HOME_FAQS: SeoFaqItem[] = [
  {
    q: 'Is VectorCraft completely free to use?',
    a: 'Yes. All 24 tools and vector converters—including SVG, AutoCAD DXF, PostScript EPS, native Vector PDF, and batch ZIP exports—are 100% free with no account signup and no watermarks.',
  },
  {
    q: 'Does VectorCraft truly vectorize images or just embed bitmaps?',
    a: 'VectorCraft builds genuine resolution-independent vector paths from straight lines and smooth cubic Bezier curves using a shared-boundary Vector Graph—never an embedded PNG inside an SVG or PDF shell.',
  },
  {
    q: 'Which input and output file formats are supported?',
    a: 'You can upload PNG, JPG, WebP, GIF, and BMP images up to 30 MB and export clean SVG, AutoCAD R2000 DXF, Encapsulated PostScript (EPSF-3.0), native Vector PDF 1.4, and upscaled transparent PNG.',
  },
  {
    q: 'Can I make cut files for Cricut, LightBurn, and CNC laser cutters?',
    a: 'Yes. Switch to the Cutting Strokes preset for thin hairline outlines (ideal for LightBurn, Glowforge, xTool, and CNC), or use Exact Cutout mode with Outer Mask background removal for multi-color Cricut Design Space vinyl layers.',
  },
  {
    q: 'How can I get cleaner vectors from a blurry or low-resolution logo?',
    a: 'Open our free Logo Upscaler & Denoiser or Background Remover first to remove JPEG compression artifacts and sharpen edges, then click "Send to Vectorizer" to trace the enhanced result directly.',
  },
  {
    q: 'Can I edit colors or remove the background after tracing?',
    a: 'Yes. Open the Palette tab to click any extracted color swatch and recolor, hide, or merge layers live. Under BG & Style, toggle Remove Background in Outer Mask mode to strip border backgrounds while preserving interior white highlights.',
  },
];

export const metadata: Metadata = buildPageMetadata({
  title: 'VectorCraft — Free Image to Vector Converter (SVG, DXF, EPS, Vector PDF)',
  description:
    'Convert PNG, JPG, WebP, GIF, and BMP images into clean shared-boundary SVG, AutoCAD DXF, EPSF-3.0, and native Vector PDF files for free—no login or watermarks.',
  path: '/',
  keywords: [
    'image to vector',
    'png to svg free',
    'vectorizer ai alternative',
    'jpg to svg',
    'png to dxf',
    'cricut svg converter',
  ],
});

export default function HomePage() {
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Image to Vector Converter',
    description:
      'Free online raster-to-vector converter turning PNG, JPG, WebP, GIF, and BMP images into clean SVG, AutoCAD DXF, PostScript EPS, and Vector PDF paths.',
    path: '/',
    faqs: HOME_FAQS,
  });

  return (
    <main className="home-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Compact Centered Vectorizer Studio */}
      <div className="home-studio-wrap">
        <VectorizerStudio routeKey="home" initialDemoId="wolf" />
      </div>

      {/* Multi-Column Color-Badged Tools Directory (Screenshot Style) */}
      <div className="home-section-wrap">
        <ToolsDirectoryGrid />
      </div>

      {/* Frequently Asked Questions */}
      <section className="home-section-wrap home-faq-section" aria-labelledby="home-faq-heading">
        <h2 id="home-faq-heading" className="seo-section-heading">
          Frequently asked questions
        </h2>
        <div className="seo-faq-list">
          {HOME_FAQS.map((faq) => (
            <details key={faq.q} className="seo-faq-item">
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
