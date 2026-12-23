'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, BookOpen, ChevronDown, Grid2x2, PenTool, Sparkles } from 'lucide-react';
import { CONVERTER_SEO_ROUTES } from '../data/seoRoutes';
import { ToolsDirectoryColumns } from './ToolsDirectoryGrid';

export const SiteNav: React.FC = () => {
  const pathname = usePathname() || '/';
  const [megaOpen, setMegaOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMegaOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const isHome = pathname === '/';
  const isConverter = CONVERTER_SEO_ROUTES.some((r) => r.path === pathname);
  const isTool = pathname.startsWith('/tools/');
  const isBlog = pathname === '/blog' || pathname.startsWith('/blog/');

  return (
    <nav ref={navRef} className="site-nav" aria-label="Primary navigation">
      <div className="site-nav-inner">
        <div className="site-nav-left">
          <Link href="/" className="brand-mark" id="nav-brand-home">
            <div className="brand-icon" aria-hidden="true">
              <PenTool size={15} />
            </div>
            <span className="brand-title">VectorCraft</span>
          </Link>

          <div className="site-nav-links">
            <Link
              href="/"
              id="nav-studio"
              className={`nav-link ${isHome ? 'active' : ''}`}
            >
              Vectorizer
            </Link>

            <button
              type="button"
              id="nav-tools-mega-trigger"
              className={`nav-link ${megaOpen || isConverter || isTool ? 'active' : ''}`}
              aria-expanded={megaOpen}
              aria-controls="nav-tools-mega-panel"
              onClick={() => setMegaOpen((prev) => !prev)}
            >
              <Sparkles size={13} />
              Tools
              <ChevronDown
                size={13}
                className={`nav-chevron${megaOpen ? ' nav-chevron-open' : ''}`}
              />
            </button>

            <Link
              href="/blog"
              id="nav-blog"
              className={`nav-link ${isBlog ? 'active' : ''}`}
            >
              <BookOpen size={13} />
              Blog
            </Link>
          </div>
        </div>

        <div className="site-nav-right">
          <Link
            href="/tools"
            id="nav-all-tools"
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <Grid2x2 size={13} />
            All Tools
          </Link>
        </div>
      </div>

      {megaOpen && (
        <div
          id="nav-tools-mega-panel"
          className="nav-mega-backdrop"
          role="region"
          aria-label="All VectorCraft tools menu"
        >
          <div className="nav-mega-shell">
            <div className="nav-mega-panel">
              <ToolsDirectoryColumns
                currentHref={pathname}
                onItemClick={() => setMegaOpen(false)}
              />

              <div className="nav-mega-footer">
                <span className="nav-mega-note">
                  All 24 converters &amp; utilities are 100% free — zero signup, zero watermarks.
                </span>
                <div className="nav-mega-footer-actions">
                  <Link
                    href="/blog"
                    className="nav-mega-footer-link"
                    onClick={() => setMegaOpen(false)}
                  >
                    Read Guides &amp; Blog
                  </Link>
                  <Link
                    href="/tools"
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                    onClick={() => setMegaOpen(false)}
                  >
                    Browse All 24 Tools
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};
