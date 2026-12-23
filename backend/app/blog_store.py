from __future__ import annotations

import json
import math
import os
import re
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR = Path(os.environ.get("BLOG_DATA_DIR", str(DEFAULT_DATA_DIR)))
DB_PATH = Path(os.environ.get("BLOG_DB_PATH", str(DATA_DIR / "blog.db")))
UPLOADS_DIR = DATA_DIR / "uploads"

_DB_LOCK = threading.Lock()


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return cleaned[:96] or f"post-{uuid.uuid4().hex[:8]}"


def estimate_reading_time(content: str) -> int:
    words = len(re.findall(r"\b\w+\b", content or ""))
    return max(1, int(math.ceil(words / 220)))


SEED_POSTS: List[Dict[str, Any]] = [
    {
        "slug": "png-to-svg-for-cricut-clean-layered-cut-files",
        "title": "How to Convert PNG to SVG for Cricut Without Losing Cut Layers",
        "excerpt": "A practical step-by-step workflow to turn flat logos, stickers, and clip art into multi-color Cricut Design Space SVG cut files with zero jagged edges.",
        "category": "Maker & Cricut",
        "tags": ["Cricut", "PNG to SVG", "Cut Files", "Vinyl"],
        "author": "VectorCraft Editorial",
        "cover_image": "/demos/wolf-mascot.jpg",
        "seo_title": "How to Convert PNG to SVG for Cricut (Free Layered Cut File Guide)",
        "seo_description": "Learn how to convert PNG images into clean, multi-color SVG cut files for Cricut Design Space using shared-boundary tracing and outer-mask background removal.",
        "status": "published",
        "content": """## Why Most Free Auto-Tracers Ruin Cricut Cuts

When you upload a raster PNG directly into **Cricut Design Space** or trace it with a basic threshold converter, two frustrating problems appear immediately:

1. **Double-cut gaps and overlapping seams** where neighboring colors meet.
2. **Tiny speckle paths** caused by JPEG compression artifacts or anti-aliased fringe pixels that make your blade tear vinyl.

VectorCraft prevents both issues by building a **shared-boundary Vector Graph** before fitting smooth cubic Bezier curves. Adjacent shapes share exact boundary geometry, so every color layer aligns cleanly on the mat.

## Step-by-Step: PNG to Layered Cricut SVG

### 1. Clean up low-resolution edges first
If your source artwork is blurry or has a messy paper backdrop, run it through the [Background Remover](/tools/background-remover) or [Logo Upscaler](/tools/upscaler) first, then click **Send to Vectorizer**.

### 2. Choose the Cricut SVG workflow
Open the [Cricut SVG Maker](/cricut-svg) and upload your PNG or JPG artwork. VectorCraft automatically applies:

- **Exact Cutout** stacking so each vinyl color sits cleanly without hidden overlapping layers.
- **Outer Mask** background removal so exterior white canvas disappears while interior white details (like eyes or highlights) stay intact.
- **Speckle filtering** to drop microscopic stray dots that ruin weeding.

### 3. Tune your color palette
Switch to the **Palette** tab on the right inspector panel:

- Reduce **Colors** to match the exact number of HTV or adhesive vinyl sheets you plan to cut (typically 2 to 6 colors).
- Click any swatch to hide unwanted shadow shades or recolor a layer before exporting.

### 4. Export and import into Design Space
Click **Export Vector → SVG**, then upload the downloaded `.svg` file into Cricut Design Space. Ungroup the layers to inspect each color cut individually, attach any pieces that belong together, and click **Make It**.

> **Pro tip:** For thin stencil cuts or single-color cardstock outlines, switch the **Draw Style** preset to **Cutting Strokes** for hairline paths ready for blades and plotters.
""",
    },
    {
        "slug": "svg-vs-eps-vs-dxf-vs-vector-pdf-format-guide",
        "title": "SVG vs EPS vs DXF vs Vector PDF: Which Format Should You Export?",
        "excerpt": "Every vector format solves a different production job. Here is a quick cheat sheet for web, commercial print, Adobe Illustrator, Cricut, and CNC laser cutters.",
        "category": "Vector Basics",
        "tags": ["SVG", "EPS", "DXF", "Vector PDF", "Print"],
        "author": "VectorCraft Editorial",
        "cover_image": "/demos/botanical-badge.jpg",
        "seo_title": "SVG vs EPS vs DXF vs Vector PDF — Which Vector Format to Choose",
        "seo_description": "Compare SVG, PostScript EPS, AutoCAD DXF, and native Vector PDF exports so you pick the right scalable format for web, print shops, embroidery, and laser cutters.",
        "status": "published",
        "content": """## One Vector Engine, Four Production Formats

Once your raster image has been traced into resolution-independent cubic Bezier curves, choosing the right export format saves hours of back-and-forth with printers, fabricators, and developers.

### 1. SVG (Scalable Vector Graphics)
- **Best for:** Websites, app UI, Figma, Cricut Design Space, Silhouette Studio, and modern design tools.
- **Why choose it:** Lightweight XML markup, native browser rendering, easy to recolor with CSS or our [SVG Editor & Recolor](/tools/svg-editor), and tiny file sizes after running through the [SVG Optimizer](/tools/svg-optimizer).

### 2. EPS (Encapsulated PostScript — EPSF-3.0)
- **Best for:** Commercial print shops, embroidery digitizers, promotional merch vendors, and legacy Adobe Illustrator / CorelDRAW workflows.
- **Why choose it:** Print bureaus still routinely request `.eps` vector masters for screen printing and large-format signage. Use [JPG to EPS](/jpg-to-eps) or [PNG to EPS](/png-to-eps) to export genuine PostScript paths.

### 3. DXF (AutoCAD R2000 Drawing Exchange Format)
- **Best for:** Laser cutters (LightBurn, Glowforge, xTool, Epilog), CNC routers, plasma cutters, and CAD tools (Fusion 360, AutoCAD, SolidWorks).
- **Why choose it:** Exports clean `LWPOLYLINE` geometry in CAD coordinates ready for kerf compensation and toolpath planning. Start with [PNG to DXF](/png-to-dxf) or [Laser / LightBurn DXF](/laser-dxf).

### 4. Vector PDF (PDF 1.4 Native Paths)
- **Best for:** Sending print-ready logos to clients, packaging proofs, and print houses that prefer universal PDF previews with true scalable curves.
- **Why choose it:** Anyone can preview a PDF on macOS, Windows, or mobile while printers can still open the underlying Bezier paths directly in Illustrator or InDesign. Try [PNG to Vector PDF](/png-to-pdf).

## Quick Decision Table

- **Building a website or app?** Export **SVG** (and generate app icons with the [Favicon & Icon Pack](/tools/favicon-generator)).
- **Sending artwork to a T-shirt printer?** Export **EPS** or **Vector PDF** (and preview it first in [Logo Merch Mockups](/tools/mockup-generator)).
- **Cutting wood, acrylic, or metal on a laser?** Export **DXF** using the **Cutting Strokes** style.
""",
    },
    {
        "slug": "how-to-vectorize-blurry-low-resolution-logo",
        "title": "How to Turn a Blurry Low-Resolution Logo into a Crisp Print Vector",
        "excerpt": "Only have a tiny 250px JPEG of your company logo? Follow this three-step cleanup and vectorization pipeline to rebuild sharp, scalable brand artwork.",
        "category": "Tutorials",
        "tags": ["Logo to Vector", "Upscaler", "JPEG Artifacts", "Branding"],
        "author": "VectorCraft Editorial",
        "cover_image": "/demos/retro-rocket.jpg",
        "seo_title": "How to Vectorize a Blurry Low-Resolution Logo for Free",
        "seo_description": "Turn a pixelated JPEG logo into a sharp, print-ready SVG, EPS, or PDF vector using denoising, 2x/4x upscaling, and perceptual color quantization.",
        "status": "published",
        "content": """## Why Tiny JPEGs Trace Poorly Without Prep

Small screenshots and heavily compressed JPEGs suffer from **8×8 block compression artifacts** and gray halo pixels around text and sharp corners. If you feed a raw 200×200 JPEG straight into a tracer, those muddy compression rings turn into dozens of extra blob colors and wobbly edges.

## The 3-Step Logo Recovery Pipeline

### Step 1: Denoise and Upscale 2× or 4×
Open the free [Logo Upscaler & Denoiser](/tools/upscaler):

1. Upload your blurry PNG or JPEG logo.
2. Select **2×** (or **4×** for icons under 300px wide).
3. Increase **Denoise Strength** slightly to smooth out JPEG mosquitoes while keeping edge sharpening active.
4. Click **Send to Vectorizer** to hand the sharpened image straight to the tracer.

### Step 2: Lock Down Your Exact Brand Colors
In the [Logo to Vector](/logo-to-vector) studio:

- Switch from **Auto** to a fixed **Color Count** matching your actual brand palette (most logos only need 2 to 5 colors).
- Turn on **Remove Background** in **Outer Mask** mode if the logo sits on a white rectangle.
- Click each swatch in the **Palette** tab to replace off-brand muted shades with your exact brand HEX codes (you can also inspect colors in the [Color Palette Extractor](/tools/palette-extractor)).

### Step 3: Refine Curve Smoothness & Export
Zoom in to `400%` using your scroll wheel and inspect corner sharpness in **Split View** or **Wireframe** mode:

- Keep **Corner Threshold** balanced so sharp geometric corners stay crisp while curved emblems stay fluid.
- Export **SVG** for web, **EPS** for printers, and **Vector PDF** for client brand kits—all watermark-free.
""",
    },
    {
        "slug": "laser-engraving-lightburn-dxf-prep-checklist",
        "title": "Laser Engraving & CNC Prep: Converting Artwork to LightBurn DXF",
        "excerpt": "Avoid open contours, duplicate cut lines, and noisy bitmap halos when preparing logos, signatures, and halftone photos for LightBurn and Glowforge.",
        "category": "Laser & CNC",
        "tags": ["LightBurn", "DXF", "Laser Engraving", "Halftone"],
        "author": "VectorCraft Editorial",
        "cover_image": "/demos/wolf-mascot.jpg",
        "seo_title": "Convert PNG to LightBurn DXF — Laser Engraving Prep Checklist",
        "seo_description": "Prepare clean single-line DXF cut paths, photo stencils, and halftone engraving patterns for LightBurn, Glowforge, xTool, and CNC routers.",
        "status": "published",
        "content": """## Choosing Between Cut Paths, Line Art, and Halftones

Laser machines do three very different jobs depending on your source graphic:

1. **Vector Cutting & Scoring (Logos & Signs):** Needs crisp closed outlines with zero double lines. Use [Laser / LightBurn DXF](/laser-dxf) with the **Cutting Strokes** draw style.
2. **Photo Stencils & Sketches:** Needs high-contrast clean black-and-white contours instead of muddy gray fills. Use [Photo to Line Art](/tools/photo-to-line-art) to extract bold stencil paths.
3. **Photorealistic Wood or Tumbler Engraving:** Converts continuous tone shading into cleanly spaced vector dot matrices that never char the substrate. Use our [Halftone Generator](/tools/halftone-generator).

## 4-Point Pre-Flight Checklist Before Cutting

- **Raise the Speckle Filter:** Set speckle filtering to `4–8 px` so tiny dust dots do not force the laser head to jitter back and forth.
- **Inspect in Wireframe View:** Click **Outline** inside VectorCraft to verify every closed loop before exporting `.dxf` or `.svg`.
- **Check Signatures Separately:** If engraving a handwritten signature onto a cutting board or plaque, run it through [Signature to Vector](/tools/signature-to-vector) first to eliminate uneven paper lighting automatically.
- **Test-Cut on Scrap:** Always verify kerf width and power/speed settings on a scrap piece of the same material thickness.
""",
    },
]


