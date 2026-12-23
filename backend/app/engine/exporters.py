from __future__ import annotations

import math
from io import BytesIO
from typing import List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw

from app.engine.quantize import hex_to_rgb
from app.schemas import ExportPreset, PointModel, VectorizeResponse, VectorLayerModel


def _fmt(n: float) -> str:
    r = round(n, 2)
    if r == int(r):
        return str(int(r))
    return f"{r:.2f}".rstrip("0").rstrip(".")


def build_svg_string(
    width: int,
    height: int,
    layers: List[VectorLayerModel],
    preset: ExportPreset,
    anti_gap_stroke: float,
    pretty: bool = False,
) -> str:
    nl = "\n" if pretty else ""
    indent = "  " if pretty else ""
    lines: List[str] = []

    for layer in layers:
        if not layer.pathData:
            continue
        if preset == "cutting":
            lines.append(
                f'{indent}<path d="{layer.pathData}" fill="none" stroke="{layer.hex}" '
                f'stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round" '
                f'fill-rule="evenodd" data-color="{layer.hex}" />'
            )
        elif preset == "exact" or anti_gap_stroke <= 0:
            lines.append(
                f'{indent}<path d="{layer.pathData}" fill="{layer.hex}" '
                f'fill-rule="evenodd" data-color="{layer.hex}" />'
            )
        else:
            lines.append(
                f'{indent}<path d="{layer.pathData}" fill="{layer.hex}" '
                f'stroke="{layer.hex}" stroke-width="{_fmt(anti_gap_stroke)}" '
                f'stroke-linejoin="round" fill-rule="evenodd" data-color="{layer.hex}" />'
            )

    return (
        f'<?xml version="1.0" encoding="UTF-8"?>{nl}'
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
        f'width="{width}" height="{height}">{nl}'
        + nl.join(lines)
        + f"{nl}</svg>"
    )


def _sample_cubic(
    p0: PointModel, cp1: PointModel, cp2: PointModel, p3: PointModel, steps: int
) -> List[Tuple[float, float]]:
    pts: List[Tuple[float, float]] = []
    for i in range(1, steps + 1):
        t = i / steps
        mt = 1.0 - t
        mt2 = mt * mt
        t2 = t * t
        pts.append(
            (
                mt2 * mt * p0.x + 3.0 * mt2 * t * cp1.x + 3.0 * mt * t2 * cp2.x + t2 * t * p3.x,
                mt2 * mt * p0.y + 3.0 * mt2 * t * cp1.y + 3.0 * mt * t2 * cp2.y + t2 * t * p3.y,
            )
        )
    return pts


def export_dxf_bytes(result: VectorizeResponse, curve_subdivisions: int = 10) -> bytes:
    """Generates AutoCAD R2000 ASCII DXF with color-separated layers and closed LWPOLYLINE contours."""
    h = float(result.height)
    lines: List[str] = [
        "0", "SECTION", "2", "HEADER",
        "9", "$ACADVER", "1", "AC1015",
        "9", "$INSUNITS", "70", "4",
        "0", "ENDSEC",
        "0", "SECTION", "2", "TABLES",
        "0", "TABLE", "2", "LAYER",
        "70", str(len(result.layers)),
    ]

    for idx, layer in enumerate(result.layers):
        layer_name = f"COLOR_{idx + 1}_{layer.hex.lstrip('#').upper()}"
        r, g, b = hex_to_rgb(layer.hex)
        true_color = (r << 16) | (g << 8) | b
        lines.extend([
            "0", "LAYER",
            "2", layer_name,
            "70", "0",
            "62", str((idx % 7) + 1),
            "420", str(true_color),
            "6", "CONTINUOUS",
        ])

    lines.extend(["0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"])

    for idx, layer in enumerate(result.layers):
        layer_name = f"COLOR_{idx + 1}_{layer.hex.lstrip('#').upper()}"
        for contour in layer.contours:
            verts: List[Tuple[float, float]] = [(contour.start.x, contour.start.y)]
            cur = contour.start
            for seg in contour.segments:
                if seg.type == "L":
                    verts.append((seg.to.x, seg.to.y))
                    cur = seg.to
                else:
                    chord = math.hypot(seg.to.x - cur.x, seg.to.y - cur.y)
                    steps = max(4, min(20, int(round(chord / 4.0)) or curve_subdivisions))
                    verts.extend(_sample_cubic(cur, seg.cp1, seg.cp2, seg.to, steps))
                    cur = seg.to

            if len(verts) > 2 and math.hypot(verts[-1][0] - verts[0][0], verts[-1][1] - verts[0][1]) < 1e-4:
                verts.pop()
            if len(verts) < 2:
                continue

            lines.extend([
                "0", "LWPOLYLINE",
                "8", layer_name,
                "90", str(len(verts)),
                "70", "1" if contour.closed else "0",
            ])
            for vx, vy in verts:
                lines.extend(["10", f"{vx:.4f}", "20", f"{(h - vy):.4f}"])

    lines.extend(["0", "ENDSEC", "0", "EOF", ""])
    return "\r\n".join(lines).encode("ascii")


