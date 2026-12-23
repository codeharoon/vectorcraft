'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bold,
  CheckCircle2,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Globe,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  Loader2,
  Lock,
  LogOut,
  Quote,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { FaqListEditor } from '@/components/admin/FaqListEditor';
import { PagesSeoEditor } from '@/components/admin/PagesSeoEditor';
import {
  adminCreatePost,
  adminDeletePost,
  adminFetchPosts,
  adminLogin,
  adminUpdatePost,
  adminUploadBlogImage,
  adminVerifyToken,
  formatBlogDate,
  type BlogPost,
  type FaqItem,
} from '@/lib/blogApi';
import { EDITABLE_PAGES } from '@/lib/pageContent';

const TOKEN_STORAGE_KEY = 'vectorcraft_admin_token';

const PRESET_CATEGORIES = [
  'Tutorials',
  'Maker & Cricut',
  'Laser & CNC',
  'Vector Basics',
  'Print & Merch',
  'Guides',
];

interface EditorDraft {
  id: string | null;
  title: string;
  slug: string;
  slugTouched: boolean;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  tagsInput: string;
  faqs: FaqItem[];
  author: string;
  status: 'draft' | 'published';
  seoTitle: string;
  seoDescription: string;
}

function makeSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

function emptyDraft(): EditorDraft {
  return {
    id: null,
    title: '',
    slug: '',
    slugTouched: false,
    excerpt: '',
    content: '## Introduction\n\nWrite your guide here in Markdown...\n',
    coverImage: '',
    category: 'Tutorials',
    tagsInput: 'SVG, Vectorize',
    faqs: [],
    author: 'VectorCraft Editorial',
    status: 'draft',
    seoTitle: '',
    seoDescription: '',
  };
}

function postToDraft(post: BlogPost): EditorDraft {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    slugTouched: true,
    excerpt: post.excerpt,
    content: post.content,
    coverImage: post.coverImage,
    category: post.category || 'Guides',
    tagsInput: post.tags.join(', '),
    faqs: (post.faqs || []).map((f) => ({ ...f })),
    author: post.author || 'VectorCraft Editorial',
    status: post.status,
    seoTitle: post.seoTitle || '',
    seoDescription: post.seoDescription || '',
  };
}

