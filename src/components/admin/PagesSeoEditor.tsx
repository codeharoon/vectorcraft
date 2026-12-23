'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import { FaqListEditor } from '@/components/admin/FaqListEditor';
import {
  adminFetchPageOverrides,
  adminResetPageOverride,
  adminSavePageOverride,
  type FaqItem,
  type PageOverride,
} from '@/lib/blogApi';
import {
  EDITABLE_PAGES,
  type EditablePageDefault,
  type EditablePageGroup,
} from '@/lib/pageContent';

interface PageDraft {
  pageKey: string;
  seoTitle: string;
  seoDescription: string;
  h1: string;
  subtitle: string;
  faqs: FaqItem[];
}

function buildDraft(
  def: EditablePageDefault,
  override?: PageOverride,
): PageDraft {
  return {
    pageKey: def.pageKey,
    seoTitle: override?.seoTitle || def.seoTitle,
    seoDescription: override?.seoDescription || def.seoDescription,
    h1: override?.h1 || def.h1,
    subtitle: override?.subtitle || def.subtitle,
    faqs:
      override && override.faqs !== null
        ? override.faqs.map((f) => ({ ...f }))
        : def.faqs.map((f) => ({ ...f })),
  };
}

export function PagesSeoEditor({ token }: { token: string }) {
  const [overrides, setOverrides] = useState<Record<string, PageOverride>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [groupFilter, setGroupFilter] = useState<'All' | EditablePageGroup>('All');
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('/');
  const [draft, setDraft] = useState<PageDraft>(() => buildDraft(EDITABLE_PAGES[0]));
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedDefault = useMemo(
    () => EDITABLE_PAGES.find((p) => p.pageKey === selectedKey) || EDITABLE_PAGES[0],
    [selectedKey],
  );

  const loadOverrides = useCallback(async () => {
    setLoading(true);
    try {
      const map = await adminFetchPageOverrides(token);
      setOverrides(map);
      const def = EDITABLE_PAGES.find((p) => p.pageKey === selectedKey) || EDITABLE_PAGES[0];
      setDraft(buildDraft(def, map[def.pageKey]));
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load page settings',
      });
    } finally {
      setLoading(false);
    }
  }, [token, selectedKey]);

  useEffect(() => {
    loadOverrides();
  }, [loadOverrides]);

  const handleSelectPage = (def: EditablePageDefault) => {
    setSelectedKey(def.pageKey);
    setDraft(buildDraft(def, overrides[def.pageKey]));
    setBanner(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setBanner(null);
    try {
      const cleanedFaqs = draft.faqs
        .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
        .filter((f) => f.q && f.a);

      const saved = await adminSavePageOverride(token, {
        pageKey: draft.pageKey,
        seoTitle: draft.seoTitle.trim(),
        seoDescription: draft.seoDescription.trim(),
        h1: draft.h1.trim(),
        subtitle: draft.subtitle.trim(),
        faqs: cleanedFaqs,
      });

      setOverrides((prev) => ({ ...prev, [saved.pageKey]: saved }));
      setDraft(buildDraft(selectedDefault, saved));
      setBanner({
        type: 'ok',
        text: `Saved live SEO & FAQs for ${saved.pageKey}`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save page settings',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!overrides[selectedDefault.pageKey]) {
      setDraft(buildDraft(selectedDefault));
      return;
    }
    const confirmed = window.confirm(
      `Reset ${selectedDefault.pageKey} back to its built-in default copy?`,
    );
    if (!confirmed) return;

    setSaving(true);
    setBanner(null);
    try {
      await adminResetPageOverride(token, selectedDefault.pageKey);
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[selectedDefault.pageKey];
        return next;
      });
      setDraft(buildDraft(selectedDefault));
      setBanner({
        type: 'ok',
        text: `Reset ${selectedDefault.pageKey} to default values.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Reset failed',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EDITABLE_PAGES.filter((p) => {
      if (groupFilter !== 'All' && p.group !== groupFilter) return false;
      if (!q) return true;
      return (
        p.label.toLowerCase().includes(q) || p.pageKey.toLowerCase().includes(q)
      );
    });
  }, [groupFilter, search]);

  const customizedCount = Object.keys(overrides).length;
  const isSelectedCustom = Boolean(overrides[selectedDefault.pageKey]);
  const titleLen = draft.seoTitle.trim().length;
  const descLen = draft.seoDescription.trim().length;

  return (
    <div className="admin-pages-wrap">
      {banner && (
        <div
          className={`admin-alert ${
            banner.type === 'ok' ? 'admin-alert-ok' : 'admin-alert-err'
          }`}
        >
          {banner.type === 'ok' && <CheckCircle2 size={15} />}
          <span>{banner.text}</span>
          {banner.type === 'ok' && (
            <Link
              href={selectedDefault.pageKey}
              target="_blank"
              className="admin-alert-link"
            >
              View Live Page ↗
            </Link>
          )}
        </div>
      )}

      <div className="admin-layout">
        {/* Left Sidebar: All 27 Pages */}
        <aside className="admin-sidebar" aria-label="Editable site pages">
          <div className="admin-pages-progress">
            <span>
              <strong>{customizedCount}</strong> / {EDITABLE_PAGES.length} rewritten
            </span>
          </div>

          <div className="admin-search-box">
            <Search size={14} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter pages..."
              aria-label="Filter pages"
            />
          </div>

          <div className="admin-group-pills">
            {(['All', 'Core', 'Converters', 'Tools'] as const).map((grp) => (
              <button
                key={grp}
                type="button"
                className={groupFilter === grp ? 'active' : ''}
                onClick={() => setGroupFilter(grp)}
              >
                {grp}
              </button>
            ))}
          </div>

          <div className="admin-post-list">
            {loading ? (
              <div className="admin-list-empty">
                <Loader2 size={16} className="spin" /> Loading pages...
              </div>
            ) : (
              filteredPages.map((page) => {
                const customized = Boolean(overrides[page.pageKey]);
                return (
                  <button
                    key={page.pageKey}
                    type="button"
                    className={`admin-post-item${
                      selectedKey === page.pageKey ? ' active' : ''
                    }`}
                    onClick={() => handleSelectPage(page)}
                  >
                    <div className="admin-post-item-top">
                      <span
                        className={`admin-status-pill ${
                          customized ? 'published' : 'draft'
                        }`}
                      >
                        {customized ? 'Custom' : 'Default'}
                      </span>
                      <span className="admin-post-date">{page.group}</span>
                    </div>
                    <strong className="admin-post-title">{page.label}</strong>
                    <span className="admin-post-meta">{page.pageKey}</span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Editor Panel */}
        <section className="admin-editor-card" aria-label="Page SEO and FAQ editor">
          <div className="admin-editor-topbar">
            <div className="admin-editor-badge">
              <Globe size={15} />
              <span>{selectedDefault.label}</span>
              <code className="admin-route-chip">{selectedDefault.pageKey}</code>
              <span
                className={`admin-status-pill ${
                  isSelectedCustom ? 'published' : 'draft'
                }`}
              >
                {isSelectedCustom ? 'Custom' : 'Default'}
              </span>
            </div>

            <div className="admin-editor-actions">
              <Link
                href={selectedDefault.pageKey}
                target="_blank"
                className="btn btn-secondary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                View Live <ExternalLink size={13} />
              </Link>
              {isSelectedCustom && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={saving}
                  onClick={handleReset}
                >
                  <RotateCcw size={13} /> Reset Default
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving}
                onClick={handleSave}
              >
                {saving ? (
                  <Loader2 size={13} className="spin" />
                ) : (
                  <Save size={13} />
                )}
                Save Page SEO &amp; FAQs
              </button>
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="admin-field admin-field-full">
              <label htmlFor="page-seo-title">
                SEO Title Tag{' '}
                <span
                  className={`admin-char-badge${titleLen > 65 ? ' warn' : ''}`}
                >
                  {titleLen} / 60–65 chars
                </span>
              </label>
              <input
                id="page-seo-title"
                type="text"
                value={draft.seoTitle}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, seoTitle: e.target.value }))
                }
                placeholder="Write your own SEO title tag..."
              />
            </div>

            <div className="admin-field admin-field-full">
              <label htmlFor="page-seo-desc">
                SEO Meta Description{' '}
                <span
                  className={`admin-char-badge${descLen > 160 ? ' warn' : ''}`}
                >
                  {descLen} / 150–160 chars
                </span>
              </label>
              <textarea
                id="page-seo-desc"
                rows={3}
                value={draft.seoDescription}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, seoDescription: e.target.value }))
                }
                placeholder="Write a natural human meta description..."
              />
            </div>

            <div className="admin-field admin-field-full">
              <div className="admin-serp-preview">
                <span className="admin-serp-url">
                  vectorcraft.app
                  {selectedDefault.pageKey === '/' ? '' : selectedDefault.pageKey}
                </span>
                <div className="admin-serp-title">
                  {draft.seoTitle || selectedDefault.seoTitle}
                </div>
                <p className="admin-serp-desc">
                  {draft.seoDescription || selectedDefault.seoDescription}
                </p>
              </div>
            </div>

            {selectedDefault.supportsHeroCopy && (
              <>
                <div className="admin-field admin-field-full">
                  <label htmlFor="page-h1">On-Page H1 Heading</label>
                  <input
                    id="page-h1"
                    type="text"
                    value={draft.h1}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, h1: e.target.value }))
                    }
                    placeholder="Main visible H1 heading"
                  />
                </div>

                <div className="admin-field admin-field-full">
                  <label htmlFor="page-subtitle">Hero Subtitle / Intro Copy</label>
                  <textarea
                    id="page-subtitle"
                    rows={2}
                    value={draft.subtitle}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, subtitle: e.target.value }))
                    }
                    placeholder="Intro paragraph shown under the H1"
                  />
                </div>
              </>
            )}
          </div>

          <FaqListEditor
            faqs={draft.faqs}
            onChange={(nextFaqs) => setDraft((d) => ({ ...d, faqs: nextFaqs }))}
            title={`FAQs for ${selectedDefault.label}`}
            helperText="Every question and answer here renders on the page and inside FAQPage JSON-LD. Delete all rows if you prefer no FAQ on this page."
          />
        </section>
      </div>
    </div>
  );
}
