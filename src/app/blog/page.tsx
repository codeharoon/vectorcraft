import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Search, Tag } from 'lucide-react';
import { FaqSection } from '@/components/FaqSection';
import { ToolsDirectoryGrid } from '@/components/ToolsDirectoryGrid';
import { BLOG_FAQS } from '@/data/toolFaqs';
import { fetchPublishedPosts, formatBlogDate } from '@/lib/blogApi';
import { SITE_URL, buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'VectorCraft Blog — Vectorization Guides, Cricut Cut Files & Laser Prep',
  description:
    'Tutorials and workflows for converting PNG/JPG to SVG, EPS, DXF, and Vector PDF, preparing Cricut layers, cleaning blurry logos, and engraving on LightBurn.',
  path: '/blog',
  keywords: [
    'vectorization tutorials',
    'png to svg guide',
    'cricut svg workflow',
    'lightburn dxf guide',
    'svg vs eps vs dxf',
  ],
});

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const activeCategory = sp.category || 'All';
  const query = sp.q || '';

  const { posts, categories } = await fetchPublishedPosts({
    category: activeCategory !== 'All' ? activeCategory : undefined,
    q: query || undefined,
  });

  const featured = !query && activeCategory === 'All' ? posts[0] : undefined;
  const gridPosts = featured ? posts.slice(1) : posts;

  const blogSchema = [
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'VectorCraft Blog',
      url: `${SITE_URL}/blog`,
      description:
        'Free guides on image vectorization, SVG optimization, Cricut Design Space cut files, and CNC/laser DXF preparation.',
      blogPost: posts.map((p) => ({
        '@type': 'BlogPosting',
        headline: p.title,
        url: `${SITE_URL}/blog/${p.slug}`,
        datePublished: p.publishedAt || p.createdAt,
        dateModified: p.updatedAt,
        author: { '@type': 'Organization', name: p.author || 'VectorCraft Editorial' },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: BLOG_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a },
      })),
    },
  ];

  return (
    <main className="blog-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogSchema) }}
      />

      <section className="blog-hero">
        <div className="blog-hero-inner">
          <div className="blog-hero-top">
            <div>
              <span className="eyebrow">
                <BookOpen size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
                Guides &amp; Tutorials
              </span>
              <h1>VectorCraft Blog</h1>
              <p className="blog-lead">
                Practical playbooks for crisp vector tracing, Cricut &amp; vinyl cut layers, commercial print formats, and laser engraving workflows.
              </p>
            </div>

            <form action="/blog" method="get" className="blog-search-form" role="search">
              {activeCategory !== 'All' && (
                <input type="hidden" name="category" value={activeCategory} />
              )}
              <Search size={15} className="blog-search-icon" aria-hidden="true" />
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search tutorials..."
                aria-label="Search blog posts"
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                Search
              </button>
            </form>
          </div>

          <div className="blog-category-bar" aria-label="Filter by category">
            <Link
              href={query ? `/blog?q=${encodeURIComponent(query)}` : '/blog'}
              className={`blog-cat-pill${activeCategory === 'All' ? ' active' : ''}`}
            >
              All Articles
            </Link>
            {categories.map((cat) => {
              const params = new URLSearchParams();
              params.set('category', cat);
              if (query) params.set('q', query);
              return (
                <Link
                  key={cat}
                  href={`/blog?${params.toString()}`}
                  className={`blog-cat-pill${
                    activeCategory.toLowerCase() === cat.toLowerCase() ? ' active' : ''
                  }`}
                >
                  {cat}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="blog-container">
        {posts.length === 0 ? (
          <div className="blog-empty-card">
            <h2>No articles matched your filter</h2>
            <p>
              Try clearing your search or explore all published vectorization guides.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <Link href="/blog" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                View All Articles
              </Link>
              <Link href="/" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                Open Vectorizer
              </Link>
            </div>
          </div>
        ) : (
          <>
            {featured && (
              <article className="blog-featured-card">
                <Link href={`/blog/${featured.slug}`} className="blog-featured-media">
                  {featured.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={featured.coverImage} alt={featured.title} />
                  ) : (
                    <div className="blog-cover-fallback">
                      <span>{featured.category}</span>
                    </div>
                  )}
                </Link>
                <div className="blog-featured-body">
                  <div className="blog-card-meta">
                    <span className="swatch-tag">{featured.category}</span>
                    <span>{formatBlogDate(featured.publishedAt || featured.createdAt)}</span>
                    <span className="blog-meta-dot">·</span>
                    <span className="blog-meta-read">
                      <Clock size={12} /> {featured.readingTimeMin} min read
                    </span>
                  </div>
                  <h2>
                    <Link href={`/blog/${featured.slug}`}>{featured.title}</Link>
                  </h2>
                  <p>{featured.excerpt}</p>
                  <div className="blog-card-footer">
                    <div className="blog-tag-list">
                      {featured.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="blog-mini-tag">
                          <Tag size={10} /> {tag}
                        </span>
                      ))}
                    </div>
                    <Link href={`/blog/${featured.slug}`} className="blog-read-more">
                      Read Guide <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {gridPosts.length > 0 && (
              <div className="blog-grid">
                {gridPosts.map((post) => (
                  <article key={post.id} className="blog-card">
                    <Link href={`/blog/${post.slug}`} className="blog-card-media">
                      {post.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={post.coverImage} alt={post.title} />
                      ) : (
                        <div className="blog-cover-fallback">
                          <span>{post.category}</span>
                        </div>
                      )}
                    </Link>
                    <div className="blog-card-body">
                      <div className="blog-card-meta">
                        <span className="swatch-tag">{post.category}</span>
                        <span>{formatBlogDate(post.publishedAt || post.createdAt)}</span>
                        <span className="blog-meta-dot">·</span>
                        <span className="blog-meta-read">
                          <Clock size={12} /> {post.readingTimeMin} min
                        </span>
                      </div>
                      <h3>
                        <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                      </h3>
                      <p>{post.excerpt}</p>
                      <div className="blog-card-footer">
                        <span className="blog-author-label">{post.author}</span>
                        <Link href={`/blog/${post.slug}`} className="blog-read-more">
                          Read <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        <ToolsDirectoryGrid />
        <FaqSection faqs={BLOG_FAQS} id="blog-faq-heading" />
      </div>
    </main>
  );
}