def export_vector_pdf_bytes(result: VectorizeResponse, preset: ExportPreset) -> bytes:
    """Generates a genuine resolution-independent Vector PDF 1.4 using native PDF path operators."""
    w = float(result.width)
    h = float(result.height)
    cmds: List[str] = ["q", "1 J 1 j"]

    def pnum(v: float) -> str:
        return f"{round(v, 3):.3f}".rstrip("0").rstrip(".") or "0"

    for layer in result.layers:
        if not layer.contours:
            continue
        r, g, b = hex_to_rgb(layer.hex)
        rgb = f"{r / 255.0:.4f} {g / 255.0:.4f} {b / 255.0:.4f}"
        if preset == "cutting":
            cmds.append(f"{rgb} RG 0.6 w")
        else:
            cmds.append(f"{rgb} rg")
            if preset == "standard":
                cmds.append(f"{rgb} RG 0.25 w")

        for contour in layer.contours:
            if not contour.segments:
                continue
            cmds.append(f"{pnum(contour.start.x)} {pnum(h - contour.start.y)} m")
            for seg in contour.segments:
                if seg.type == "L":
                    cmds.append(f"{pnum(seg.to.x)} {pnum(h - seg.to.y)} l")
                else:
                    cmds.append(
                        f"{pnum(seg.cp1.x)} {pnum(h - seg.cp1.y)} "
                        f"{pnum(seg.cp2.x)} {pnum(h - seg.cp2.y)} "
                        f"{pnum(seg.to.x)} {pnum(h - seg.to.y)} c"
                    )
            if contour.closed:
                cmds.append("h")

        if preset == "cutting":
            cmds.append("S")
        elif preset == "standard":
            cmds.append("B*")
        else:
            cmds.append("f*")

    cmds.append("Q")
    stream_bytes = "\n".join(cmds).encode("ascii")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {pnum(w)} {pnum(h)}] /Contents 4 0 R /Resources << >> >>\nendobj\n".encode("ascii"),
        b"4 0 obj\n<< /Length " + str(len(stream_bytes)).encode("ascii") + b" >>\nstream\n" + stream_bytes + b"\nendstream\nendobj\n",
    ]

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(buf))
        buf.extend(obj)

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for i in range(1, len(objects) + 1):
        buf.extend(f"{offsets[i]:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF".encode("ascii")
    )
    return bytes(buf)


def export_eps_bytes(result: VectorizeResponse, preset: ExportPreset) -> bytes:
    """Generates a standards-compliant Encapsulated PostScript (EPSF-3.0) vector file
    using native PostScript path operators (moveto, lineto, curveto, eofill, stroke)."""
    w = int(round(result.width))
    h = int(round(result.height))
    hf = float(result.height)

    def pnum(v: float) -> str:
        return f"{round(v, 3):.3f}".rstrip("0").rstrip(".") or "0"

    lines: List[str] = [
        "%!PS-Adobe-3.0 EPSF-3.0",
        f"%%BoundingBox: 0 0 {w} {h}",
        f"%%HiResBoundingBox: 0.0 0.0 {pnum(float(result.width))} {pnum(hf)}",
        "%%Creator: VectorCraft FastAPI Engine",
        "%%LanguageLevel: 2",
        "%%EndComments",
        "gsave",
        "1 setlinecap",
        "1 setlinejoin",
    ]

    for layer in result.layers:
        if not layer.contours:
            continue
        r, g, b = hex_to_rgb(layer.hex)
        lines.append(f"{r / 255.0:.4f} {g / 255.0:.4f} {b / 255.0:.4f} setrgbcolor")
        lines.append("newpath")
        for contour in layer.contours:
            if not contour.segments:
                continue
            lines.append(f"{pnum(contour.start.x)} {pnum(hf - contour.start.y)} moveto")
            for seg in contour.segments:
                if seg.type == "L":
                    lines.append(f"{pnum(seg.to.x)} {pnum(hf - seg.to.y)} lineto")
                else:
                    lines.append(
                        f"{pnum(seg.cp1.x)} {pnum(hf - seg.cp1.y)} "
                        f"{pnum(seg.cp2.x)} {pnum(hf - seg.cp2.y)} "
                        f"{pnum(seg.to.x)} {pnum(hf - seg.to.y)} curveto"
                    )
            if contour.closed:
                lines.append("closepath")

        if preset == "cutting":
            lines.append("0.6 setlinewidth stroke")
        elif preset == "standard":
            lines.append("gsave eofill grestore 0.25 setlinewidth stroke")
        else:
            lines.append("eofill")

    lines.extend(["grestore", "showpage", "%%EOF", ""])
    return "\n".join(lines).encode("ascii")


