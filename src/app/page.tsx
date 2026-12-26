import type { Metadata } from 'next';
import { FaqSection } from '@/components/FaqSection';
import { HeroDropzone } from '@/components/HeroDropzone';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { getResolvedPageContent } from '@/lib/pageContent';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getResolvedPageContent('/');
  return buildPageMetadata({
    title: resolved.seoTitle,
    description: resolved.seoDescription,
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
}

export default async function HomePage() {
  const resolved = await getResolvedPageContent('/');
  const jsonLd = buildSoftwareJsonLd({
    name: resolved.h1 || 'VectorCraft Image to Vector Converter',
    description: resolved.seoDescription,
    path: '/',
    faqs: resolved.faqs,
  });

  return (
    <main className="home-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Screenshot-1 Clean Centered Hero & Crimson Dropzone -> opens /editor */}
      <div className="home-drop-wrap">
        <HeroDropzone
          heading={resolved.h1 || 'Online Image Vectorizer for All Your Needs'}
          subtitle={
            resolved.subtitle ||
            'Convert PNG, JPG, WebP, GIF, and BMP images into crisp vectors — anytime, anywhere.'
          }
          dropLabel="Drop your Image here"
          sizeNote="PNG, JPG, WebP, GIF, BMP · Size up to 30 MB"
          returnPath="/"
        />
      </div>

      {/* Multi-Column Color-Badged Tools Directory */}
      <div className="home-section-wrap">
        <ToolsDirectoryGrid />
      </div>

      {/* Frequently Asked Questions */}
      <div className="home-section-wrap home-faq-section">
        <FaqSection faqs={resolved.faqs} id="home-faq-heading" />
      </div>
    </main>
  );
}
