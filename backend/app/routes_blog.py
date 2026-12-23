from __future__ import annotations

import base64
import hashlib
import hmac
import io
import os
import re
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from app import blog_store
from app.blog_store import (
    create_post,
    delete_page_override,
    delete_post,
    get_page_override,
    get_post_by_id,
    get_post_by_slug,
    init_blog_db,
    list_page_overrides,
    list_posts,
    update_post,
    upsert_page_override,
)

router = APIRouter(tags=["blog"])

TOKEN_TTL_SECONDS = 7 * 24 * 3600  # 7 days
MAX_BLOG_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB


def _get_admin_password() -> str:
    return os.environ.get("ADMIN_PASSWORD", "vectorcraft123")


def _get_signing_secret() -> bytes:
    secret = os.environ.get("ADMIN_TOKEN_SECRET") or f"vc-blog-secret::{_get_admin_password()}"
    return hashlib.sha256(secret.encode("utf-8")).digest()


def _create_admin_token() -> tuple[str, int]:
    exp = int(time.time()) + TOKEN_TTL_SECONDS
    payload = f"admin:{exp}".encode("utf-8")
    sig = hmac.new(_get_signing_secret(), payload, hashlib.sha256).hexdigest()
    raw = f"admin:{exp}:{sig}".encode("utf-8")
    token = base64.urlsafe_b64encode(raw).decode("ascii")
    return token, exp


