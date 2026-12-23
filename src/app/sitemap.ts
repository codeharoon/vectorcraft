import type { MetadataRoute } from 'next';
import { CONVERTER_SEO_ROUTES, UTILITY_TOOLS } from '@/data/seoRoutes';
import { fetchPublishedPosts } from '@/lib/blogApi';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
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
    {
      url: `${SITE_URL}/blog`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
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

  const { posts } = await fetchPublishedPosts();
  const blogUrls: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt || post.publishedAt || now),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...base, ...converters, ...tools, ...blogUrls];
}
