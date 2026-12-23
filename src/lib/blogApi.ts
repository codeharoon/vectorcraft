export interface FaqItem {
  q: string;
  a: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  tags: string[];
  faqs: FaqItem[];
  author: string;
  status: 'draft' | 'published';
  seoTitle: string;
  seoDescription: string;
  readingTimeMin: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface BlogListResponse {
  posts: BlogPost[];
  categories: string[];
  total: number;
}

export interface BlogDetailResponse {
  post: BlogPost;
  related: BlogPost[];
}

export interface BlogPostPayload {
  title: string;
  slug?: string;
  excerpt?: string;
  content: string;
  coverImage?: string;
  category?: string;
  tags?: string[];
  faqs?: FaqItem[];
  author?: string;
  status: 'draft' | 'published';
  seoTitle?: string;
  seoDescription?: string;
}

export interface PageOverride {
  pageKey: string;
  seoTitle: string;
  seoDescription: string;
  h1: string;
  subtitle: string;
  faqs: FaqItem[] | null;
  updatedAt?: string;
}

const BACKEND_ORIGIN =
  process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:8000';

export function formatBlogDate(iso?: string | null): string {
  if (!iso) return 'Draft';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ---------------- Server-Side Public Fetchers ----------------

export async function fetchPublishedPosts(params?: {
  category?: string;
  q?: string;
}): Promise<BlogListResponse> {
  try {
    const url = new URL('/api/blog/posts', BACKEND_ORIGIN);
    if (params?.category && params.category !== 'All') {
      url.searchParams.set('category', params.category);
    }
    if (params?.q && params.q.trim()) {
      url.searchParams.set('q', params.q.trim());
    }
    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) {
      return { posts: [], categories: [], total: 0 };
    }
    return (await res.json()) as BlogListResponse;
  } catch {
    return { posts: [], categories: [], total: 0 };
  }
}

export async function fetchPublishedPostBySlug(
  slug: string,
): Promise<BlogDetailResponse | null> {
  try {
    const url = new URL(
      `/api/blog/posts/${encodeURIComponent(slug)}`,
      BACKEND_ORIGIN,
    );
    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as BlogDetailResponse;
  } catch {
    return null;
  }
}

// ---------------- Client-Side Admin Fetchers ----------------

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string };
    if (data?.detail) return data.detail;
  } catch {
    // ignore JSON error
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function adminLogin(
  password: string,
): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Login failed'));
  }
  return (await res.json()) as { token: string; expiresAt: number };
}

export async function adminVerifyToken(token: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function adminFetchPosts(
  token: string,
  q?: string,
): Promise<BlogPost[]> {
  const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const res = await fetch(`/api/admin/blog/posts${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load blog posts'));
  }
  const data = (await res.json()) as { posts: BlogPost[] };
  return data.posts;
}

export async function adminCreatePost(
  token: string,
  payload: BlogPostPayload,
): Promise<BlogPost> {
  const res = await fetch('/api/admin/blog/posts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to create post'));
  }
  const data = (await res.json()) as { post: BlogPost };
  return data.post;
}

export async function adminUpdatePost(
  token: string,
  postId: string,
  payload: Partial<BlogPostPayload>,
): Promise<BlogPost> {
  const res = await fetch(`/api/admin/blog/posts/${encodeURIComponent(postId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to update post'));
  }
  const data = (await res.json()) as { post: BlogPost };
  return data.post;
}

export async function adminDeletePost(
  token: string,
  postId: string,
): Promise<void> {
  const res = await fetch(`/api/admin/blog/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to delete post'));
  }
}

export async function adminUploadBlogImage(
  token: string,
  file: File,
): Promise<{ url: string; filename: string; width: number; height: number }> {
  const form = new FormData();
  form.append('file', file, file.name);
  const res = await fetch('/api/admin/blog/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Image upload failed'));
  }
  return (await res.json()) as {
    url: string;
    filename: string;
    width: number;
    height: number;
  };
}

// ---------------- Page SEO & FAQ Override Helpers ----------------

export async function fetchPageOverride(
  pageKey: string,
): Promise<PageOverride | null> {
  try {
    const url = new URL('/api/pages/override', BACKEND_ORIGIN);
    url.searchParams.set('key', pageKey);
    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { override: PageOverride | null };
    return data.override ?? null;
  } catch {
    return null;
  }
}

export async function adminFetchPageOverrides(
  token: string,
): Promise<Record<string, PageOverride>> {
  const res = await fetch('/api/admin/pages', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load page SEO overrides'));
  }
  const data = (await res.json()) as { overrides: Record<string, PageOverride> };
  return data.overrides || {};
}

export async function adminSavePageOverride(
  token: string,
  payload: PageOverride,
): Promise<PageOverride> {
  const res = await fetch('/api/admin/pages', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to save page settings'));
  }
  const data = (await res.json()) as { override: PageOverride };
  return data.override;
}

export async function adminResetPageOverride(
  token: string,
  pageKey: string,
): Promise<void> {
  const res = await fetch(
    `/api/admin/pages?key=${encodeURIComponent(pageKey)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to reset page settings'));
  }
}