def _verify_admin_token(token: str) -> bool:
    if not token:
        return False
    try:
        decoded = base64.urlsafe_b64decode(token.encode("ascii")).decode("utf-8")
        role, exp_str, sig = decoded.split(":", 2)
        if role != "admin":
            return False
        exp = int(exp_str)
        if exp < int(time.time()):
            return False
        expected_sig = hmac.new(
            _get_signing_secret(),
            f"{role}:{exp_str}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(sig, expected_sig)
    except Exception:
        return False


def require_admin(authorization: Optional[str] = Header(default=None)) -> None:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Admin authentication required.")
    token = authorization[len("Bearer ") :].strip()
    if not _verify_admin_token(token):
        raise HTTPException(status_code=401, detail="Invalid or expired admin session.")


class AdminLoginRequest(BaseModel):
    password: str = Field(..., min_length=1)


class FaqItemModel(BaseModel):
    q: str = Field(default="", max_length=300)
    a: str = Field(default="", max_length=2000)


class BlogPostInput(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    slug: Optional[str] = Field(default=None, max_length=120)
    excerpt: Optional[str] = Field(default="", max_length=500)
    content: str = Field(..., min_length=1)
    coverImage: Optional[str] = Field(default="", max_length=500)
    category: Optional[str] = Field(default="Guides", max_length=60)
    tags: List[str] = Field(default_factory=list)
    faqs: List[FaqItemModel] = Field(default_factory=list)
    author: Optional[str] = Field(default="VectorCraft Editorial", max_length=80)
    status: Literal["draft", "published"] = "draft"
    seoTitle: Optional[str] = Field(default="", max_length=160)
    seoDescription: Optional[str] = Field(default="", max_length=320)


class BlogPostUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    slug: Optional[str] = Field(default=None, max_length=120)
    excerpt: Optional[str] = Field(default=None, max_length=500)
    content: Optional[str] = Field(default=None, min_length=1)
    coverImage: Optional[str] = Field(default=None, max_length=500)
    category: Optional[str] = Field(default=None, max_length=60)
    tags: Optional[List[str]] = None
    faqs: Optional[List[FaqItemModel]] = None
    author: Optional[str] = Field(default=None, max_length=80)
    status: Optional[Literal["draft", "published"]] = None
    seoTitle: Optional[str] = Field(default=None, max_length=160)
    seoDescription: Optional[str] = Field(default=None, max_length=320)


class PageOverrideInput(BaseModel):
    pageKey: str = Field(..., min_length=1, max_length=160)
    seoTitle: Optional[str] = Field(default="", max_length=160)
    seoDescription: Optional[str] = Field(default="", max_length=360)
    h1: Optional[str] = Field(default="", max_length=220)
    subtitle: Optional[str] = Field(default="", max_length=600)
    faqs: Optional[List[FaqItemModel]] = None


# -------------------- Public Blog Endpoints --------------------


@router.get("/api/blog/posts")
def public_list_posts(
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    posts = list_posts(published_only=True, category=category, query=q)
    all_published = list_posts(published_only=True)
    categories = sorted({p["category"] for p in all_published if p.get("category")})
    return {
        "posts": posts,
        "categories": categories,
        "total": len(posts),
    }


@router.get("/api/blog/posts/{slug}")
def public_get_post(slug: str) -> Dict[str, Any]:
    post = get_post_by_slug(slug, published_only=True)
    if not post:
        raise HTTPException(status_code=404, detail="Blog post not found.")
    all_posts = list_posts(published_only=True)
    related = [p for p in all_posts if p["slug"] != slug][:3]
    return {"post": post, "related": related}


@router.get("/api/blog/media/{filename}")
def serve_blog_media(filename: str) -> FileResponse:
    if not re.fullmatch(r"[A-Za-z0-9._-]+", filename):
        raise HTTPException(status_code=400, detail="Invalid filename.")
    init_blog_db()
    uploads_dir = blog_store.UPLOADS_DIR
    target = (uploads_dir / filename).resolve()
    if not str(target).startswith(str(uploads_dir.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="Media file not found.")
    return FileResponse(str(target))


# -------------------- Admin Auth & Blog CRUD --------------------


@router.post("/api/admin/login")
def admin_login(req: AdminLoginRequest) -> Dict[str, Any]:
    expected = _get_admin_password()
    if not hmac.compare_digest(req.password, expected):
        raise HTTPException(status_code=401, detail="Invalid admin password.")
    token, expires_at = _create_admin_token()
    return {"token": token, "expiresAt": expires_at}


@router.get("/api/admin/me")
def admin_me(_: None = Depends(require_admin)) -> Dict[str, Any]:
    return {"authenticated": True}


@router.get("/api/admin/blog/posts")
def admin_list_posts(
    q: Optional[str] = Query(default=None),
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    posts = list_posts(published_only=False, query=q)
    return {"posts": posts, "total": len(posts)}


@router.get("/api/admin/blog/posts/{post_id}")
def admin_get_post(post_id: str, _: None = Depends(require_admin)) -> Dict[str, Any]:
    post = get_post_by_id(post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Blog post not found.")
    return {"post": post}


@router.post("/api/admin/blog/posts", status_code=201)
def admin_create_post(
    payload: BlogPostInput,
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    post = create_post(payload.model_dump())
    return {"post": post}


@router.put("/api/admin/blog/posts/{post_id}")
def admin_update_post(
    post_id: str,
    payload: BlogPostUpdate,
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    updated = update_post(post_id, payload.model_dump(exclude_unset=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Blog post not found.")
    return {"post": updated}


@router.delete("/api/admin/blog/posts/{post_id}")
def admin_delete_post(
    post_id: str,
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    deleted = delete_post(post_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Blog post not found.")
    return {"deleted": True, "id": post_id}


@router.post("/api/admin/blog/upload")
async def admin_upload_image(
    file: UploadFile = File(...),
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    if len(raw) > MAX_BLOG_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB limit.")

    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.load()
            fmt = (img.format or "PNG").upper()
            if fmt not in ("PNG", "JPEG", "WEBP", "GIF"):
                img = img.convert("RGBA")
                fmt = "PNG"
            if max(img.size) > 1920:
                img.thumbnail((1920, 1920), Image.Resampling.LANCZOS)

            ext_map = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp", "GIF": "gif"}
            ext = ext_map.get(fmt, "png")
            init_blog_db()
            filename = f"{uuid.uuid4().hex[:16]}.{ext}"
            out_path: Path = blog_store.UPLOADS_DIR / filename

            save_kwargs: Dict[str, Any] = {}
            if fmt == "JPEG":
                img = img.convert("RGB")
                save_kwargs = {"quality": 88, "optimize": True}
            elif fmt == "WEBP":
                save_kwargs = {"quality": 88}

            img.save(str(out_path), format=fmt, **save_kwargs)
            width, height = img.size
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported image format.") from exc

    return {
        "url": f"/api/blog/media/{filename}",
        "filename": filename,
        "width": width,
        "height": height,
    }


# -------------------- Page SEO & FAQ Override Endpoints --------------------


@router.get("/api/pages/overrides")
def public_list_page_overrides() -> Dict[str, Any]:
    return {"overrides": list_page_overrides()}


@router.get("/api/pages/override")
def public_get_page_override(key: str = Query(..., min_length=1)) -> Dict[str, Any]:
    return {"override": get_page_override(key)}


@router.get("/api/admin/pages")
def admin_list_pages(_: None = Depends(require_admin)) -> Dict[str, Any]:
    return {"overrides": list_page_overrides()}


@router.put("/api/admin/pages")
def admin_upsert_page(
    payload: PageOverrideInput,
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    key = payload.pageKey.strip()
    if not key.startswith("/"):
        raise HTTPException(status_code=400, detail="pageKey must start with '/'.")
    saved = upsert_page_override(key, payload.model_dump())
    return {"override": saved}


@router.delete("/api/admin/pages")
def admin_reset_page(
    key: str = Query(..., min_length=1),
    _: None = Depends(require_admin),
) -> Dict[str, Any]:
    deleted = delete_page_override(key.strip())
    return {"reset": True, "existed": deleted, "pageKey": key.strip()}
