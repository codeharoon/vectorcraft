from __future__ import annotations

import json
import re
import time
from typing import Dict

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import UnidentifiedImageError
from pydantic import ValidationError

from app.engine.exporters import (
    build_svg_string,
    export_clean_png_bytes,
    export_dxf_bytes,
    export_eps_bytes,
    export_vector_pdf_bytes,
)
from app.engine.quantize import quantize_image_bytes
from app.engine.store import JobStore
from app.engine.tracer import trace_quantized_grid
from app.routes_batch import router as batch_router
from app.routes_blog import router as blog_router
from app.routes_phase2 import router as phase2_router
from app.routes_tools import router as tools_router
from app.schemas import (
    ExportFormat,
    ExportRequest,
    HealthResponse,
    PaletteOverrideModel,
    RetraceRequest,
    VectorizeOptionsModel,
    VectorizeResponse,
)

MAX_UPLOAD_BYTES = 30 * 1024 * 1024  # 30 MB

app = FastAPI(
    title="VectorCraft API",
    description="Python FastAPI image-to-vector engine & free maker/cleanup toolkit with shared-boundary Vector Graph tracing and SVG/DXF/PDF/EPS/PNG export.",
    version="1.4.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tools_router)
app.include_router(phase2_router)
app.include_router(batch_router)
app.include_router(blog_router)

job_store = JobStore(max_items=32)


def _safe_stem(name: str) -> str:
    stem = re.sub(r"\.[^.]+$", "", name or "vectorcraft")
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("._")
    return cleaned or "vectorcraft"


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        engine="python-fastapi-vectorgraph",
        version="1.0.0",
        cachedJobs=job_store.count(),
    )


@app.post("/api/vectorize", response_model=VectorizeResponse)
async def vectorize_image(
    file: UploadFile = File(...),
    options_json: str = Form(default="{}"),
    overrides_json: str = Form(default="{}"),
) -> VectorizeResponse:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 30 MB limit.")

    try:
        opts = VectorizeOptionsModel.model_validate(json.loads(options_json or "{}"))
        raw_ov = json.loads(overrides_json or "{}")
        overrides: Dict[int, PaletteOverrideModel] = {
            int(k): PaletteOverrideModel.model_validate(v)
            for k, v in raw_ov.items()
        }
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid options payload: {exc}") from exc

    t0 = time.perf_counter()
    try:
        grid = quantize_image_bytes(
            image_bytes=raw_bytes,
            requested_colors=opts.colorCount,
            auto_colors=opts.autoColors,
            speckle_filter=opts.speckleFilter,
            max_dimension=opts.maxDimension,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Unsupported or corrupted image file.") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Quantization failed: {exc}") from exc

    quantize_ms = (time.perf_counter() - t0) * 1000.0
    job_id = job_store.put(grid, quantize_ms)
    return trace_quantized_grid(job_id, grid, overrides, opts, quantize_ms=quantize_ms)


@app.post("/api/retrace/{job_id}", response_model=VectorizeResponse)
def retrace_job(job_id: str, req: RetraceRequest) -> VectorizeResponse:
    cached = job_store.get(job_id)
    if cached is None:
        raise HTTPException(status_code=404, detail="Vectorization job expired or not found.")
    return trace_quantized_grid(
        job_id=job_id,
        grid=cached.grid,
        overrides=req.overrides,
        options=req.options,
        quantize_ms=0.0,
    )


@app.post("/api/export/{job_id}/{fmt}")
def export_job(job_id: str, fmt: ExportFormat, req: ExportRequest) -> Response:
    cached = job_store.get(job_id)
    if cached is None:
        raise HTTPException(status_code=404, detail="Vectorization job expired or not found.")

    active_preset = req.preset or req.options.preset
    opts = req.options.model_copy(update={"preset": active_preset})
    traced = trace_quantized_grid(
        job_id=job_id,
        grid=cached.grid,
        overrides=req.overrides,
        options=opts,
        quantize_ms=0.0,
    )
    stem = _safe_stem(req.filename)

    if fmt == "svg":
        svg_str = build_svg_string(
            traced.width,
            traced.height,
            traced.layers,
            active_preset,
            opts.antiGapStroke,
            pretty=req.pretty,
        )
        return Response(
            content=svg_str.encode("utf-8"),
            media_type="image/svg+xml; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{stem}.svg"'},
        )

    if fmt == "dxf":
        dxf_bytes = export_dxf_bytes(traced)
        return Response(
            content=dxf_bytes,
            media_type="application/dxf",
            headers={"Content-Disposition": f'attachment; filename="{stem}.dxf"'},
        )

    if fmt == "pdf":
        pdf_bytes = export_vector_pdf_bytes(traced, active_preset)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{stem}.pdf"'},
        )

    if fmt == "eps":
        eps_bytes = export_eps_bytes(traced, active_preset)
        return Response(
            content=eps_bytes,
            media_type="application/postscript",
            headers={"Content-Disposition": f'attachment; filename="{stem}.eps"'},
        )

    png_bytes = export_clean_png_bytes(
        traced,
        scale_factor=req.pngScale,
        preset=active_preset,
        bg_hex=req.pngBgHex,
    )
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Content-Disposition": f'attachment; filename="{stem}-{req.pngScale}x.png"'},
    )