def export_clean_png_bytes(
    result: VectorizeResponse,
    scale_factor: int = 2,
    preset: ExportPreset = "standard",
    bg_hex: Optional[str] = None,
) -> bytes:
    """Renders vector paths cleanly via 2x supersampled Pillow rasterization with exact even-odd hole masking."""
    scale_factor = max(1, min(6, int(scale_factor)))
    out_w = max(1, int(round(result.width * scale_factor)))
    out_h = max(1, int(round(result.height * scale_factor)))
    ss = 2 if max(out_w, out_h) <= 1600 else 1
    ren_w = out_w * ss
    ren_h = out_h * ss
    mult = float(scale_factor * ss)

    bg_rgba = (*hex_to_rgb(bg_hex), 255) if bg_hex else (0, 0, 0, 0)
    canvas = np.zeros((ren_h, ren_w, 4), dtype=np.uint8)
    canvas[:, :] = bg_rgba

    if preset == "cutting":
        pil_img = Image.fromarray(canvas, mode="RGBA")
        draw = ImageDraw.Draw(pil_img)
        stroke_w = max(1, int(round(0.8 * mult)))
        for layer in result.layers:
            r, g, b = hex_to_rgb(layer.hex)
            for contour in layer.contours:
                pts = [(contour.start.x * mult, contour.start.y * mult)]
                cur = contour.start
                for seg in contour.segments:
                    if seg.type == "L":
                        pts.append((seg.to.x * mult, seg.to.y * mult))
                        cur = seg.to
                    else:
                        chord = math.hypot(seg.to.x - cur.x, seg.to.y - cur.y)
                        steps = max(4, min(20, int(round(chord / 3.0)) or 8))
                        for px, py in _sample_cubic(cur, seg.cp1, seg.cp2, seg.to, steps):
                            pts.append((px * mult, py * mult))
                        cur = seg.to
                if len(pts) >= 2:
                    if contour.closed:
                        pts.append(pts[0])
                    draw.line(pts, fill=(r, g, b, 255), width=stroke_w, joint="curve")
        if ss > 1:
            pil_img = pil_img.resize((out_w, out_h), Image.Resampling.LANCZOS)
        out = BytesIO()
        pil_img.save(out, format="PNG", optimize=True)
        return out.getvalue()

    for layer in result.layers:
        r, g, b = hex_to_rgb(layer.hex)
        layer_mask = np.zeros((ren_h, ren_w), dtype=np.uint8)
        for contour in layer.contours:
            pts: List[Tuple[float, float]] = [(contour.start.x * mult, contour.start.y * mult)]
            cur = contour.start
            for seg in contour.segments:
                if seg.type == "L":
                    pts.append((seg.to.x * mult, seg.to.y * mult))
                    cur = seg.to
                else:
                    chord = math.hypot(seg.to.x - cur.x, seg.to.y - cur.y)
                    steps = max(4, min(20, int(round(chord / 3.0)) or 8))
                    for px, py in _sample_cubic(cur, seg.cp1, seg.cp2, seg.to, steps):
                        pts.append((px * mult, py * mult))
                    cur = seg.to
            if len(pts) < 3:
                continue
            tmp = Image.new("L", (ren_w, ren_h), 0)
            ImageDraw.Draw(tmp).polygon(pts, fill=1)
            layer_mask ^= np.asarray(tmp, dtype=np.uint8)

        filled = layer_mask != 0
        canvas[filled, 0] = r
        canvas[filled, 1] = g
        canvas[filled, 2] = b
        canvas[filled, 3] = 255

    pil_img = Image.fromarray(canvas, mode="RGBA")
    if ss > 1:
        pil_img = pil_img.resize((out_w, out_h), Image.Resampling.LANCZOS)

    out = BytesIO()
    pil_img.save(out, format="PNG", optimize=True)
    return out.getvalue()
