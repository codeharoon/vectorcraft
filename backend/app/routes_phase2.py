from __future__ import annotations

from typing import Dict, List, Literal, Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import UnidentifiedImageError
from pydantic import BaseModel

from app.engine.phase2 import (
    build_favicon_zip_bytes,
    build_standalone_ico_bytes,
    generate_halftone_svg,
    photo_to_line_art,
    preview_favicon_pack,
    signature_to_vector,
)

MAX_UPLOAD = 30 * 1024 * 1024

router = APIRouter(prefix="/api/tools", tags=["Phase 2 Maker & Niche Tools"])


class BinaryTraceResponse(BaseModel):
    width: int
    height: int
    shapes: int
    anchors: int
    svgString: str
    pngDataUrl: str
    durationMs: int


class HalftoneResponse(BaseModel):
    width: int
    height: int
    dotCount: int
    svgBytes: int
    svgString: str
    durationMs: int


class FaviconPreviewResponse(BaseModel):
    previews: Dict[str, str]
    htmlSnippet: str
    includedFiles: List[str]


async def _read_upload(file: UploadFile) -> bytes:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_UPLOAD:
        raise HTTPException(status_code=413, detail="Image exceeds 30 MB limit.")
    return raw


@router.post("/signature-vectorize", response_model=BinaryTraceResponse)
async def api_signature_to_vector(
    file: UploadFile = File(...),
    threshold_offset: int = Form(default=0),
    ink_hex: str = Form(default="#111827"),
    smoothness: int = Form(default=62),
    crop_tight: bool = Form(default=True),
) -> BinaryTraceResponse:
    raw = await _read_upload(file)
    try:
        res = signature_to_vector(
            image_bytes=raw,
            threshold_offset=threshold_offset,
            ink_hex=ink_hex,
            smoothness=smoothness,
            crop_tight=crop_tight,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return BinaryTraceResponse(**res)


@router.post("/line-art", response_model=BinaryTraceResponse)
async def api_photo_to_line_art(
    file: UploadFile = File(...),
    mode: Literal["sketch", "stencil"] = Form(default="sketch"),
    detail: int = Form(default=55),
    line_weight: int = Form(default=2),
    invert: bool = Form(default=False),
    ink_hex: str = Form(default="#171614"),
) -> BinaryTraceResponse:
    raw = await _read_upload(file)
    try:
        res = photo_to_line_art(
            image_bytes=raw,
            mode=mode,
            detail=detail,
            line_weight=line_weight,
            invert=invert,
            ink_hex=ink_hex,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return BinaryTraceResponse(**res)


@router.post("/halftone", response_model=HalftoneResponse)
async def api_halftone(
    file: UploadFile = File(...),
    shape: Literal["circle", "diamond", "line"] = Form(default="circle"),
    spacing: int = Form(default=10),
    angle: float = Form(default=45.0),
    contrast: int = Form(default=10),
    ink_hex: str = Form(default="#171614"),
    bg_hex: Optional[str] = Form(default=None),
    invert: bool = Form(default=False),
) -> HalftoneResponse:
    raw = await _read_upload(file)
    try:
        res = generate_halftone_svg(
            image_bytes=raw,
            shape=shape,
            spacing=spacing,
            angle=angle,
            contrast=contrast,
            ink_hex=ink_hex,
            bg_hex=bg_hex or None,
            invert=invert,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return HalftoneResponse(**res)


@router.post("/favicon-preview", response_model=FaviconPreviewResponse)
async def api_favicon_preview(
    file: UploadFile = File(...),
    padding_pct: int = Form(default=10),
    radius_pct: int = Form(default=18),
    bg_hex: Optional[str] = Form(default=None),
    app_name: str = Form(default="VectorCraft App"),
    theme_color: str = Form(default="#171614"),
) -> FaviconPreviewResponse:
    raw = await _read_upload(file)
    try:
        res = preview_favicon_pack(
            image_bytes=raw,
            padding_pct=padding_pct,
            radius_pct=radius_pct,
            bg_hex=bg_hex or None,
            app_name=app_name,
            theme_color=theme_color,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return FaviconPreviewResponse(**res)


@router.post("/favicon-zip")
async def api_favicon_zip(
    file: UploadFile = File(...),
    padding_pct: int = Form(default=10),
    radius_pct: int = Form(default=18),
    bg_hex: Optional[str] = Form(default=None),
    app_name: str = Form(default="VectorCraft App"),
    theme_color: str = Form(default="#171614"),
) -> Response:
    raw = await _read_upload(file)
    try:
        zip_bytes = build_favicon_zip_bytes(
            image_bytes=raw,
            padding_pct=padding_pct,
            radius_pct=radius_pct,
            bg_hex=bg_hex or None,
            app_name=app_name,
            theme_color=theme_color,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="favicon-pack.zip"'},
    )


@router.post("/favicon-ico")
async def api_favicon_ico(
    file: UploadFile = File(...),
    padding_pct: int = Form(default=10),
    radius_pct: int = Form(default=18),
    bg_hex: Optional[str] = Form(default=None),
) -> Response:
    raw = await _read_upload(file)
    try:
        ico_bytes = build_standalone_ico_bytes(
            image_bytes=raw,
            padding_pct=padding_pct,
            radius_pct=radius_pct,
            bg_hex=bg_hex or None,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    return Response(
        content=ico_bytes,
        media_type="image/x-icon",
        headers={"Content-Disposition": 'attachment; filename="favicon.ico"'},
    )
