from __future__ import annotations

import math
import os
import re
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import Text, cast, desc, func, or_, select
from sqlalchemy.exc import IntegrityError

from app.db import Base, BlogPostModel, PageOverrideModel, get_engine, get_session

DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR = Path(os.environ.get("BLOG_DATA_DIR", str(DEFAULT_DATA_DIR)))
UPLOADS_DIR = DATA_DIR / "uploads"

_INIT_LOCK = threading.Lock()
_INITIALIZED_URLS: set[str] = set()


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


def init_blog_db() -> None:
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    engine = get_engine()
    url_key = str(engine.url)

    with _INIT_LOCK:
        if url_key in _INITIALIZED_URLS:
            return
        Base.metadata.create_all(bind=engine)

        with get_session() as session:
            existing_count = session.scalar(select(func.count(BlogPostModel.id))) or 0
            if existing_count == 0:
                now = _utc_now()
                for idx, post in enumerate(SEED_POSTS):
                    pub_ts = f"2026-12-{20 - idx:02d}T10:00:00Z"
                    record = BlogPostModel(
                        id=uuid.uuid4().hex,
                        slug=post["slug"],
                        title=post["title"],
                        excerpt=post["excerpt"],
                        content=post["content"].strip(),
                        cover_image=post["cover_image"],
                        category=post["category"],
                        tags=list(post["tags"]),
                        faqs=_normalize_faqs(post.get("faqs", [])),
                        author=post["author"],
                        status=post["status"],
                        seo_title=post["seo_title"],
                        seo_description=post["seo_description"],
                        reading_time_min=estimate_reading_time(post["content"]),
                        created_at=pub_ts,
                        updated_at=now,
                        published_at=pub_ts,
                    )
                    session.add(record)
                try:
                    session.commit()
                except IntegrityError:
                    # Another Uvicorn worker seeded concurrently
                    session.rollback()

        _INITIALIZED_URLS.add(url_key)


def reset_init_cache() -> None:
    with _INIT_LOCK:
        _INITIALIZED_URLS.clear()


def _post_to_dict(row: BlogPostModel) -> Dict[str, Any]:
    return {
        "id": row.id,
        "slug": row.slug,
        "title": row.title,
        "excerpt": row.excerpt,
        "content": row.content,
        "coverImage": row.cover_image,
        "category": row.category,
        "tags": [str(t) for t in (row.tags or [])],
        "faqs": _normalize_faqs(row.faqs or []),
        "author": row.author,
        "status": row.status,
        "seoTitle": row.seo_title,
        "seoDescription": row.seo_description,
        "readingTimeMin": int(row.reading_time_min or 1),
        "createdAt": row.created_at,
        "updatedAt": row.updated_at,
        "publishedAt": row.published_at,
    }


def _ensure_unique_slug(session: Any, desired: str, exclude_id: Optional[str] = None) -> str:
    base = slugify(desired)
    candidate = base
    suffix = 2
    while True:
        stmt = select(BlogPostModel.id).where(BlogPostModel.slug == candidate)
        if exclude_id:
            stmt = stmt.where(BlogPostModel.id != exclude_id)
        if session.scalar(stmt) is None:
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
    with get_session() as session:
        stmt = select(BlogPostModel)
        if published_only:
            stmt = stmt.where(BlogPostModel.status == "published")
        if category and category.lower() != "all":
            stmt = stmt.where(func.lower(BlogPostModel.category) == category.strip().lower())
        if query and query.strip():
            like = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(BlogPostModel.title).like(like),
                    func.lower(BlogPostModel.excerpt).like(like),
                    func.lower(BlogPostModel.content).like(like),
                    func.lower(cast(BlogPostModel.tags, Text)).like(like),
                )
            )

        if published_only:
            stmt = stmt.order_by(
                desc(func.coalesce(BlogPostModel.published_at, BlogPostModel.created_at)),
                desc(BlogPostModel.updated_at),
            )
        else:
            stmt = stmt.order_by(desc(BlogPostModel.updated_at), desc(BlogPostModel.created_at))

        rows = session.scalars(stmt).all()
        return [_post_to_dict(r) for r in rows]


def get_post_by_slug(slug: str, *, published_only: bool = True) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with get_session() as session:
        stmt = select(BlogPostModel).where(BlogPostModel.slug == slug)
        if published_only:
            stmt = stmt.where(BlogPostModel.status == "published")
        row = session.scalar(stmt)
        return _post_to_dict(row) if row else None


