import type { Metadata } from 'next';
import type { SeoFaqItem } from '@/data/seoRoutes';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://vectorcraft.app'
).replace(/\/+$/, '');

export function buildPageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  const url = `${SITE_URL}${opts.path}`;
  return {
    title: opts.title,
    description: opts.description,
    keywords: opts.keywords,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: 'website',
      url,
      title: opts.title,
      description: opts.description,
      siteName: 'VectorCraft',
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
    },
  };
}

export function buildSoftwareJsonLd(opts: {
  name: string;
  description: string;
  path: string;
  faqs?: SeoFaqItem[];
  steps?: Array<{ title: string; detail: string }>;
}): Record<string, unknown> {
  const url = `${SITE_URL}${opts.path}`;
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'SoftwareApplication',
      name: opts.name,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      url,
      description: opts.description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  ];

  if (opts.steps && opts.steps.length > 0) {
    graph.push({
      '@type': 'HowTo',
      name: `How to use ${opts.name}`,
      step: opts.steps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.title,
        text: s.detail,
      })),
    });
  }

  if (opts.faqs && opts.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: opts.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
