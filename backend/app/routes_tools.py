from __future__ import annotations

import base64
from typing import List, Literal, Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import UnidentifiedImageError
from pydantic import BaseModel, Field

from app.engine.tools import (
    extract_palette_from_bytes,
    optimize_svg_text,
    remove_background_bytes,
    upscale_and_denoise_bytes,
)

MAX_TOOL_UPLOAD_BYTES = 30 * 1024 * 1024

router = APIRouter(prefix="/api/tools", tags=["Utility Tools"])


class RemoveBackgroundResponse(BaseModel):
    width: int
    height: int
    detectedBgHex: str
    removedPercent: float
    pngDataUrl: str


class UpscaleResponse(BaseModel):
    originalWidth: int
    originalHeight: int
    width: int
    height: int
    pngDataUrl: str


class PaletteSwatchItem(BaseModel):
    id: int
    hex: str
    r: int
    g: int
    b: int
    rgb: str
    hsl: str
    percentage: float
    isBackground: bool


class PaletteExtractResponse(BaseModel):
    width: int
    height: int
    swatches: List[PaletteSwatchItem]
    cssVariables: str
    swatchSvg: str
    durationMs: int


class SvgOptimizeRequest(BaseModel):
    svg: str = Field(..., min_length=10)
    precision: int = Field(default=2, ge=0, le=4)
    stripMetadata: bool = True
    stripComments: bool = True
    collapseWhitespace: bool = True


class SvgOptimizeResponse(BaseModel):
    originalBytes: int
    optimizedBytes: int
    savingsPercent: float
    elementCount: int
    optimizedSvg: str


@router.post("/remove-background", response_model=RemoveBackgroundResponse)
async def api_remove_background(
    file: UploadFile = File(...),
    mode: Literal["flood", "color"] = Form(default="flood"),
    tolerance: int = Form(default=32),
    feather: int = Form(default=1),
    bg_hex: Optional[str] = Form(default=None),
) -> RemoveBackgroundResponse:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_TOOL_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 30 MB limit.")

    try:
        png_bytes, w, h, detected_hex, removed_pct = remove_background_bytes(
            image_bytes=raw,
            mode=mode,
            tolerance=tolerance,
            feather=feather,
            bg_hex=bg_hex or None,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

    data_url = "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")
    return RemoveBackgroundResponse(
        width=w,
        height=h,
        detectedBgHex=detected_hex,
        removedPercent=removed_pct,
        pngDataUrl=data_url,
    )


@router.post("/remove-background/download")
async def api_remove_background_download(
    file: UploadFile = File(...),
    mode: Literal["flood", "color"] = Form(default="flood"),
    tolerance: int = Form(default=32),
    feather: int = Form(default=1),
    bg_hex: Optional[str] = Form(default=None),
) -> Response:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    try:
        png_bytes, *_ = remove_background_bytes(
            image_bytes=raw,
            mode=mode,
            tolerance=tolerance,
            feather=feather,
            bg_hex=bg_hex or None,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Content-Disposition": 'attachment; filename="transparent.png"'},
    )


@router.post("/upscale-denoise", response_model=UpscaleResponse)
async def api_upscale_denoise(
    file: UploadFile = File(...),
    scale: int = Form(default=2),
    denoise: int = Form(default=35),
    sharpen: int = Form(default=55),
) -> UpscaleResponse:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_TOOL_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 30 MB limit.")

    try:
        png_bytes, orig_w, orig_h, out_w, out_h = upscale_and_denoise_bytes(
            image_bytes=raw,
            scale=scale,
            denoise=denoise,
            sharpen=sharpen,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

    data_url = "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")
    return UpscaleResponse(
        originalWidth=orig_w,
        originalHeight=orig_h,
        width=out_w,
        height=out_h,
        pngDataUrl=data_url,
    )


@router.post("/extract-palette", response_model=PaletteExtractResponse)
async def api_extract_palette(
    file: UploadFile = File(...),
    color_count: int = Form(default=8),
    auto_colors: bool = Form(default=True),
) -> PaletteExtractResponse:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_TOOL_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 30 MB limit.")

    try:
        result = extract_palette_from_bytes(
            image_bytes=raw,
            color_count=color_count,
            auto_colors=auto_colors,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc

    return PaletteExtractResponse(**result)


@router.post("/optimize-svg", response_model=SvgOptimizeResponse)
def api_optimize_svg(req: SvgOptimizeRequest) -> SvgOptimizeResponse:
    try:
        result = optimize_svg_text(
            svg_text=req.svg,
            precision=req.precision,
            strip_metadata=req.stripMetadata,
            strip_comments=req.stripComments,
            collapse_whitespace=req.collapseWhitespace,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return SvgOptimizeResponse(**result)
