from __future__ import annotations

import base64
import json
import math
import time
import zipfile
from io import BytesIO
from typing import Dict, List, Literal, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageOps
from scipy import ndimage

from app.engine.quantize import PaletteEntry, QuantizedGrid, hex_to_rgb
from app.engine.tracer import trace_quantized_grid
from app.schemas import VectorizeOptionsModel


def _otsu_threshold(gray: np.ndarray) -> float:
    """Computes Otsu optimal binarization threshold for uint8 grayscale array."""
    hist, _ = np.histogram(gray.ravel(), bins=256, range=(0, 256))
    total = float(gray.size)
    if total <= 0:
        return 128.0
    bins = np.arange(256, dtype=np.float64)
    sum_total = float(np.dot(hist, bins))
    sum_b = 0.0
    w_b = 0.0
    max_var = -1.0
    thresh = 128.0
    for i in range(256):
        w_b += float(hist[i])
        if w_b == 0.0:
            continue
        w_f = total - w_b
        if w_f == 0.0:
            break
        sum_b += float(i) * float(hist[i])
        m_b = sum_b / w_b
        m_f = (sum_total - sum_b) / w_f
        between = w_b * w_f * (m_b - m_f) ** 2
        if between > max_var:
            max_var = between
            thresh = float(i)
    return thresh


def _trace_binary_mask_to_svg(
    mask: np.ndarray,
    ink_hex: str,
    orig_w: int,
    orig_h: int,
    smoothing: int = 58,
    corner_sharpness: int = 40,
    path_precision: int = 74,
) -> Tuple[str, int, int]:
    """Traces a boolean foreground ink mask (H, W) into a crisp single-layer cubic Bezier SVG."""
    h, w = mask.shape
    labels = np.where(mask, 0, -1).astype(np.int16)
    r, g, b = hex_to_rgb(ink_hex)
    ink_pixels = int(mask.sum())
    grid = QuantizedGrid(
        width=w,
        height=h,
        original_width=orig_w,
        original_height=orig_h,
        labels=labels,
        bg_flood_mask=np.zeros((h, w), dtype=np.uint8),
        palette=[
            PaletteEntry(
                id=0,
                r=r,
                g=g,
                b=b,
                hex=ink_hex.lower(),
                pixel_count=ink_pixels,
                percentage=100.0,
                is_background=False,
            )
        ],
        detected_bg_id=-1,
    )
    opts = VectorizeOptionsModel(
        autoColors=False,
        colorCount=2,
        speckleFilter=0,
        smoothing=smoothing,
        cornerSharpness=corner_sharpness,
        pathPrecision=path_precision,
        removeBackground=False,
        antiGapStroke=0.0,
        preset="exact",
    )
    traced = trace_quantized_grid("sig", grid, {}, opts, quantize_ms=0.0)
    return traced.svgString, traced.stats.shapes, traced.stats.anchors