def _connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_blog_db() -> None:
    with _DB_LOCK:
        conn = _connect()
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS blog_posts (
                    id TEXT PRIMARY KEY,
                    slug TEXT UNIQUE NOT NULL,
                    title TEXT NOT NULL,
                    excerpt TEXT NOT NULL DEFAULT '',
                    content TEXT NOT NULL DEFAULT '',
                    cover_image TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL DEFAULT 'Guides',
                    tags_json TEXT NOT NULL DEFAULT '[]',
                    faqs_json TEXT NOT NULL DEFAULT '[]',
                    author TEXT NOT NULL DEFAULT 'VectorCraft Team',
                    status TEXT NOT NULL DEFAULT 'draft',
                    seo_title TEXT NOT NULL DEFAULT '',
                    seo_description TEXT NOT NULL DEFAULT '',
                    reading_time_min INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    published_at TEXT
                )
                """
            )
            cols = {
                r["name"]
                for r in conn.execute("PRAGMA table_info(blog_posts)").fetchall()
            }
            if "faqs_json" not in cols:
                conn.execute(
                    "ALTER TABLE blog_posts ADD COLUMN faqs_json TEXT NOT NULL DEFAULT '[]'"
                )

            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS page_overrides (
                    page_key TEXT PRIMARY KEY,
                    seo_title TEXT NOT NULL DEFAULT '',
                    seo_description TEXT NOT NULL DEFAULT '',
                    h1 TEXT NOT NULL DEFAULT '',
                    subtitle TEXT NOT NULL DEFAULT '',
                    faqs_json TEXT,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_blog_status_pub ON blog_posts(status, published_at DESC)"
            )
            conn.commit()

            count = conn.execute("SELECT COUNT(*) FROM blog_posts").fetchone()[0]
            if count == 0:
                now = _utc_now()
                for idx, post in enumerate(SEED_POSTS):
                    post_id = uuid.uuid4().hex
                    # Stagger timestamps slightly so newest-first order is deterministic
                    pub_ts = f"2026-12-{20 - idx:02d}T10:00:00Z"
                    conn.execute(
                        """
                        INSERT INTO blog_posts (
                            id, slug, title, excerpt, content, cover_image,
                            category, tags_json, faqs_json, author, status, seo_title,
                            seo_description, reading_time_min, created_at,
                            updated_at, published_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            post_id,
                            post["slug"],
                            post["title"],
                            post["excerpt"],
                            post["content"].strip(),
                            post["cover_image"],
                            post["category"],
                            json.dumps(post["tags"]),
                            json.dumps(post.get("faqs", [])),
                            post["author"],
                            post["status"],
                            post["seo_title"],
                            post["seo_description"],
                            estimate_reading_time(post["content"]),
                            pub_ts,
                            now,
                            pub_ts,
                        ),
                    )
                conn.commit()
        finally:
            conn.close()


