from __future__ import annotations

import json
import re
import time
import zipfile
from io import BytesIO
from typing import List, Tuple

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import UnidentifiedImageError
from pydantic import ValidationError

from app.engine.exporters import (
    build_svg_string,
    export_dxf_bytes,
    export_eps_bytes,
    export_vector_pdf_bytes,
)
from app.engine.quantize import quantize_image_bytes
from app.engine.tracer import trace_quantized_grid
from app.schemas import ExportPreset, VectorizeOptionsModel

MAX_BATCH_FILES = 20
MAX_SINGLE_FILE_BYTES = 15 * 1024 * 1024  # 15 MB per file in batch

router = APIRouter(prefix="/api/tools", tags=["Phase 3 Batch Tools"])


def _safe_stem(name: str, fallback: str) -> str:
    stem = re.sub(r"\.[^.]+$", "", name or fallback)
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("._")
    return cleaned or fallback


@router.post("/batch-vectorize")
async def api_batch_vectorize(
    files: List[UploadFile] = File(...),
    output_format: str = Form(default="svg"),
    options_json: str = Form(default="{}"),
) -> Response:
    """Vectorizes up to 20 raster images in one request and packages all results
    (SVG, DXF, PDF, or EPS) plus a summary.json manifest into a single .ZIP download."""
    fmt = output_format.strip().lower()
    if fmt not in ("svg", "dxf", "pdf", "eps"):
        raise HTTPException(status_code=422, detail="output_format must be svg, dxf, pdf, or eps.")

    if not files:
        raise HTTPException(status_code=400, detail="Upload at least one image file.")
    if len(files) > MAX_BATCH_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Batch limit is {MAX_BATCH_FILES} images per request.",
        )

    try:
        opts = VectorizeOptionsModel.model_validate(json.loads(options_json or "{}"))
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid options_json: {exc}") from exc

    t_batch = time.perf_counter()
    zip_buf = BytesIO()
    summary: List[dict] = []
    used_names: dict[str, int] = {}
    succeeded = 0
    failed = 0

    with zipfile.ZipFile(zip_buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for idx, upload in enumerate(files, start=1):
            fname = upload.filename or f"image_{idx}.png"
            raw = await upload.read()
            if not raw:
                failed += 1
                summary.append({"input": fname, "status": "error", "error": "Empty file"})
                continue
            if len(raw) > MAX_SINGLE_FILE_BYTES:
                failed += 1
                summary.append(
                    {"input": fname, "status": "error", "error": "Exceeds 15 MB batch limit"}
                )
                continue

            try:
                t0 = time.perf_counter()
                grid = quantize_image_bytes(
                    image_bytes=raw,
                    requested_colors=opts.colorCount,
                    auto_colors=opts.autoColors,
                    speckle_filter=opts.speckleFilter,
                    max_dimension=min(opts.maxDimension, 760),
                )
                q_ms = (time.perf_counter() - t0) * 1000.0
                traced = trace_quantized_grid(
                    job_id=f"batch-{idx}",
                    grid=grid,
                    overrides={},
                    options=opts,
                    quantize_ms=q_ms,
                )

                stem = _safe_stem(fname, f"image_{idx}")
                count = used_names.get(stem, 0) + 1
                used_names[stem] = count
                unique_stem = stem if count == 1 else f"{stem}_{count}"
                out_name = f"{unique_stem}.{fmt}"

                preset: ExportPreset = opts.preset
                if fmt == "svg":
                    payload = build_svg_string(
                        traced.width,
                        traced.height,
                        traced.layers,
                        preset,
                        opts.antiGapStroke,
                        pretty=True,
                    ).encode("utf-8")
                elif fmt == "dxf":
                    payload = export_dxf_bytes(traced)
                elif fmt == "pdf":
                    payload = export_vector_pdf_bytes(traced, preset)
                else:
                    payload = export_eps_bytes(traced, preset)

                zf.writestr(out_name, payload)
                succeeded += 1
                summary.append({
                    "input": fname,
                    "output": out_name,
                    "status": "ok",
                    "width": traced.width,
                    "height": traced.height,
                    "colors": traced.stats.colors,
                    "shapes": traced.stats.shapes,
                    "anchors": traced.stats.anchors,
                    "bytes": len(payload),
                    "durationMs": traced.stats.durationMs,
                })
            except UnidentifiedImageError:
                failed += 1
                summary.append(
                    {"input": fname, "status": "error", "error": "Unsupported or corrupted image"}
                )
            except Exception as exc:
                failed += 1
                summary.append({"input": fname, "status": "error", "error": str(exc)})

        if succeeded == 0:
            raise HTTPException(
                status_code=400,
                detail="No valid images could be vectorized in this batch.",
            )

        manifest = {
            "format": fmt,
            "succeeded": succeeded,
            "failed": failed,
            "totalDurationMs": int(round((time.perf_counter() - t_batch) * 1000.0)),
            "items": summary,
        }
        zf.writestr("summary.json", json.dumps(manifest, indent=2))

    return Response(
        content=zip_buf.getvalue(),
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="vectorcraft-batch-{fmt}.zip"',
            "X-Batch-Succeeded": str(succeeded),
            "X-Batch-Failed": str(failed),
            "Access-Control-Expose-Headers": "X-Batch-Succeeded, X-Batch-Failed",
        },
    )
