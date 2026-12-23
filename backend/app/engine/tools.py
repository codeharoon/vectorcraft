from __future__ import annotations

import colorsys
import re
import time
import xml.etree.ElementTree as ET
from io import BytesIO
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

from app.engine.quantize import hex_to_rgb, quantize_image_bytes, rgb_to_hex


def remove_background_bytes(
    image_bytes: bytes,
    mode: str = "flood",
    tolerance: int = 32,
    feather: int = 1,
    bg_hex: Optional[str] = None,
) -> Tuple[bytes, int, int, str, float]:
    """Removes image background using border flood-fill or global color-distance matching
    with optional soft alpha edge feathering. Returns (png_bytes, w, h, detected_hex, removed_pct)."""
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        w, h = img.size
        rgba = np.asarray(img, dtype=np.uint8).copy()

    rgb = rgba[:, :, :3].astype(np.float32)
    alpha = rgba[:, :, 3]

    if bg_hex:
        br, bg, bb = hex_to_rgb(bg_hex)
        ref = np.array([br, bg, bb], dtype=np.float32)
    else:
        # Sample border pixels to estimate the dominant background color robustly (median)
        border = np.concatenate([
            rgb[0, :, :],
            rgb[-1, :, :],
            rgb[1:-1, 0, :] if h > 2 else np.empty((0, 3), dtype=np.float32),
            rgb[1:-1, -1, :] if h > 2 else np.empty((0, 3), dtype=np.float32),
        ], axis=0)
        ref = np.median(border, axis=0)

    detected_hex = rgb_to_hex(int(round(ref[0])), int(round(ref[1])), int(round(ref[2])))

    # Perceptual weighted distance from reference background color
    r_mean = 0.5 * (rgb[:, :, 0] + ref[0])
    dr = rgb[:, :, 0] - ref[0]
    dg = rgb[:, :, 1] - ref[1]
    db = rgb[:, :, 2] - ref[2]
    dist = np.sqrt(
        (2.0 + r_mean / 256.0) * dr * dr
        + 4.0 * dg * dg
        + (2.0 + (255.0 - r_mean) / 256.0) * db * db
    ) / 3.0  # normalized roughly to 0..255 scale

    tol = float(max(2, min(140, tolerance)))
    candidate = (dist <= tol) & (alpha > 0)

    if mode == "flood":
        structure = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=np.int8)
        comp_map, num = ndimage.label(candidate, structure=structure)
        if num > 0:
            border_ids = np.unique(
                np.concatenate([
                    comp_map[0, :],
                    comp_map[-1, :],
                    comp_map[:, 0],
                    comp_map[:, -1],
                ])
            )
            border_ids = border_ids[border_ids > 0]
            bg_mask = np.isin(comp_map, border_ids) if border_ids.size > 0 else np.zeros((h, w), dtype=bool)
        else:
            bg_mask = np.zeros((h, w), dtype=bool)
    else:
        bg_mask = candidate

    # Soft transition band along boundary for smooth anti-aliased cutout
    new_alpha = alpha.astype(np.float32)
    new_alpha[bg_mask] = 0.0

    if feather > 0:
        dilated = ndimage.binary_dilation(bg_mask, iterations=min(3, int(feather)))
        fringe = dilated & (~bg_mask) & (alpha > 0)
        # Scale alpha smoothly on fringe pixels close to the background color
        soft_span = max(8.0, tol * 0.45)
        factor = np.clip((dist[fringe] - tol) / soft_span, 0.0, 1.0)
        new_alpha[fringe] = np.minimum(new_alpha[fringe], new_alpha[fringe] * (0.25 + 0.75 * factor))

    rgba[:, :, 3] = np.clip(np.round(new_alpha), 0, 255).astype(np.uint8)
    removed_pct = float(bg_mask.sum()) / float(max(1, w * h)) * 100.0

    out = BytesIO()
    Image.fromarray(rgba, mode="RGBA").save(out, format="PNG", optimize=True)
    return out.getvalue(), w, h, detected_hex, round(removed_pct, 2)