def signature_to_vector(
    image_bytes: bytes,
    threshold_offset: int = 0,  # -40..+40 relative to adaptive paper background
    ink_hex: str = "#111827",
    smoothness: int = 62,
    crop_tight: bool = True,
) -> Dict:
    """Extracts handwritten signature ink from paper photos/scans using local illumination
    normalization, outputs a crisp transparent PNG + smooth vector SVG."""
    t0 = time.perf_counter()
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        orig_w, orig_h = img.size
        scale = min(1.0, 900.0 / float(max(orig_w, orig_h)))
        w = max(32, int(round(orig_w * scale)))
        h = max(32, int(round(orig_h * scale)))
        if w != orig_w or h != orig_h:
            img = img.resize((w, h), Image.Resampling.LANCZOS)
        rgba = np.asarray(img, dtype=np.uint8)

    alpha = rgba[:, :, 3]
    # Composite semi/transparent pixels onto white before luminance extraction
    rgb = rgba[:, :, :3].astype(np.float32)
    a_norm = (alpha.astype(np.float32) / 255.0)[:, :, None]
    comp = rgb * a_norm + 255.0 * (1.0 - a_norm)
    gray = 0.299 * comp[:, :, 0] + 0.587 * comp[:, :, 1] + 0.114 * comp[:, :, 2]

    # Normalize uneven phone-photo paper illumination with large local Gaussian/box estimate
    win = max(21, int(round(min(w, h) * 0.14)) | 1)
    local_bg = ndimage.uniform_filter(gray, size=win, mode="nearest")
    # Dark ink pixels fall significantly below local paper luminance
    darkness = np.clip(local_bg - gray, 0.0, 255.0)

    # Also support clean black-on-white or transparent PNGs where global contrast is huge
    global_darkness = 255.0 - gray
    combined_dark = np.maximum(darkness, global_darkness * 0.55)

    # Determine adaptive threshold (Otsu on inverted darkness + user offset)
    dark_u8 = np.clip(np.round(combined_dark), 0, 255).astype(np.uint8)
    auto_t = max(22.0, min(140.0, _otsu_threshold(dark_u8) * 0.72))
    eff_t = max(8.0, min(220.0, auto_t - float(threshold_offset)))
    mask = (combined_dark >= eff_t) & (alpha > 20)

    # Remove tiny dust speckles (<= 4px)
    structure = np.ones((3, 3), dtype=np.int8)
    comp_map, num = ndimage.label(mask, structure=structure)
    if num > 0:
        sizes = np.bincount(comp_map.ravel())
        keep = sizes >= 4
        keep[0] = False
        mask = keep[comp_map]

    # Tight bounding-box crop around signature ink with generous clean margin
    if crop_tight and np.any(mask):
        ys, xs = np.nonzero(mask)
        pad = max(12, int(round(max(w, h) * 0.03)))
        y0 = max(0, int(ys.min()) - pad)
        y1 = min(h, int(ys.max()) + pad + 1)
        x0 = max(0, int(xs.min()) - pad)
        x1 = min(w, int(xs.max()) + pad + 1)
        mask = mask[y0:y1, x0:x1]
        combined_dark = combined_dark[y0:y1, x0:x1]

    out_h, out_w = mask.shape
    r, g, b = hex_to_rgb(ink_hex)

    # Build smooth anti-aliased transparent PNG for immediate contract/doc pasting
    png_arr = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    png_arr[:, :, 0] = r
    png_arr[:, :, 1] = g
    png_arr[:, :, 2] = b
    soft_alpha = np.clip((combined_dark - (eff_t * 0.65)) / max(10.0, eff_t * 0.45), 0.0, 1.0)
    dilated = ndimage.binary_dilation(mask, iterations=1)
    final_a = np.where(mask, 255, np.where(dilated, np.round(soft_alpha * 190), 0))
    png_arr[:, :, 3] = np.clip(final_a, 0, 255).astype(np.uint8)

    png_buf = BytesIO()
    Image.fromarray(png_arr, mode="RGBA").save(png_buf, format="PNG", optimize=True)
    png_data_url = "data:image/png;base64," + base64.b64encode(png_buf.getvalue()).decode("ascii")

    # Trace into crisp vector SVG
    svg_str, shapes, anchors = _trace_binary_mask_to_svg(
        mask=mask,
        ink_hex=ink_hex,
        orig_w=out_w,
        orig_h=out_h,
        smoothing=max(10, min(95, int(smoothness))),
        corner_sharpness=36,
        path_precision=76,
    )

    return {
        "width": out_w,
        "height": out_h,
        "shapes": shapes,
        "anchors": anchors,
        "svgString": svg_str,
        "pngDataUrl": png_data_url,
        "durationMs": int(round((time.perf_counter() - t0) * 1000.0)),
    }


