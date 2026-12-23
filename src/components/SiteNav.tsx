import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Grid2x2, PenTool, Sparkles } from 'lucide-react';
import { CONVERTER_SEO_ROUTES, UTILITY_TOOLS } from '../data/seoRoutes';

export const SiteNav: React.FC = () => {
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState<'converters' | 'tools' | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isHome = location.pathname === '/';
  const isConverter = CONVERTER_SEO_ROUTES.some((r) => r.path === location.pathname);
  const isTool = location.pathname.startsWith('/tools/');

  return (
    <nav ref={navRef} className="site-nav" aria-label="Primary navigation">
      <div className="site-nav-inner">
        <div className="site-nav-left">
          <Link to="/" className="brand-mark" id="nav-brand-home">
            <div className="brand-icon" aria-hidden="true">
              <PenTool size={15} />
            </div>
            <span className="brand-title">VectorCraft</span>
          </Link>

          <div className="site-nav-links">
            <Link
              to="/"
              id="nav-studio"
              className={`nav-link ${isHome ? 'active' : ''}`}
            >
              Vectorizer
            </Link>

            <div className="nav-dropdown">
              <button
                type="button"
                id="nav-converters-trigger"
                className={`nav-link ${isConverter ? 'active' : ''}`}
                aria-expanded={openMenu === 'converters'}
                onClick={() =>
                  setOpenMenu((m) => (m === 'converters' ? null : 'converters'))
                }
              >
                Converters
                <ChevronDown size={13} />
              </button>
              {openMenu === 'converters' && (
                <div className="nav-menu" role="menu">
                  {CONVERTER_SEO_ROUTES.map((route) => (
                    <Link
                      key={route.slug}
                      to={route.path}
                      className={`nav-menu-item ${
                        location.pathname === route.path ? 'active' : ''
                      }`}
                    >
                      <span className="nav-menu-title">{route.shortTitle}</span>
                      <span className="nav-menu-meta">
                        {route.inputLabel} → {route.outputLabel}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="nav-dropdown">
              <button
                type="button"
                id="nav-tools-trigger"
                className={`nav-link ${isTool ? 'active' : ''}`}
                aria-expanded={openMenu === 'tools'}
                onClick={() =>
                  setOpenMenu((m) => (m === 'tools' ? null : 'tools'))
                }
              >
                <Sparkles size={13} />
                Cleanup &amp; Utilities
                <ChevronDown size={13} />
              </button>
              {openMenu === 'tools' && (
                <div className="nav-menu nav-menu-wide" role="menu">
                  {UTILITY_TOOLS.map((tool) => (
                    <Link
                      key={tool.id}
                      to={tool.path}
                      className={`nav-menu-item ${
                        location.pathname === tool.path ? 'active' : ''
                      }`}
                    >
                      <span className="nav-menu-title">{tool.title}</span>
                      <span className="nav-menu-meta">{tool.badge}</span>
                    </Link>
                  ))}
                  <div className="nav-menu-divider" />
                  <Link to="/tools" className="nav-menu-item">
                    <span className="nav-menu-title">Browse All Tools &amp; Converters →</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="site-nav-right">
          <Link
            to="/tools"
            id="nav-all-tools"
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <Grid2x2 size={13} />
            All Tools
          </Link>
        </div>
      </div>
    </nav>
  );
};
