import { useEffect } from 'react';
import type { SeoFaqItem } from '../data/seoRoutes';

interface PageSeoOptions {
  title: string;
  description: string;
  path: string;
  faqs?: SeoFaqItem[];
}

export function usePageSeo({ title, description, path, faqs }: PageSeoOptions): void {
  useEffect(() => {
    document.title = title;

    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = description;

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${path}`;

    const ldId = 'vectorcraft-seo-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const graph: Record<string, unknown>[] = [
      {
        '@type': 'SoftwareApplication',
        name: title.split('—')[0].trim(),
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        description,
        url: `${window.location.origin}${path}`,
      },
    ];

    if (faqs && faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      });
    }

    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }, [title, description, path, faqs]);
}