def upscale_and_denoise_bytes(
    image_bytes: bytes,
    scale: int = 2,
    denoise: int = 35,
    sharpen: int = 55,
) -> Tuple[bytes, int, int, int, int]:
    """Upscales logos/illustrations (2x or 4x) with JPEG artifact median denoising
    and edge-preserving unsharp masking. Returns (png_bytes, orig_w, orig_h, out_w, out_h)."""
    scale = 4 if int(scale) >= 4 else (2 if int(scale) >= 2 else 1)
    denoise = max(0, min(100, int(denoise)))
    sharpen = max(0, min(100, int(sharpen)))

    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        orig_w, orig_h = img.size

        # Cap output dimension to 3072px so memory stays fast and bounded
        max_out = 3072
        target_w = min(max_out, orig_w * scale)
        target_h = min(max_out, orig_h * scale)
        if target_w / orig_w != target_h / orig_h:
            ratio = min(max_out / orig_w, max_out / orig_h)
            target_w = max(16, int(round(orig_w * ratio)))
            target_h = max(16, int(round(orig_h * ratio)))

        # Separate alpha so RGB denoising/sharpening never bleeds transparency
        r, g, b, a = img.split()
        rgb_img = Image.merge("RGB", (r, g, b))

        # Step 1: Pre-upscale denoising for JPEG blockiness
        if denoise > 0:
            arr = np.asarray(rgb_img, dtype=np.float32)
            # Blend subtle median filter for impulse/JPEG mosquito noise
            med_size = 3 if denoise < 70 else 5
            med = np.stack(
                [ndimage.median_filter(arr[:, :, ch], size=med_size) for ch in range(3)],
                axis=2,
            )
            # Edge-aware blend: preserve strong edges while smoothing flat noisy regions
            gx = np.abs(np.diff(arr, axis=1, prepend=arr[:, :1, :])).sum(axis=2, keepdims=True)
            gy = np.abs(np.diff(arr, axis=0, prepend=arr[:1, :, :])).sum(axis=2, keepdims=True)
            edge_weight = np.clip((gx + gy) / 140.0, 0.0, 1.0)
            strength = (denoise / 100.0) * (1.0 - 0.72 * edge_weight)
            cleaned = arr * (1.0 - strength) + med * strength
            rgb_img = Image.fromarray(np.clip(np.round(cleaned), 0, 255).astype(np.uint8), mode="RGB")

        # Step 2: High-quality Lanczos upscaling
        if target_w != orig_w or target_h != orig_h:
            rgb_img = rgb_img.resize((target_w, target_h), Image.Resampling.LANCZOS)
            a = a.resize((target_w, target_h), Image.Resampling.LANCZOS)

        # Step 3: Crisp edge-preserving unsharp mask
        if sharpen > 0:
            radius = 1.2 + (scale - 1) * 0.45
            percent = int(round(sharpen * 2.2))
            rgb_img = rgb_img.filter(
                ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=3)
            )

        out_r, out_g, out_b = rgb_img.split()
        final_img = Image.merge("RGBA", (out_r, out_g, out_b, a))

        out = BytesIO()
        final_img.save(out, format="PNG", optimize=True)
        return out.getvalue(), orig_w, orig_h, target_w, target_h


def extract_palette_from_bytes(
    image_bytes: bytes,
    color_count: int = 8,
    auto_colors: bool = True,
) -> Dict:
    """Extracts perceptual color palette with HEX, RGB, HSL, coverage %, CSS vars, and SVG swatch card."""
    t0 = time.perf_counter()
    grid = quantize_image_bytes(
        image_bytes=image_bytes,
        requested_colors=max(2, min(16, int(color_count))),
        auto_colors=auto_colors,
        speckle_filter=4,
        max_dimension=360,
    )

    swatches = []
    css_lines = [":root {"]
    svg_rects = []
    swatch_w = 120
    total_w = max(swatch_w, swatch_w * len(grid.palette))

    for idx, p in enumerate(grid.palette):
        h_val, l_val, s_val = colorsys.rgb_to_hls(p.r / 255.0, p.g / 255.0, p.b / 255.0)
        h_deg = int(round(h_val * 360))
        s_pct = int(round(s_val * 100))
        l_pct = int(round(l_val * 100))
        swatches.append({
            "id": p.id,
            "hex": p.hex.upper(),
            "r": p.r,
            "g": p.g,
            "b": p.b,
            "rgb": f"rgb({p.r}, {p.g}, {p.b})",
            "hsl": f"hsl({h_deg}, {s_pct}%, {l_pct}%)",
            "percentage": round(p.percentage, 2),
            "isBackground": p.is_background,
        })
        css_lines.append(f"  --palette-{idx + 1}: {p.hex.upper()};")
        x = idx * swatch_w
        text_fill = "#171614" if l_pct > 55 else "#FFFFFF"
        svg_rects.append(
            f'  <rect x="{x}" y="0" width="{swatch_w}" height="140" fill="{p.hex.upper()}" />'
            f'\n  <text x="{x + 12}" y="122" fill="{text_fill}" font-family="monospace" font-size="13" font-weight="600">{p.hex.upper()}</text>'
        )

    css_lines.append("}")
    swatch_svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w} 140" width="{total_w}" height="140">\n'
        + "\n".join(svg_rects)
        + "\n</svg>"
    )

    return {
        "width": grid.original_width,
        "height": grid.original_height,
        "swatches": swatches,
        "cssVariables": "\n".join(css_lines),
        "swatchSvg": swatch_svg,
        "durationMs": int(round((time.perf_counter() - t0) * 1000.0)),
    }


