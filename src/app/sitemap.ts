import type { MetadataRoute } from 'next';
import { CONVERTER_SEO_ROUTES, UTILITY_TOOLS } from '@/data/seoRoutes';
import { SITE_URL } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const base: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/tools`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
  ];

  const converters: MetadataRoute.Sitemap = CONVERTER_SEO_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  const tools: MetadataRoute.Sitemap = UTILITY_TOOLS.map((t) => ({
    url: `${SITE_URL}${t.path}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [...base, ...converters, ...tools];
}
