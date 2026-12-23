import type { SeoFaqItem } from '@/data/seoRoutes';

interface FaqSectionProps {
  faqs: SeoFaqItem[];
  heading?: string;
  id?: string;
  className?: string;
  defaultOpenAll?: boolean;
}

export function FaqSection({
  faqs,
  heading = 'Frequently asked questions',
  id = 'faq-heading',
  className = '',
  defaultOpenAll = false,
}: FaqSectionProps) {
  if (!faqs || faqs.length === 0) return null;

  return (
    <section
      className={`seo-section${className ? ` ${className}` : ''}`}
      aria-labelledby={id}
    >
      <h2 id={id} className="seo-section-heading">
        {heading}
      </h2>
      <div className="seo-faq-list">
        {faqs.map((faq) => (
          <details key={faq.q} className="seo-faq-item" open={defaultOpenAll}>
            <summary>{faq.q}</summary>
            <p>{faq.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