_NUM_RE = re.compile(r"-?\d*\.\d+")
_COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)
_WHITESPACE_BETWEEN_TAGS_RE = re.compile(r">\s+<")
_MULTI_SPACE_RE = re.compile(r"[ \t\r\n]+")


def optimize_svg_text(
    svg_text: str,
    precision: int = 2,
    strip_metadata: bool = True,
    strip_comments: bool = True,
    collapse_whitespace: bool = True,
) -> Dict:
    """Cleans and minifies an SVG string by stripping editor metadata/comments,
    removing empty groups, and rounding numeric path coordinates."""
    original_bytes = len(svg_text.encode("utf-8"))
    precision = max(0, min(4, int(precision)))
    cleaned = svg_text.strip()

    if strip_comments:
        cleaned = _COMMENT_RE.sub("", cleaned)

    # Parse XML to strip editor metadata/empty groups safely
    try:
        root = ET.fromstring(cleaned)
    except ET.ParseError as exc:
        raise ValueError(f"Invalid SVG XML: {exc}") from exc

    # Register default SVG namespace so serialization stays clean without ns0: prefixes
    ET.register_namespace("", "http://www.w3.org/2000/svg")
    ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")

    def local_name(tag: str) -> str:
        return tag.split("}", 1)[-1] if "}" in tag else tag

    def round_numbers(val: str) -> str:
        def repl(m: re.Match[str]) -> str:
            num = round(float(m.group(0)), precision)
            if precision == 0 or num == int(num):
                return str(int(num))
            s = f"{num:.{precision}f}".rstrip("0").rstrip(".")
            return s if s != "-0" else "0"

        return _NUM_RE.sub(repl, val)

    meta_tags = {"metadata", "title", "desc"}
    editor_ns_fragments = ("inkscape", "sodipodi", "illustrator", "adobe", "sketch", "figma")

    def walk_and_clean(elem: ET.Element) -> None:
        # Remove editor attributes
        if strip_metadata:
            for attr in list(elem.attrib.keys()):
                low = attr.lower()
                if any(frag in low for frag in editor_ns_fragments) or low == "data-name":
                    del elem.attrib[attr]

        # Round path data & coordinate attributes
        for attr in ("d", "points", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "viewBox"):
            if attr in elem.attrib:
                val = elem.attrib[attr].strip()
                if attr == "d":
                    val = _MULTI_SPACE_RE.sub(" ", val)
                elem.attrib[attr] = round_numbers(val)

        # Clean children recursively
        for child in list(elem):
            lname = local_name(child.tag).lower()
            if strip_metadata and (
                lname in meta_tags
                or any(frag in child.tag.lower() for frag in editor_ns_fragments)
            ):
                elem.remove(child)
                continue
            walk_and_clean(child)
            # Remove completely empty <g> or <defs> containers with no id/class
            if lname in ("g", "defs") and len(child) == 0 and not (child.text and child.text.strip()) and "id" not in child.attrib:
                elem.remove(child)

    walk_and_clean(root)

    # Count shape elements
    shape_tags = {"path", "circle", "ellipse", "rect", "polygon", "polyline", "line"}
    element_count = sum(1 for el in root.iter() if local_name(el.tag).lower() in shape_tags)

    serialized = ET.tostring(root, encoding="unicode", method="xml")
    if collapse_whitespace:
        serialized = _WHITESPACE_BETWEEN_TAGS_RE.sub("><", serialized).strip()

    optimized_bytes = len(serialized.encode("utf-8"))
    savings_pct = (
        round((original_bytes - optimized_bytes) / original_bytes * 100.0, 1)
        if original_bytes > 0
        else 0.0
    )

    return {
        "originalBytes": original_bytes,
        "optimizedBytes": optimized_bytes,
        "savingsPercent": savings_pct,
        "elementCount": element_count,
        "optimizedSvg": serialized,
    }
