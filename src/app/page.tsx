import type { Metadata } from 'next';
import { VectorizerStudio } from '@/components/VectorizerStudio';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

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
  });

  return (
    <main className="home-studio-wrap">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <VectorizerStudio routeKey="home" initialDemoId="wolf" />
    </main>
  );
}
