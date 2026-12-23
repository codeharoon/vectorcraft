import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Calendar, ChevronRight, Clock, Tag, User } from 'lucide-react';
import { FaqSection } from '@/components/FaqSection';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { fetchPublishedPostBySlug, formatBlogDate } from '@/lib/blogApi';
import { getResolvedPageContent } from '@/lib/pageContent';
import { SITE_URL, buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchPublishedPostBySlug(slug);
  if (!data) {
    return { title: 'Article Not Found | VectorCraft Blog' };
  }
  const { post } = data;
  const meta = buildPageMetadata({
    title: post.seoTitle || `${post.title} | VectorCraft Blog`,
    description: post.seoDescription || post.excerpt,
    path: `/blog/${post.slug}`,
    keywords: [post.category.toLowerCase(), ...post.tags.map((t) => t.toLowerCase())],
  });
  return {
    ...meta,
    openGraph: {
      ...meta.openGraph,
      type: 'article',
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: post.updatedAt,
      authors: [post.author],
      tags: post.tags,
      ...(post.coverImage ? { images: [{ url: post.coverImage }] } : {}),
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, blogDefaults] = await Promise.all([
    fetchPublishedPostBySlug(slug),
    getResolvedPageContent('/blog'),
  ]);
  if (!data) {
    notFound();
  }

  const { post, related } = data;
  const canonical = `${SITE_URL}/blog/${post.slug}`;
  const articleFaqs = post.faqs && post.faqs.length > 0 ? post.faqs : blogDefaults.faqs;

  const articleJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.seoDescription || post.excerpt,
      url: canonical,
      mainEntityOfPage: canonical,
      datePublished: post.publishedAt || post.createdAt,
      dateModified: post.updatedAt,
      articleSection: post.category,
      keywords: post.tags.join(', '),
      author: {
        '@type': 'Person',
        name: post.author || 'VectorCraft Editorial',
      },
      publisher: {
        '@type': 'Organization',
        name: 'VectorCraft',
        url: SITE_URL,
      },
      ...(post.coverImage
        ? {
            image: post.coverImage.startsWith('http')
              ? post.coverImage
              : `${SITE_URL}${post.coverImage}`,
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'VectorCraft', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
      ],
    },
    ...(articleFaqs.length > 0
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: articleFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
          },
        ]
      : []),
  ];

  return (
    <main className="blog-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <article className="blog-article-shell">
        <div className="blog-article-inner">
          <nav className="seo-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">VectorCraft</Link>
            <ChevronRight size={13} />
            <Link href="/blog">Blog</Link>
            <ChevronRight size={13} />
            <Link href={`/blog?category=${encodeURIComponent(post.category)}`}>
              {post.category}
            </Link>
          </nav>

          <header className="blog-article-header">
            <div className="blog-card-meta">
              <span className="swatch-tag">{post.category}</span>
              <span className="blog-meta-read">
                <Calendar size={12} /> {formatBlogDate(post.publishedAt || post.createdAt)}
              </span>
              <span className="blog-meta-dot">·</span>
              <span className="blog-meta-read">
                <Clock size={12} /> {post.readingTimeMin} min read
              </span>
              <span className="blog-meta-dot">·</span>
              <span className="blog-meta-read">
                <User size={12} /> {post.author}
              </span>
            </div>

            <h1>{post.title}</h1>
            {post.excerpt && <p className="blog-article-excerpt">{post.excerpt}</p>}

            {post.tags.length > 0 && (
              <div className="blog-tag-list">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/blog?q=${encodeURIComponent(tag)}`}
                    className="blog-mini-tag"
                  >
                    <Tag size={10} /> {tag}
                  </Link>
                ))}
              </div>
            )}
          </header>

          {post.coverImage && (
            <div className="blog-article-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.coverImage} alt={post.title} />
            </div>
          )}

          <div className="blog-article-card">
            <MarkdownRenderer content={post.content} />
          </div>

          <section className="blog-cta-banner" aria-label="Try VectorCraft free">
            <div>
              <h3>Ready to vectorize your artwork for free?</h3>
              <p>
                Convert PNG, JPG, WebP, GIF, or BMP into clean SVG, AutoCAD DXF, PostScript EPS, or Vector PDF — zero signup and zero watermarks.
              </p>
            </div>
            <Link href="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>
              Open Vectorizer Studio
              <ArrowRight size={15} />
            </Link>
          </section>

          <div className="blog-back-row">
            <Link href="/blog" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
              <ArrowLeft size={13} /> Back to All Articles
            </Link>
          </div>
        </div>
      </article>

      <div className="blog-container">
        {related.length > 0 && (
          <section className="blog-related-section" aria-label="Related articles">
            <h2 className="seo-section-heading">More from the VectorCraft Blog</h2>
            <div className="blog-grid">
              {related.map((item) => (
                <article key={item.id} className="blog-card">
                  <Link href={`/blog/${item.slug}`} className="blog-card-media">
                    {item.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.coverImage} alt={item.title} />
                    ) : (
                      <div className="blog-cover-fallback">
                        <span>{item.category}</span>
                      </div>
                    )}
                  </Link>
                  <div className="blog-card-body">
                    <div className="blog-card-meta">
                      <span className="swatch-tag">{item.category}</span>
                      <span>{item.readingTimeMin} min read</span>
                    </div>
                    <h3>
                      <Link href={`/blog/${item.slug}`}>{item.title}</Link>
                    </h3>
                    <p>{item.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <ToolsDirectoryGrid />
        <FaqSection faqs={articleFaqs} id="article-faq-heading" />
      </div>
    </main>
  );
}