def get_post_by_id(post_id: str) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with get_session() as session:
        row = session.get(BlogPostModel, post_id)
        return _post_to_dict(row) if row else None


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

    with get_session() as session:
        unique_slug = _ensure_unique_slug(session, payload.get("slug") or title)
        record = BlogPostModel(
            id=post_id,
            slug=unique_slug,
            title=title,
            excerpt=excerpt,
            content=content,
            cover_image=(payload.get("coverImage") or "").strip(),
            category=(payload.get("category") or "Guides").strip() or "Guides",
            tags=tags,
            faqs=faqs,
            author=(payload.get("author") or "VectorCraft Editorial").strip()
            or "VectorCraft Editorial",
            status=status,
            seo_title=(payload.get("seoTitle") or "").strip(),
            seo_description=(payload.get("seoDescription") or "").strip(),
            reading_time_min=estimate_reading_time(content),
            created_at=now,
            updated_at=now,
            published_at=published_at,
        )
        session.add(record)
        session.commit()
        session.refresh(record)
        return _post_to_dict(record)


def update_post(post_id: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    init_blog_db()
    now = _utc_now()
    with get_session() as session:
        record = session.get(BlogPostModel, post_id)
        if not record:
            return None

        if payload.get("title") is not None:
            record.title = payload["title"].strip()
        if payload.get("slug") is not None:
            record.slug = _ensure_unique_slug(
                session, payload["slug"].strip() or record.title, exclude_id=post_id
            )
        if payload.get("content") is not None:
            record.content = payload["content"].strip()
            record.reading_time_min = estimate_reading_time(record.content)
        if payload.get("excerpt") is not None:
            record.excerpt = payload["excerpt"].strip()
        if payload.get("coverImage") is not None:
            record.cover_image = payload["coverImage"].strip()
        if payload.get("category") is not None:
            record.category = payload["category"].strip() or "Guides"
        if payload.get("author") is not None:
            record.author = payload["author"].strip() or "VectorCraft Editorial"
        if payload.get("seoTitle") is not None:
            record.seo_title = payload["seoTitle"].strip()
        if payload.get("seoDescription") is not None:
            record.seo_description = payload["seoDescription"].strip()
        if payload.get("tags") is not None:
            record.tags = [str(t).strip() for t in payload["tags"] if str(t).strip()]
        if payload.get("faqs") is not None:
            record.faqs = _normalize_faqs(payload["faqs"])
        if payload.get("status") in ("draft", "published"):
            record.status = payload["status"]
            if record.status == "published" and not record.published_at:
                record.published_at = now

        record.updated_at = now
        session.commit()
        session.refresh(record)
        return _post_to_dict(record)


def delete_post(post_id: str) -> bool:
    init_blog_db()
    with get_session() as session:
        record = session.get(BlogPostModel, post_id)
        if not record:
            return False
        session.delete(record)
        session.commit()
        return True


# -------------------- Page SEO & FAQ Overrides --------------------


def _page_to_dict(row: PageOverrideModel) -> Dict[str, Any]:
    return {
        "pageKey": row.page_key,
        "seoTitle": row.seo_title,
        "seoDescription": row.seo_description,
        "h1": row.h1,
        "subtitle": row.subtitle,
        "faqs": _normalize_faqs(row.faqs) if row.faqs is not None else None,
        "updatedAt": row.updated_at,
    }


def list_page_overrides() -> Dict[str, Dict[str, Any]]:
    init_blog_db()
    with get_session() as session:
        rows = session.scalars(
            select(PageOverrideModel).order_by(PageOverrideModel.page_key.asc())
        ).all()
        return {row.page_key: _page_to_dict(row) for row in rows}


def get_page_override(page_key: str) -> Optional[Dict[str, Any]]:
    init_blog_db()
    with get_session() as session:
        row = session.get(PageOverrideModel, page_key)
        return _page_to_dict(row) if row else None


def upsert_page_override(page_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    init_blog_db()
    now = _utc_now()
    faqs_raw = payload.get("faqs")
    faqs_val = _normalize_faqs(faqs_raw) if faqs_raw is not None else None

    with get_session() as session:
        record = session.get(PageOverrideModel, page_key)
        if record is None:
            record = PageOverrideModel(
                page_key=page_key,
                seo_title=(payload.get("seoTitle") or "").strip(),
                seo_description=(payload.get("seoDescription") or "").strip(),
                h1=(payload.get("h1") or "").strip(),
                subtitle=(payload.get("subtitle") or "").strip(),
                faqs=faqs_val,
                updated_at=now,
            )
            session.add(record)
        else:
            record.seo_title = (payload.get("seoTitle") or "").strip()
            record.seo_description = (payload.get("seoDescription") or "").strip()
            record.h1 = (payload.get("h1") or "").strip()
            record.subtitle = (payload.get("subtitle") or "").strip()
            record.faqs = faqs_val
            record.updated_at = now

        session.commit()
        session.refresh(record)
        return _page_to_dict(record)


def delete_page_override(page_key: str) -> bool:
    init_blog_db()
    with get_session() as session:
        record = session.get(PageOverrideModel, page_key)
        if not record:
            return False
        session.delete(record)
        session.commit()
        return True