def photo_to_line_art(
    image_bytes: bytes,
    mode: Literal["sketch", "stencil"] = "sketch",
    detail: int = 55,
    line_weight: int = 2,
    invert: bool = False,
    ink_hex: str = "#171614",
) -> Dict:
    """Converts photos or artwork into clean vector Line Art Sketch (DoG + Sobel edges)
    or Bold Stencil cutouts ready for coloring books, tattoos, Cricut, and engraving."""
    t0 = time.perf_counter()
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        orig_w, orig_h = img.size
        scale = min(1.0, 560.0 / float(max(orig_w, orig_h)))
        w = max(32, int(round(orig_w * scale)))
        h = max(32, int(round(orig_h * scale)))
        if w != orig_w or h != orig_h:
            img = img.resize((w, h), Image.Resampling.LANCZOS)
        rgba = np.asarray(img, dtype=np.uint8)

    alpha = rgba[:, :, 3]
    rgb = rgba[:, :, :3].astype(np.float32)
    a_norm = (alpha.astype(np.float32) / 255.0)[:, :, None]
    comp = rgb * a_norm + 255.0 * (1.0 - a_norm)
    gray = 0.299 * comp[:, :, 0] + 0.587 * comp[:, :, 1] + 0.114 * comp[:, :, 2]

    detail_f = max(0.0, min(1.0, float(detail) / 100.0))

    if mode == "sketch":
        # Difference-of-Gaussians + Sobel gradient magnitude for crisp artistic line work
        smooth_lo = ndimage.gaussian_filter(gray, sigma=1.0)
        smooth_hi = ndimage.gaussian_filter(gray, sigma=2.6)
        dog = np.clip(smooth_hi - smooth_lo, 0.0, 255.0)

        gx = ndimage.sobel(smooth_lo, axis=1)
        gy = ndimage.sobel(smooth_lo, axis=0)
        sobel_mag = np.hypot(gx, gy)
        sobel_norm = sobel_mag / (float(sobel_mag.max()) + 1e-6) * 255.0

        edge_score = np.maximum(sobel_norm * 0.85, dog * 4.2)
        # Higher detail -> lower threshold -> captures finer sketch lines
        thresh = 68.0 - detail_f * 46.0
        mask = edge_score >= thresh

        if line_weight > 1:
            iters = min(3, int(line_weight) - 1)
            mask = ndimage.binary_dilation(mask, iterations=iters)
    else:
        # Bold Stencil: smooth noise, then apply clean adaptive + global threshold
        blurred = ndimage.gaussian_filter(gray, sigma=1.2 + (1.0 - detail_f) * 1.4)
        otsu = _otsu_threshold(np.clip(np.round(blurred), 0, 255).astype(np.uint8))
        # Detail shifts threshold slightly to include more/fewer midtones
        t_val = otsu + (detail_f - 0.5) * 56.0
        mask = blurred < t_val

    if invert:
        mask = ~mask
    mask = mask & (alpha > 20)

    # Remove stray micro-speckles so SVG stays clean and cuttable
    min_area = 6 if mode == "sketch" else 14
    comp_map, num = ndimage.label(mask)
    if num > 0:
        sizes = np.bincount(comp_map.ravel())
        keep = sizes >= min_area
        keep[0] = False
        mask = keep[comp_map]

    # Render clean preview PNG
    r, g, b = hex_to_rgb(ink_hex)
    png_arr = np.zeros((h, w, 4), dtype=np.uint8)
    png_arr[mask] = (r, g, b, 255)
    png_buf = BytesIO()
    Image.fromarray(png_arr, mode="RGBA").save(png_buf, format="PNG", optimize=True)
    png_data_url = "data:image/png;base64," + base64.b64encode(png_buf.getvalue()).decode("ascii")

    svg_str, shapes, anchors = _trace_binary_mask_to_svg(
        mask=mask,
        ink_hex=ink_hex,
        orig_w=orig_w,
        orig_h=orig_h,
        smoothing=52,
        corner_sharpness=52 if mode == "stencil" else 42,
        path_precision=70,
    )

    return {
        "width": w,
        "height": h,
        "shapes": shapes,
        "anchors": anchors,
        "svgString": svg_str,
        "pngDataUrl": png_data_url,
        "durationMs": int(round((time.perf_counter() - t0) * 1000.0)),
    }


