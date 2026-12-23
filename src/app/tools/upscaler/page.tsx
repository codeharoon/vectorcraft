import type { Metadata } from 'next';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { UpscalerPage } from '@/components/tools/UpscalerPage';
import { buildPageMetadata, buildSoftwareJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free Logo Upscaler & JPEG Artifact Denoiser | VectorCraft',
  description:
    'Upscale blurry low-resolution logos 2x or 4x while removing JPEG compression blocks and sharpening edges before converting them to SVG.',
  path: '/tools/upscaler',
  keywords: ['upscale image free', 'unblur logo', 'remove jpeg artifacts'],
});

export default function Page() {
  const jsonLd = buildSoftwareJsonLd({
    name: 'VectorCraft Logo Upscaler & JPEG Denoiser',
    description:
      'Free 2x/4x logo upscaler and edge-preserving JPEG artifact denoiser for cleaner vectorization.',
    path: '/tools/upscaler',
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <UpscalerPage />
      <div className="tool-dir-wrap">
        <ToolsDirectoryGrid currentHref="/tools/upscaler" />
      </div>
    </>
  );
}