export function BlogAdminClient() {
  const [token, setToken] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'blog' | 'pages'>('blog');

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<EditorDraft>(() => emptyDraft());
  const [editorMode, setEditorMode] = useState<'write' | 'split' | 'preview'>('split');

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const coverFileRef = useRef<HTMLInputElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loadPosts = useCallback(async (activeToken: string, query?: string) => {
    setLoadingPosts(true);
    try {
      const list = await adminFetchPosts(activeToken, query);
      setPosts(list);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load blog posts',
      });
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!saved) {
      setCheckingAuth(false);
      return;
    }
    adminVerifyToken(saved).then((ok) => {
      if (ok) {
        setToken(saved);
        loadPosts(saved);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
      setCheckingAuth(false);
    });
  }, [loadPosts]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await adminLogin(password);
      window.localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
      setPassword('');
      await loadPosts(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid password');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setPosts([]);
    setDraft(emptyDraft());
    setBanner(null);
  };

  const handleSelectPost = (post: BlogPost) => {
    setDraft(postToDraft(post));
    setBanner(null);
  };

  const handleNewPost = () => {
    setDraft(emptyDraft());
    setBanner(null);
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((d) => ({ ...d, content: `${d.content}${before}${placeholder}${after}` }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const selected = el.value.slice(start, end) || placeholder;
    const next =
      el.value.slice(0, start) + before + selected + after + el.value.slice(end);
    setDraft((d) => ({ ...d, content: next }));
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleCoverUpload = async (file?: File) => {
    if (!file || !token) return;
    setUploadingCover(true);
    setBanner(null);
    try {
      const uploaded = await adminUploadBlogImage(token, file);
      setDraft((d) => ({ ...d, coverImage: uploaded.url }));
      setBanner({ type: 'ok', text: `Cover uploaded (${uploaded.width}×${uploaded.height})` });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Cover upload failed',
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleInlineImageUpload = async (file?: File) => {
    if (!file || !token) return;
    setUploadingInline(true);
    setBanner(null);
    try {
      const uploaded = await adminUploadBlogImage(token, file);
      const caption = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      insertSnippet(`\n![${caption}](${uploaded.url})\n`);
      setBanner({ type: 'ok', text: 'Image inserted into article body.' });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Inline image upload failed',
      });
    } finally {
      setUploadingInline(false);
    }
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (!token) return;
    if (!draft.title.trim()) {
      setBanner({ type: 'err', text: 'Please enter a post title before saving.' });
      return;
    }
    if (!draft.content.trim()) {
      setBanner({ type: 'err', text: 'Article content cannot be empty.' });
      return;
    }

    setSaving(true);
    setBanner(null);
    const payload = {
      title: draft.title.trim(),
      slug: draft.slug.trim() || undefined,
      excerpt: draft.excerpt.trim(),
      content: draft.content,
      coverImage: draft.coverImage.trim(),
      category: draft.category.trim() || 'Guides',
      tags: draft.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      faqs: draft.faqs
        .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
        .filter((f) => f.q && f.a),
      author: draft.author.trim() || 'VectorCraft Editorial',
      status: targetStatus,
      seoTitle: draft.seoTitle.trim(),
      seoDescription: draft.seoDescription.trim(),
    };

    try {
      const saved = draft.id
        ? await adminUpdatePost(token, draft.id, payload)
        : await adminCreatePost(token, payload);
      setDraft(postToDraft(saved));
      await loadPosts(token, searchQuery);
      setBanner({
        type: 'ok',
        text:
          targetStatus === 'published'
            ? `Published live at /blog/${saved.slug}`
            : `Saved draft "${saved.title}"`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !draft.id) return;
    const confirmed = window.confirm(
      `Permanently delete "${draft.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setSaving(true);
    setBanner(null);
    try {
      await adminDeletePost(token, draft.id);
      setDraft(emptyDraft());
      await loadPosts(token, searchQuery);
      setBanner({ type: 'ok', text: 'Article deleted.' });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Delete failed',
      });
    } finally {
      setSaving(false);
    }
  };

  if (checkingAuth) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <Loader2 size={22} className="spin" />
          <p>Checking admin session...</p>
        </div>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <div className="admin-login-icon" aria-hidden="true">
            <Lock size={20} />
          </div>
          <h1>VectorCraft Blog Admin</h1>
          <p className="admin-login-sub">
            Sign in with your admin password to create, edit, and publish blog articles.
          </p>

          <form onSubmit={handleLogin} className="admin-login-form">
            <label htmlFor="admin-password-input">Admin Password</label>
            <input
              id="admin-password-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              autoFocus
              required
            />
            {authError && <div className="admin-alert admin-alert-err">{authError}</div>}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loggingIn || !password}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {loggingIn ? <Loader2 size={15} className="spin" /> : <Lock size={15} />}
              {loggingIn ? 'Signing in...' : 'Sign In to Blog Admin'}
            </button>
          </form>

          <p className="admin-login-hint">
            Set via <code>ADMIN_PASSWORD</code> in <code>.env</code> (local default:{' '}
            <code>vectorcraft123</code>).
          </p>
        </div>
      </main>
    );
  }

  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const draftCount = posts.length - publishedCount;
  const previewTitle = draft.seoTitle || draft.title || 'Untitled Article | VectorCraft Blog';
  const previewDesc =
    draft.seoDescription ||
    draft.excerpt ||
    'Preview how your VectorCraft blog article appears in Google search results.';

  return (
    <main className="admin-page">
      <input
        ref={coverFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleCoverUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={inlineFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleInlineImageUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <header className="admin-header">
        <div>
          <span className="eyebrow">Content &amp; SEO Studio</span>
          <h1>VectorCraft Admin Panel</h1>
          <p className="admin-subtitle">
            {publishedCount} published posts · {draftCount} drafts · {EDITABLE_PAGES.length} editable pages — all changes update live HTML &amp; JSON-LD immediately.
          </p>
        </div>

        <div className="admin-header-actions">
          {activeTab === 'blog' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleNewPost}>
              <FilePlus2 size={14} /> New Article
            </button>
          )}
          <Link
            href="/blog"
            target="_blank"
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            View Live Blog <ExternalLink size={13} />
          </Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            <LogOut size={13} /> Log Out
          </button>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Admin sections">
        <button
          type="button"
          className={`admin-tab-btn${activeTab === 'blog' ? ' active' : ''}`}
          onClick={() => setActiveTab('blog')}
        >
          <FileText size={14} />
          Blog Posts ({posts.length})
        </button>
        <button
          type="button"
          className={`admin-tab-btn${activeTab === 'pages' ? ' active' : ''}`}
          onClick={() => setActiveTab('pages')}
        >
          <Globe size={14} />
          Pages &amp; SEO Content ({EDITABLE_PAGES.length})
        </button>
      </nav>

      {activeTab === 'pages' ? (
        <PagesSeoEditor token={token} />
      ) : (
        <>
          {banner && (
            <div
              className={`admin-alert ${
                banner.type === 'ok' ? 'admin-alert-ok' : 'admin-alert-err'
              }`}
            >
              {banner.type === 'ok' && <CheckCircle2 size={15} />}
              <span>{banner.text}</span>
              {banner.type === 'ok' && draft.status === 'published' && draft.slug && (
                <Link href={`/blog/${draft.slug}`} target="_blank" className="admin-alert-link">
                  Open Article ↗
                </Link>
              )}
            </div>
          )}

          <div className="admin-layout">
        {/* Left Sidebar: Posts List */}
        <aside className="admin-sidebar" aria-label="All blog posts">
          <div className="admin-search-box">
            <Search size={14} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                const q = e.target.value;
                setSearchQuery(q);
                if (token) loadPosts(token, q);
              }}
              placeholder="Filter articles..."
              aria-label="Filter articles"
            />
          </div>

          <div className="admin-post-list">
            {loadingPosts && posts.length === 0 ? (
              <div className="admin-list-empty">
                <Loader2 size={16} className="spin" /> Loading posts...
              </div>
            ) : posts.length === 0 ? (
              <div className="admin-list-empty">No posts yet. Click &ldquo;New Article&rdquo;.</div>
            ) : (
              posts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  className={`admin-post-item${draft.id === post.id ? ' active' : ''}`}
                  onClick={() => handleSelectPost(post)}
                >
                  <div className="admin-post-item-top">
                    <span
                      className={`admin-status-pill ${
                        post.status === 'published' ? 'published' : 'draft'
                      }`}
                    >
                      {post.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span className="admin-post-date">
                      {formatBlogDate(post.publishedAt || post.updatedAt)}
                    </span>
                  </div>
                  <strong className="admin-post-title">{post.title}</strong>
                  <span className="admin-post-meta">
                    {post.category} · /{post.slug}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Panel: Article Editor */}
        <section className="admin-editor-card" aria-label="Blog article editor">
          <div className="admin-editor-topbar">
            <div className="admin-editor-badge">
              <FileText size={14} />
              <span>{draft.id ? 'Editing Article' : 'New Article'}</span>
              <span
                className={`admin-status-pill ${
                  draft.status === 'published' ? 'published' : 'draft'
                }`}
              >
                {draft.status === 'published' ? 'Published' : 'Draft'}
              </span>
            </div>

            <div className="admin-editor-actions">
              {draft.id && draft.status === 'published' && (
                <Link
                  href={`/blog/${draft.slug}`}
                  target="_blank"
                  className="btn btn-secondary btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <Eye size={13} /> View Live
                </Link>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={saving}
                onClick={() => handleSave('draft')}
              >
                <Save size={13} /> Save Draft
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving}
                onClick={() => handleSave('published')}
              >
                {saving ? <Loader2 size={13} className="spin" /> : <CheckCircle2 size={13} />}
                {draft.id && draft.status === 'published' ? 'Update Live' : 'Publish'}
              </button>
              {draft.id && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm admin-btn-danger"
                  disabled={saving}
                  onClick={handleDelete}
                  title="Delete article"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="admin-field admin-field-full">
              <label htmlFor="post-title">Article Title</label>
              <input
                id="post-title"
                type="text"
                value={draft.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((d) => ({
                    ...d,
                    title: val,
                    slug: d.slugTouched ? d.slug : makeSlug(val),
                  }));
                }}
                placeholder="e.g. How to Convert PNG to SVG for Cricut"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="post-slug">URL Slug (/blog/...)</label>
              <input
                id="post-slug"
                type="text"
                value={draft.slug}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, slug: e.target.value, slugTouched: true }))
                }
                placeholder="auto-generated-from-title"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="post-category">Category</label>
              <input
                id="post-category"
                list="blog-category-presets"
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                placeholder="Tutorials"
              />
              <datalist id="blog-category-presets">
                {PRESET_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="admin-field">
              <label htmlFor="post-tags">Tags (comma separated)</label>
              <input
                id="post-tags"
                type="text"
                value={draft.tagsInput}
                onChange={(e) => setDraft((d) => ({ ...d, tagsInput: e.target.value }))}
                placeholder="SVG, Cricut, Tutorial"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="post-author">Author</label>
              <input
                id="post-author"
                type="text"
                value={draft.author}
                onChange={(e) => setDraft((d) => ({ ...d, author: e.target.value }))}
                placeholder="VectorCraft Editorial"
              />
            </div>

            <div className="admin-field admin-field-full">
              <label htmlFor="post-cover">Cover Image URL or Upload</label>
              <div className="admin-cover-row">
                <input
                  id="post-cover"
                  type="text"
                  value={draft.coverImage}
                  onChange={(e) => setDraft((d) => ({ ...d, coverImage: e.target.value }))}
                  placeholder="/demos/wolf-mascot.jpg or upload an image..."
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={uploadingCover}
                  onClick={() => coverFileRef.current?.click()}
                >
                  {uploadingCover ? (
                    <Loader2 size={13} className="spin" />
                  ) : (
                    <Upload size={13} />
                  )}
                  Upload Cover
                </button>
              </div>
              {draft.coverImage && (
                <div className="admin-cover-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={draft.coverImage} alt="Cover preview" />
                </div>
              )}
            </div>

            <div className="admin-field admin-field-full">
              <label htmlFor="post-excerpt">Short Excerpt</label>
              <textarea
                id="post-excerpt"
                rows={2}
                value={draft.excerpt}
                onChange={(e) => setDraft((d) => ({ ...d, excerpt: e.target.value }))}
                placeholder="One or two sentences summarizing the guide (shown on blog cards & RSS/SEO fallback)."
              />
            </div>
          </div>

          {/* Markdown Toolbar + Editor / Preview */}
          <div className="admin-md-shell">
            <div className="admin-md-toolbar">
              <div className="admin-md-buttons">
                <button
                  type="button"
                  title="Heading 2"
                  onClick={() => insertSnippet('\n## ', '\n', 'Section Heading')}
                >
                  <Heading2 size={14} />
                </button>
                <button
                  type="button"
                  title="Heading 3"
                  onClick={() => insertSnippet('\n### ', '\n', 'Subheading')}
                >
                  <Heading3 size={14} />
                </button>
                <button
                  type="button"
                  title="Bold"
                  onClick={() => insertSnippet('**', '**', 'bold text')}
                >
                  <Bold size={14} />
                </button>
                <button
                  type="button"
                  title="Italic"
                  onClick={() => insertSnippet('*', '*', 'italic text')}
                >
                  <Italic size={14} />
                </button>
                <button
                  type="button"
                  title="Bullet list"
                  onClick={() => insertSnippet('\n- ', '\n', 'List item')}
                >
                  <List size={14} />
                </button>
                <button
                  type="button"
                  title="Callout quote"
                  onClick={() => insertSnippet('\n> **Pro tip:** ', '\n', 'Helpful note')}
                >
                  <Quote size={14} />
                </button>
                <button
                  type="button"
                  title="Link"
                  onClick={() => insertSnippet('[', '](/png-to-svg)', 'PNG to SVG')}
                >
                  <Link2 size={14} />
                </button>
                <button
                  type="button"
                  title="Upload & insert image"
                  disabled={uploadingInline}
                  onClick={() => inlineFileRef.current?.click()}
                >
                  {uploadingInline ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <ImagePlus size={14} />
                  )}
                </button>
              </div>

              <div className="admin-mode-tabs" role="tablist">
                {(['write', 'split', 'preview'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={editorMode === m}
                    className={editorMode === m ? 'active' : ''}
                    onClick={() => setEditorMode(m)}
                  >
                    {m === 'write' ? 'Write' : m === 'split' ? 'Split' : 'Preview'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`admin-md-body mode-${editorMode}`}>
              {editorMode !== 'preview' && (
                <textarea
                  ref={textareaRef}
                  className="admin-md-textarea"
                  value={draft.content}
                  onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                  placeholder="Write your article in Markdown..."
                  aria-label="Article Markdown content"
                />
              )}
              {editorMode !== 'write' && (
                <div className="admin-md-preview">
                  <MarkdownRenderer content={draft.content} />
                </div>
              )}
            </div>
          </div>

          {/* Per-Article Custom FAQs */}
          <FaqListEditor
            faqs={draft.faqs}
            onChange={(nextFaqs) => setDraft((d) => ({ ...d, faqs: nextFaqs }))}
            title="Article FAQs (Optional)"
            helperText="Add custom FAQs specific to this blog post. Leave empty to fall back to the default /blog FAQs."
          />

          {/* SEO & SERP Preview */}
          <details className="admin-seo-panel">
            <summary>SEO Metadata &amp; Google Snippet Preview</summary>
            <div className="admin-seo-body">
              <div className="admin-field">
                <label htmlFor="post-seo-title">
                  SEO Title ({(draft.seoTitle || draft.title).length}/65 chars)
                </label>
                <input
                  id="post-seo-title"
                  type="text"
                  value={draft.seoTitle}
                  onChange={(e) => setDraft((d) => ({ ...d, seoTitle: e.target.value }))}
                  placeholder="Optional custom <title> tag"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="post-seo-desc">
                  Meta Description ({(draft.seoDescription || draft.excerpt).length}/160 chars)
                </label>
                <textarea
                  id="post-seo-desc"
                  rows={2}
                  value={draft.seoDescription}
                  onChange={(e) => setDraft((d) => ({ ...d, seoDescription: e.target.value }))}
                  placeholder="Optional custom meta description"
                />
              </div>

              <div className="admin-serp-preview">
                <span className="admin-serp-url">
                  vectorcraft.app › blog › {draft.slug || 'your-post-slug'}
                </span>
                <div className="admin-serp-title">{previewTitle}</div>
                <p className="admin-serp-desc">{previewDesc}</p>
              </div>
            </div>
          </details>
        </section>
      </div>
        </>
      )}
    </main>
  );
}