def generate_halftone_svg(
    image_bytes: bytes,
    shape: Literal["circle", "diamond", "line"] = "circle",
    spacing: int = 10,
    angle: float = 45.0,
    contrast: int = 10,
    ink_hex: str = "#171614",
    bg_hex: Optional[str] = None,
    invert: bool = False,
) -> Dict:
    """Converts any raster image into a resolution-independent Vector SVG halftone
    screen-print / DTF / laser-engraving pattern."""
    t0 = time.perf_counter()
    spacing = max(5, min(28, int(spacing)))
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        orig_w, orig_h = img.size
        scale = min(1.0, 640.0 / float(max(orig_w, orig_h)))
        w = max(64, int(round(orig_w * scale)))
        h = max(64, int(round(orig_h * scale)))
        if w != orig_w or h != orig_h:
            img = img.resize((w, h), Image.Resampling.LANCZOS)
        rgba = np.asarray(img, dtype=np.uint8)

    alpha = rgba[:, :, 3]
    rgb = rgba[:, :, :3].astype(np.float32)
    a_norm = (alpha.astype(np.float32) / 255.0)[:, :, None]
    comp = rgb * a_norm + 255.0 * (1.0 - a_norm)
    gray = 0.299 * comp[:, :, 0] + 0.587 * comp[:, :, 1] + 0.114 * comp[:, :, 2]

    # Pre-blur slightly at half-cell pitch so every halftone cell represents true local tone
    sampled = ndimage.gaussian_filter(gray, sigma=max(0.8, spacing * 0.35))

    # Contrast adjustment (-50..+50)
    c_factor = 1.0 + (max(-50, min(50, int(contrast))) / 50.0) * 0.85
    cx = w * 0.5
    cy = h * 0.5
    rad = math.radians(float(angle))
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)
    diag = math.hypot(w, h) * 0.55

    elements: List[str] = []
    if bg_hex:
        elements.append(f'  <rect width="{w}" height="{h}" fill="{bg_hex}" />')

    def fmt(v: float) -> str:
        r = round(v, 2)
        return str(int(r)) if r == int(r) else f"{r:.2f}".rstrip("0").rstrip(".")

    dot_count = 0
    if shape == "line":
        # Engraving parallel variable-width line segments along rotated scanlines
        u_vals = np.arange(-diag, diag + spacing, spacing)
        v_step = max(3.0, spacing * 0.65)
        v_vals = np.arange(-diag, diag + v_step, v_step)
        for u in u_vals:
            for v in v_vals:
                px = cx + u * cos_a - v * sin_a
                py = cy + u * sin_a + v * cos_a
                ix = int(round(px))
                iy = int(round(py))
                if ix < 0 or iy < 0 or ix >= w or iy >= h or alpha[iy, ix] < 40:
                    continue
                lum = float(sampled[iy, ix]) / 255.0
                dark = lum if invert else (1.0 - lum)
                dark = max(0.0, min(1.0, (dark - 0.5) * c_factor + 0.5))
                if dark < 0.08:
                    continue
                half_thick = dark * spacing * 0.44
                half_len = v_step * 0.52
                x1 = px - half_len * sin_a
                y1 = py + half_len * cos_a
                x2 = px + half_len * sin_a
                y2 = py - half_len * cos_a
                elements.append(
                    f'  <line x1="{fmt(x1)}" y1="{fmt(y1)}" x2="{fmt(x2)}" y2="{fmt(y2)}" '
                    f'stroke="{ink_hex}" stroke-width="{fmt(half_thick * 2.0)}" stroke-linecap="round" />'
                )
                dot_count += 1
    else:
        grid_coords = np.arange(-diag, diag + spacing, spacing)
        max_r = spacing * 0.52
        for u in grid_coords:
            for v in grid_coords:
                px = cx + u * cos_a - v * sin_a
                py = cy + u * sin_a + v * cos_a
                ix = int(round(px))
                iy = int(round(py))
                if ix < 0 or iy < 0 or ix >= w or iy >= h or alpha[iy, ix] < 40:
                    continue
                lum = float(sampled[iy, ix]) / 255.0
                dark = lum if invert else (1.0 - lum)
                dark = max(0.0, min(1.0, (dark - 0.5) * c_factor + 0.5))
                if dark < 0.06:
                    continue
                radius = math.sqrt(dark) * max_r
                if radius < 0.45:
                    continue
                if shape == "circle":
                    elements.append(
                        f'  <circle cx="{fmt(px)}" cy="{fmt(py)}" r="{fmt(radius)}" fill="{ink_hex}" />'
                    )
                else:
                    # Rotated diamond polygon
                    p1 = (px + radius * cos_a, py + radius * sin_a)
                    p2 = (px - radius * sin_a, py + radius * cos_a)
                    p3 = (px - radius * cos_a, py - radius * sin_a)
                    p4 = (px + radius * sin_a, py - radius * cos_a)
                    pts_str = " ".join(f"{fmt(a)},{fmt(b)}" for a, b in (p1, p2, p3, p4))
                    elements.append(f'  <polygon points="{pts_str}" fill="{ink_hex}" />')
                dot_count += 1

    svg_str = (
        f'<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">\n'
        + "\n".join(elements)
        + "\n</svg>"
    )

    return {
        "width": w,
        "height": h,
        "dotCount": dot_count,
        "svgBytes": len(svg_str.encode("utf-8")),
        "svgString": svg_str,
        "durationMs": int(round((time.perf_counter() - t0) * 1000.0)),
    }