def _normalize_faqs(raw: Any) -> List[Dict[str, str]]:
    if not isinstance(raw, list):
        return []
    cleaned: List[Dict[str, str]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        q = str(item.get("q") or "").strip()
        a = str(item.get("a") or "").strip()
        if q and a:
            cleaned.append({"q": q, "a": a})
    return cleaned


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    try:
        tags = json.loads(row["tags_json"] or "[]")
        if not isinstance(tags, list):
            tags = []
    except json.JSONDecodeError:
        tags = []
    try:
        faqs = _normalize_faqs(json.loads(row["faqs_json"] or "[]"))
    except (json.JSONDecodeError, KeyError, IndexError):
        faqs = []
    return {
        "id": row["id"],
        "slug": row["slug"],
        "title": row["title"],
        "excerpt": row["excerpt"],
        "content": row["content"],
        "coverImage": row["cover_image"],
        "category": row["category"],
        "tags": [str(t) for t in tags],
        "faqs": faqs,
        "author": row["author"],
        "status": row["status"],
        "seoTitle": row["seo_title"],
        "seoDescription": row["seo_description"],
        "readingTimeMin": int(row["reading_time_min"] or 1),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "publishedAt": row["published_at"],
    }


def _ensure_unique_slug(conn: sqlite3.Connection, desired: str, exclude_id: Optional[str] = None) -> str:
    base = slugify(desired)
    candidate = base
    suffix = 2
    while True:
        if exclude_id:
            row = conn.execute(
                "SELECT id FROM blog_posts WHERE slug = ? AND id != ?",
                (candidate, exclude_id),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT id FROM blog_posts WHERE slug = ?",
                (candidate,),
            ).fetchone()
        if not row:
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def list_posts(
    *,
    published_only: bool = True,
    category: Optional[str] = None,
    query: Optional[str] = None,
) -> List[Dict[str, Any]]:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            clauses: List[str] = []
            params: List[Any] = []
            if published_only:
                clauses.append("status = 'published'")
            if category and category.lower() != "all":
                clauses.append("LOWER(category) = LOWER(?)")
                params.append(category.strip())
            if query and query.strip():
                like = f"%{query.strip().lower()}%"
                clauses.append(
                    "(LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(content) LIKE ? OR LOWER(tags_json) LIKE ?)"
                )
                params.extend([like, like, like, like])

            where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            order_sql = (
                "ORDER BY COALESCE(published_at, created_at) DESC, updated_at DESC"
                if published_only
                else "ORDER BY updated_at DESC, created_at DESC"
            )
            rows = conn.execute(
                f"SELECT * FROM blog_posts {where_sql} {order_sql}",
                params,
            ).fetchall()
            return [_row_to_dict(r) for r in rows]
        finally:
            conn.close()


def get_post_by_slug(slug: str, *, published_only: bool = True) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            if published_only:
                row = conn.execute(
                    "SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'",
                    (slug,),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT * FROM blog_posts WHERE slug = ?",
                    (slug,),
                ).fetchone()
            return _row_to_dict(row) if row else None
        finally:
            conn.close()


def get_post_by_id(post_id: str) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            row = conn.execute("SELECT * FROM blog_posts WHERE id = ?", (post_id,)).fetchone()
            return _row_to_dict(row) if row else None
        finally:
            conn.close()


def create_post(payload: Dict[str, Any]) -> Dict[str, Any]:
    init_blog_db()
    now = _utc_now()
    post_id = uuid.uuid4().hex
    status = "published" if payload.get("status") == "published" else "draft"
    published_at = now if status == "published" else None
    content = (payload.get("content") or "").strip()
    title = (payload.get("title") or "").strip()
    excerpt = (payload.get("excerpt") or "").strip()
    if not excerpt and content:
        plain = re.sub(r"[#>*`\[\]()_-]+", " ", content)
        plain = re.sub(r"\s+", " ", plain).strip()
        excerpt = (plain[:177] + "...") if len(plain) > 180 else plain

    tags = [str(t).strip() for t in (payload.get("tags") or []) if str(t).strip()]
    faqs = _normalize_faqs(payload.get("faqs"))

    with _DB_LOCK:
        conn = _connect()
        try:
            unique_slug = _ensure_unique_slug(conn, payload.get("slug") or title)
            conn.execute(
                """
                INSERT INTO blog_posts (
                    id, slug, title, excerpt, content, cover_image,
                    category, tags_json, faqs_json, author, status, seo_title,
                    seo_description, reading_time_min, created_at,
                    updated_at, published_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    post_id,
                    unique_slug,
                    title,
                    excerpt,
                    content,
                    (payload.get("coverImage") or "").strip(),
                    (payload.get("category") or "Guides").strip() or "Guides",
                    json.dumps(tags),
                    json.dumps(faqs),
                    (payload.get("author") or "VectorCraft Editorial").strip() or "VectorCraft Editorial",
                    status,
                    (payload.get("seoTitle") or "").strip(),
                    (payload.get("seoDescription") or "").strip(),
                    estimate_reading_time(content),
                    now,
                    now,
                    published_at,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM blog_posts WHERE id = ?", (post_id,)).fetchone()
            return _row_to_dict(row)
        finally:
            conn.close()


def update_post(post_id: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    init_blog_db()
    now = _utc_now()
    with _DB_LOCK:
        conn = _connect()
        try:
            existing = conn.execute("SELECT * FROM blog_posts WHERE id = ?", (post_id,)).fetchone()
            if not existing:
                return None

            title = (payload.get("title") if payload.get("title") is not None else existing["title"]).strip()
            desired_slug = (payload.get("slug") if payload.get("slug") is not None else existing["slug"]).strip()
            unique_slug = _ensure_unique_slug(conn, desired_slug or title, exclude_id=post_id)

            content = (
                payload.get("content") if payload.get("content") is not None else existing["content"]
            ).strip()
            excerpt = (
                payload.get("excerpt") if payload.get("excerpt") is not None else existing["excerpt"]
            ).strip()
            cover_image = (
                payload.get("coverImage") if payload.get("coverImage") is not None else existing["cover_image"]
            ).strip()
            category = (
                payload.get("category") if payload.get("category") is not None else existing["category"]
            ).strip() or "Guides"
            author = (
                payload.get("author") if payload.get("author") is not None else existing["author"]
            ).strip() or "VectorCraft Editorial"
            seo_title = (
                payload.get("seoTitle") if payload.get("seoTitle") is not None else existing["seo_title"]
            ).strip()
            seo_description = (
                payload.get("seoDescription")
                if payload.get("seoDescription") is not None
                else existing["seo_description"]
            ).strip()

            if payload.get("tags") is not None:
                tags_json = json.dumps([str(t).strip() for t in payload["tags"] if str(t).strip()])
            else:
                tags_json = existing["tags_json"]

            if payload.get("faqs") is not None:
                faqs_json = json.dumps(_normalize_faqs(payload["faqs"]))
            else:
                faqs_json = existing["faqs_json"]

            status = existing["status"]
            if payload.get("status") in ("draft", "published"):
                status = payload["status"]

            published_at = existing["published_at"]
            if status == "published" and not published_at:
                published_at = now

            conn.execute(
                """
                UPDATE blog_posts
                SET slug = ?, title = ?, excerpt = ?, content = ?, cover_image = ?,
                    category = ?, tags_json = ?, faqs_json = ?, author = ?, status = ?,
                    seo_title = ?, seo_description = ?, reading_time_min = ?,
                    updated_at = ?, published_at = ?
                WHERE id = ?
                """,
                (
                    unique_slug,
                    title,
                    excerpt,
                    content,
                    cover_image,
                    category,
                    tags_json,
                    faqs_json,
                    author,
                    status,
                    seo_title,
                    seo_description,
                    estimate_reading_time(content),
                    now,
                    published_at,
                    post_id,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM blog_posts WHERE id = ?", (post_id,)).fetchone()
            return _row_to_dict(row)
        finally:
            conn.close()


def delete_post(post_id: str) -> bool:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            cur = conn.execute("DELETE FROM blog_posts WHERE id = ?", (post_id,))
            conn.commit()
            return cur.rowcount > 0
        finally:
            conn.close()


# -------------------- Page SEO & FAQ Overrides --------------------


def _page_row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    faqs: Optional[List[Dict[str, str]]] = None
    if row["faqs_json"] is not None:
        try:
            faqs = _normalize_faqs(json.loads(row["faqs_json"]))
        except json.JSONDecodeError:
            faqs = []
    return {
        "pageKey": row["page_key"],
        "seoTitle": row["seo_title"],
        "seoDescription": row["seo_description"],
        "h1": row["h1"],
        "subtitle": row["subtitle"],
        "faqs": faqs,
        "updatedAt": row["updated_at"],
    }


def list_page_overrides() -> Dict[str, Dict[str, Any]]:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            rows = conn.execute("SELECT * FROM page_overrides ORDER BY page_key ASC").fetchall()
            return {row["page_key"]: _page_row_to_dict(row) for row in rows}
        finally:
            conn.close()


def get_page_override(page_key: str) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT * FROM page_overrides WHERE page_key = ?",
                (page_key,),
            ).fetchone()
            return _page_row_to_dict(row) if row else None
        finally:
            conn.close()


def upsert_page_override(page_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    init_blog_db()
    now = _utc_now()
    seo_title = (payload.get("seoTitle") or "").strip()
    seo_description = (payload.get("seoDescription") or "").strip()
    h1 = (payload.get("h1") or "").strip()
    subtitle = (payload.get("subtitle") or "").strip()
    faqs_raw = payload.get("faqs")
    faqs_json = json.dumps(_normalize_faqs(faqs_raw)) if faqs_raw is not None else None

    with _DB_LOCK:
        conn = _connect()
        try:
            conn.execute(
                """
                INSERT INTO page_overrides (
                    page_key, seo_title, seo_description, h1, subtitle, faqs_json, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(page_key) DO UPDATE SET
                    seo_title = excluded.seo_title,
                    seo_description = excluded.seo_description,
                    h1 = excluded.h1,
                    subtitle = excluded.subtitle,
                    faqs_json = excluded.faqs_json,
                    updated_at = excluded.updated_at
                """,
                (page_key, seo_title, seo_description, h1, subtitle, faqs_json, now),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM page_overrides WHERE page_key = ?",
                (page_key,),
            ).fetchone()
            return _page_row_to_dict(row)
        finally:
            conn.close()


def delete_page_override(page_key: str) -> bool:
    init_blog_db()
    with _DB_LOCK:
        conn = _connect()
        try:
            cur = conn.execute("DELETE FROM page_overrides WHERE page_key = ?", (page_key,))
            conn.commit()
            return cur.rowcount > 0
        finally:
            conn.close()
