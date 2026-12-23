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


def test_export_eps() -> None:
    wolf_path = DEMOS_DIR / "wolf-mascot.jpg"
    with wolf_path.open("rb") as f:
        vec = client.post(
            "/api/vectorize",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
        )
    assert vec.status_code == 200
    job_id = vec.json()["jobId"]

    eps_res = client.post(
        f"/api/export/{job_id}/eps",
        json={"preset": "standard", "filename": "wolf-mascot.jpg"},
    )
    assert eps_res.status_code == 200
    assert eps_res.text.startswith("%!PS-Adobe-3.0 EPSF-3.0")
    assert "eofill" in eps_res.text
    assert "%%EOF" in eps_res.text


def test_phase2_signature_to_vector() -> None:
    from PIL import ImageDraw

    # Draw a synthetic cursive ink stroke on slightly off-white shadowed paper
    img = Image.new("RGB", (320, 140), (242, 239, 232))
    draw = ImageDraw.Draw(img)
    draw.line([(40, 95), (90, 40), (140, 100), (210, 45), (275, 85)], fill=(20, 28, 45), width=6)
    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    res = client.post(
        "/api/tools/signature-vectorize",
        files={"file": ("sig.png", buf, "image/png")},
        data={"ink_hex": "#1b3b7a", "crop_tight": "true"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["shapes"] >= 1
    assert body["anchors"] >= 4
    assert "#1b3b7a" in body["svgString"]
    assert body["pngDataUrl"].startswith("data:image/png;base64,")


def test_phase2_line_art_sketch_and_stencil() -> None:
    badge_path = DEMOS_DIR / "botanical-badge.jpg"
    for mode in ("sketch", "stencil"):
        with badge_path.open("rb") as f:
            res = client.post(
                "/api/tools/line-art",
                files={"file": ("botanical-badge.jpg", f, "image/jpeg")},
                data={"mode": mode, "detail": "55", "line_weight": "2"},
            )
        assert res.status_code == 200, res.text
        body = res.json()
        assert body["shapes"] >= 1
        assert "<svg" in body["svgString"]


def test_phase2_halftone_svg() -> None:
    rocket_path = DEMOS_DIR / "retro-rocket.jpg"
    with rocket_path.open("rb") as f:
        res = client.post(
            "/api/tools/halftone",
            files={"file": ("retro-rocket.jpg", f, "image/jpeg")},
            data={"shape": "circle", "spacing": "12", "angle": "45"},
        )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["dotCount"] > 50
    assert "<circle" in body["svgString"]


def test_phase2_favicon_pack_preview_zip_and_ico() -> None:
    import zipfile

    wolf_path = DEMOS_DIR / "wolf-mascot.jpg"
    with wolf_path.open("rb") as f:
        prev = client.post(
            "/api/tools/favicon-preview",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
            data={"padding_pct": "10", "radius_pct": "20", "app_name": "VectorCraft"},
        )
    assert prev.status_code == 200, prev.text
    pbody = prev.json()
    assert "32" in pbody["previews"]
    assert "apple-touch-icon.png" in pbody["htmlSnippet"]

    with wolf_path.open("rb") as f:
        zres = client.post(
            "/api/tools/favicon-zip",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
            data={"padding_pct": "10", "radius_pct": "20"},
        )
    assert zres.status_code == 200
    with zipfile.ZipFile(BytesIO(zres.content), "r") as zf:
        names = set(zf.namelist())
        assert "favicon.ico" in names
        assert "apple-touch-icon.png" in names
        assert "android-chrome-512x512.png" in names
        assert "site.webmanifest" in names

    with wolf_path.open("rb") as f:
        ires = client.post(
            "/api/tools/favicon-ico",
            files={"file": ("wolf-mascot.jpg", f, "image/jpeg")},
        )
    assert ires.status_code == 200
    assert len(ires.content) > 100


def test_phase3_batch_vectorize() -> None:
    import zipfile

    wolf = (DEMOS_DIR / "wolf-mascot.jpg").read_bytes()
    badge = (DEMOS_DIR / "botanical-badge.jpg").read_bytes()

    res = client.post(
        "/api/tools/batch-vectorize",
        files=[
            ("files", ("wolf-mascot.jpg", wolf, "image/jpeg")),
            ("files", ("botanical-badge.jpg", badge, "image/jpeg")),
        ],
        data={
            "output_format": "svg",
            "options_json": json.dumps({"autoColors": True, "maxDimension": 360}),
        },
    )
    assert res.status_code == 200, res.text
    assert res.headers.get("x-batch-succeeded") == "2"
    with zipfile.ZipFile(BytesIO(res.content), "r") as zf:
        names = set(zf.namelist())
        assert "wolf-mascot.svg" in names
        assert "botanical-badge.svg" in names
        assert "summary.json" in names
        manifest = json.loads(zf.read("summary.json").decode("utf-8"))
        assert manifest["succeeded"] == 2
        assert manifest["failed"] == 0