def _render_icon_canvas(
    src_img: Image.Image,
    size: int,
    padding_pct: int,
    radius_pct: int,
    bg_hex: Optional[str],
) -> Image.Image:
    """Renders a crisp square app icon at the target pixel size with optional padding,
    background fill, and rounded corner mask."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if bg_hex:
        r, g, b = hex_to_rgb(bg_hex)
        canvas.paste((r, g, b, 255), (0, 0, size, size))

    pad = int(round(size * max(0, min(35, padding_pct)) / 100.0))
    inner = max(4, size - 2 * pad)
    contained = ImageOps.contain(src_img, (inner, inner), method=Image.Resampling.LANCZOS)
    ox = (size - contained.width) // 2
    oy = (size - contained.height) // 2
    canvas.alpha_composite(contained, (ox, oy))

    if radius_pct > 0:
        rad_px = int(round(size * min(50, radius_pct) / 100.0))
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [(0, 0), (size - 1, size - 1)], radius=rad_px, fill=255
        )
        existing_a = canvas.getchannel("A")
        combined_a = Image.fromarray(
            np.minimum(np.asarray(existing_a), np.asarray(mask)), mode="L"
        )
        canvas.putalpha(combined_a)

    return canvas


def build_favicon_html_snippet(app_name: str, theme_color: str) -> str:
    safe_name = app_name.strip() or "VectorCraft App"
    return (
        f'<link rel="icon" href="/favicon.ico" sizes="any" />\n'
        f'<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />\n'
        f'<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />\n'
        f'<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />\n'
        f'<link rel="manifest" href="/site.webmanifest" />\n'
        f'<meta name="apple-mobile-web-app-title" content="{safe_name}" />\n'
        f'<meta name="theme-color" content="{theme_color}" />'
    )


def preview_favicon_pack(
    image_bytes: bytes,
    padding_pct: int = 10,
    radius_pct: int = 18,
    bg_hex: Optional[str] = None,
    app_name: str = "VectorCraft App",
    theme_color: str = "#171614",
) -> Dict:
    """Generates live base64 previews for 16px, 32px, 180px, and 512px icons plus HTML snippet."""
    with Image.open(BytesIO(image_bytes)) as raw_img:
        src = raw_img.convert("RGBA")
        previews: Dict[str, str] = {}
        for sz in (32, 180, 192):
            rendered = _render_icon_canvas(src, sz, padding_pct, radius_pct, bg_hex)
            buf = BytesIO()
            rendered.save(buf, format="PNG", optimize=True)
            previews[str(sz)] = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "previews": previews,
        "htmlSnippet": build_favicon_html_snippet(app_name, theme_color),
        "includedFiles": [
            "favicon.ico (16×16, 32×32, 48×48)",
            "favicon-16x16.png",
            "favicon-32x32.png",
            "apple-touch-icon.png (180×180)",
            "android-chrome-192x192.png",
            "android-chrome-512x512.png",
            "site.webmanifest",
            "favicon-snippet.html",
        ],
    }


def build_favicon_zip_bytes(
    image_bytes: bytes,
    padding_pct: int = 10,
    radius_pct: int = 18,
    bg_hex: Optional[str] = None,
    app_name: str = "VectorCraft App",
    theme_color: str = "#171614",
) -> bytes:
    """Packages a full production favicon & PWA icon bundle into a .zip archive."""
    with Image.open(BytesIO(image_bytes)) as raw_img:
        src = raw_img.convert("RGBA")
        img_512 = _render_icon_canvas(src, 512, padding_pct, radius_pct, bg_hex)
        img_192 = _render_icon_canvas(src, 192, padding_pct, radius_pct, bg_hex)
        img_180 = _render_icon_canvas(src, 180, padding_pct, radius_pct, bg_hex)
        img_48 = _render_icon_canvas(src, 48, padding_pct, radius_pct, bg_hex)
        img_32 = _render_icon_canvas(src, 32, padding_pct, radius_pct, bg_hex)
        img_16 = _render_icon_canvas(src, 16, padding_pct, radius_pct, bg_hex)

        zip_buf = BytesIO()
        with zipfile.ZipFile(zip_buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            # Multi-size favicon.ico
            ico_buf = BytesIO()
            img_48.save(
                ico_buf,
                format="ICO",
                sizes=[(16, 16), (32, 32), (48, 48)],
                append_images=[img_32, img_16],
            )
            zf.writestr("favicon.ico", ico_buf.getvalue())

            for fname, pil_im in (
                ("favicon-16x16.png", img_16),
                ("favicon-32x32.png", img_32),
                ("apple-touch-icon.png", img_180),
                ("android-chrome-192x192.png", img_192),
                ("android-chrome-512x512.png", img_512),
            ):
                pbuf = BytesIO()
                pil_im.save(pbuf, format="PNG", optimize=True)
                zf.writestr(fname, pbuf.getvalue())

            manifest = {
                "name": app_name.strip() or "VectorCraft App",
                "short_name": (app_name.strip() or "VectorCraft")[:16],
                "icons": [
                    {
                        "src": "/android-chrome-192x192.png",
                        "sizes": "192x192",
                        "type": "image/png",
                    },
                    {
                        "src": "/android-chrome-512x512.png",
                        "sizes": "512x512",
                        "type": "image/png",
                    },
                ],
                "theme_color": theme_color,
                "background_color": bg_hex or "#ffffff",
                "display": "standalone",
            }
            zf.writestr("site.webmanifest", json.dumps(manifest, indent=2))
            zf.writestr(
                "favicon-snippet.html",
                build_favicon_html_snippet(app_name, theme_color) + "\n",
            )

        return zip_buf.getvalue()


def build_standalone_ico_bytes(
    image_bytes: bytes,
    padding_pct: int = 10,
    radius_pct: int = 18,
    bg_hex: Optional[str] = None,
) -> bytes:
    """Generates a multi-resolution favicon.ico (16x16, 32x32, 48x48)."""
    with Image.open(BytesIO(image_bytes)) as raw_img:
        src = raw_img.convert("RGBA")
        img_48 = _render_icon_canvas(src, 48, padding_pct, radius_pct, bg_hex)
        img_32 = _render_icon_canvas(src, 32, padding_pct, radius_pct, bg_hex)
        img_16 = _render_icon_canvas(src, 16, padding_pct, radius_pct, bg_hex)
        ico_buf = BytesIO()
        img_48.save(
            ico_buf,
            format="ICO",
            sizes=[(16, 16), (32, 32), (48, 48)],
            append_images=[img_32, img_16],
        )
        return ico_buf.getvalue()
