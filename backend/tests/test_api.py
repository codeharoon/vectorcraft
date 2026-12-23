from __future__ import annotations

import json
from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

client = TestClient(app)
DEMOS_DIR = Path(__file__).resolve().parents[2] / "public" / "demos"


def test_health() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["engine"] == "python-fastapi-vectorgraph"


def test_vectorize_retrace_and_all_exports_on_wolf_demo() -> None:
    wolf_path = DEMOS_DIR / "wolf-mascot.jpg"
    assert wolf_path.exists(), f"Missing demo image at {wolf_path}"

    with wolf_path.open("rb") as f:
        res = client.post(
            "/api/vectorize",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
            data={"options_json": json.dumps({"autoColors": True, "maxDimension": 520})},
        )

    assert res.status_code == 200, res.text
    data = res.json()
    job_id = data["jobId"]
    assert job_id
    assert data["width"] == 520
    assert data["height"] == 520
    assert data["originalWidth"] == 1024
    assert data["detectedBgId"] >= 0
    assert len(data["palette"]) >= 3
    assert data["stats"]["shapes"] > 10
    assert data["stats"]["anchors"] > 50
    assert "<svg" in data["svgString"]

    # Retrace cached job with outer-mask background removal + recolor override
    non_bg = next(p for p in data["palette"] if not p["isBackground"])
    retrace_res = client.post(
        f"/api/retrace/{job_id}",
        json={
            "options": {"removeBackground": True, "bgMode": "flood", "cornerSharpness": 80},
            "overrides": {str(non_bg["id"]): {"hex": "#ff3300"}},
        },
    )
    assert retrace_res.status_code == 200, retrace_res.text
    retraced = retrace_res.json()
    assert any(l["hex"] == "#ff3300" for l in retraced["layers"])

    # Export SVG (cutting preset)
    svg_res = client.post(
        f"/api/export/{job_id}/svg",
        json={"preset": "cutting", "pretty": True, "filename": "wolf-mascot.jpg"},
    )
    assert svg_res.status_code == 200
    assert svg_res.headers["content-type"].startswith("image/svg+xml")
    assert 'fill="none"' in svg_res.text

    # Export DXF
    dxf_res = client.post(
        f"/api/export/{job_id}/dxf",
        json={"filename": "wolf-mascot.jpg"},
    )
    assert dxf_res.status_code == 200
    assert "LWPOLYLINE" in dxf_res.text
    assert "EOF" in dxf_res.text

    # Export native Vector PDF
    pdf_res = client.post(
        f"/api/export/{job_id}/pdf",
        json={"preset": "standard", "filename": "wolf-mascot.jpg"},
    )
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-1.4")
    assert b"%%EOF" in pdf_res.content

    # Export upscaled clean PNG
    png_res = client.post(
        f"/api/export/{job_id}/png",
        json={"pngScale": 2, "filename": "wolf-mascot.jpg"},
    )
    assert png_res.status_code == 200
    assert png_res.headers["content-type"] == "image/png"
    with Image.open(BytesIO(png_res.content)) as out_img:
        assert out_img.size == (1040, 1040)


def test_invalid_file_returns_400() -> None:
    res = client.post(
        "/api/vectorize",
        files={"file": ("broken.png", b"not-an-image", "image/png")},
    )
    assert res.status_code == 400


def test_unknown_job_returns_404() -> None:
    res = client.post("/api/retrace/nonexistent", json={})
    assert res.status_code == 404


def test_tool_remove_background() -> None:
    wolf_path = DEMOS_DIR / "wolf-mascot.jpg"
    with wolf_path.open("rb") as f:
        res = client.post(
            "/api/tools/remove-background",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
            data={"mode": "flood", "tolerance": "30", "feather": "1"},
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["width"] == 1024
    assert body["removedPercent"] > 30.0
    assert body["pngDataUrl"].startswith("data:image/png;base64,")


def test_tool_upscale_denoise() -> None:
    # Create small 120x120 test image to upscale 2x -> 240x240
    buf = BytesIO()
    Image.new("RGB", (120, 120), (220, 90, 45)).save(buf, format="JPEG")
    buf.seek(0)
    res = client.post(
        "/api/tools/upscale-denoise",
        files={"file": ("small.jpg", buf, "image/jpeg")},
        data={"scale": "2", "denoise": "40", "sharpen": "60"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["originalWidth"] == 120
    assert body["width"] == 240
    assert body["height"] == 240
    assert body["pngDataUrl"].startswith("data:image/png;base64,")


def test_tool_extract_palette() -> None:
    badge_path = DEMOS_DIR / "botanical-badge.jpg"
    with badge_path.open("rb") as f:
        res = client.post(
            "/api/tools/extract-palette",
            files={"file": ("botanical-badge.jpg", f, "image/jpeg")},
            data={"auto_colors": "true"},
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert len(body["swatches"]) >= 4
    assert "--palette-1:" in body["cssVariables"]
    assert "<svg" in body["swatchSvg"]


def test_tool_optimize_svg() -> None:
    sample_svg = """<?xml version="1.0" encoding="UTF-8"?>
    <!-- Generated by noisy editor -->
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100.00000 100.00000">
      <metadata>Editor junk</metadata>
      <g></g>
      <path d="M 10.123456 20.987654 L 90.00001 80.50000 Z" fill="#d44726" data-name="Layer 1" />
    </svg>"""
    res = client.post(
        "/api/tools/optimize-svg",
        json={"svg": sample_svg, "precision": 1},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["optimizedBytes"] < body["originalBytes"]
    assert body["savingsPercent"] > 20.0
    assert "Editor junk" not in body["optimizedSvg"]
    assert body["elementCount"] == 1

