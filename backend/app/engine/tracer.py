from __future__ import annotations

import math
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

import numpy as np

from app.engine.quantize import QuantizedGrid
from app.schemas import (
    CubicSegmentModel,
    LineSegmentModel,
    PaletteColorModel,
    PaletteOverrideModel,
    PointModel,
    VectorContourModel,
    VectorizeOptionsModel,
    VectorizeResponse,
    VectorLayerModel,
    VectorStatsModel,
)

Pt = Tuple[float, float]
Seg = Tuple  # ("L", (x, y)) or ("C", (c1x, c1y), (c2x, c2y), (x, y))


def _dist(a: Pt, b: Pt) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _dist_sq(a: Pt, b: Pt) -> float:
    dx = a[0] - b[0]
    dy = a[1] - b[1]
    return dx * dx + dy * dy


def _norm(x: float, y: float) -> Pt:
    length = math.hypot(x, y)
    if length < 1e-9:
        return (1.0, 0.0)
    return (x / length, y / length)


def _fmt(n: float) -> str:
    r = round(n, 2)
    if r == int(r):
        return str(int(r))
    return f"{r:.2f}".rstrip("0").rstrip(".")


def _smooth_staircase(
    raw: List[Pt], closed: bool, iterations: int, max_disp: float
) -> List[Pt]:
    n = len(raw)
    if iterations <= 0 or n < 3:
        return list(raw)
    cur = list(raw)
    for _ in range(iterations):
        nxt: List[Pt] = [cur[0]] * n
        for i in range(n):
            if not closed and (i == 0 or i == n - 1):
                nxt[i] = cur[i]
                continue
            pr = cur[(i - 1) % n]
            cu = cur[i]
            su = cur[(i + 1) % n]
            nx = 0.25 * pr[0] + 0.5 * cu[0] + 0.25 * su[0]
            ny = 0.25 * pr[1] + 0.5 * cu[1] + 0.25 * su[1]
            ox, oy = raw[i]
            dx = nx - ox
            dy = ny - oy
            d = math.hypot(dx, dy)
            if d > max_disp:
                nx = ox + (dx / d) * max_disp
                ny = oy + (dy / d) * max_disp
            nxt[i] = (nx, ny)
        cur = nxt
    return cur


def _rdp_open(pts: List[Pt], eps: float) -> List[Pt]:
    n = len(pts)
    if n <= 2 or eps <= 0.0:
        return pts
    eps_sq = eps * eps
    keep = bytearray(n)
    keep[0] = 1
    keep[n - 1] = 1
    stack = [(0, n - 1)]

    while stack:
        first, last = stack.pop()
        if last - first <= 1:
            continue
        ax, ay = pts[first]
        bx, by = pts[last]
        abx = bx - ax
        aby = by - ay
        ab_len_sq = abx * abx + aby * aby

        max_d = -1.0
        max_idx = -1
        for i in range(first + 1, last):
            px, py = pts[i]
            if ab_len_sq < 1e-12:
                d_sq = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = ((px - ax) * abx + (py - ay) * aby) / ab_len_sq
                if t < 0.0:
                    t = 0.0
                elif t > 1.0:
                    t = 1.0
                dx = px - (ax + t * abx)
                dy = py - (ay + t * aby)
                d_sq = dx * dx + dy * dy
            if d_sq > max_d:
                max_d = d_sq
                max_idx = i

        if max_d > eps_sq and max_idx != -1:
            keep[max_idx] = 1
            stack.append((first, max_idx))
            stack.append((max_idx, last))

    return [pts[i] for i in range(n) if keep[i]]


def _eval_cubic(p0: Pt, c1: Pt, c2: Pt, p3: Pt, t: float) -> Pt:
    mt = 1.0 - t
    mt2 = mt * mt
    t2 = t * t
    a = mt2 * mt
    b = 3.0 * mt2 * t
    c = 3.0 * mt * t2
    d = t2 * t
    return (
        a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0],
        a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1],
    )


def _generate_bezier(
    pts: List[Pt], first: int, last: int, u: List[float], t1: Pt, t2: Pt
) -> Tuple[Pt, Pt, Pt, Pt]:
    p0 = pts[first]
    p3 = pts[last]
    n = last - first + 1
    c00 = c01 = c11 = x0 = x1 = 0.0
    t1x, t1y = t1
    t2x, t2y = t2
    p0x, p0y = p0
    p3x, p3y = p3

    for i in range(n):
        t = u[i]
        mt = 1.0 - t
        b0 = mt * mt * mt
        b1 = 3.0 * mt * mt * t
        b2 = 3.0 * mt * t * t
        b3 = t * t * t

        a1x = t1x * b1
        a1y = t1y * b1
        a2x = t2x * b2
        a2y = t2y * b2

        c00 += a1x * a1x + a1y * a1y
        c01 += a1x * a2x + a1y * a2y
        c11 += a2x * a2x + a2y * a2y

        px, py = pts[first + i]
        tx = px - (p0x * (b0 + b1) + p3x * (b2 + b3))
        ty = py - (p0y * (b0 + b1) + p3y * (b2 + b3))

        x0 += a1x * tx + a1y * ty
        x1 += a2x * tx + a2y * ty

    det = c00 * c11 - c01 * c01
    if abs(det) < 1e-9:
        alpha_l = alpha_r = 0.0
    else:
        alpha_l = (x0 * c11 - x1 * c01) / det
        alpha_r = (c00 * x1 - c01 * x0) / det

    seg_len = _dist(p0, p3)
    eps = 1e-6 * seg_len
    if alpha_l < eps or alpha_r < eps or alpha_l > seg_len * 1.4 or alpha_r > seg_len * 1.4:
        d3 = seg_len / 3.0
        return (p0, (p0x + t1x * d3, p0y + t1y * d3), (p3x + t2x * d3, p3y + t2y * d3), p3)

    return (
        p0,
        (p0x + t1x * alpha_l, p0y + t1y * alpha_l),
        (p3x + t2x * alpha_r, p3y + t2y * alpha_r),
        p3,
    )


def _reparameterize(
    pts: List[Pt], first: int, last: int, u: List[float], bez: Tuple[Pt, Pt, Pt, Pt]
) -> List[float]:
    n = last - first + 1
    p0, c1, c2, p3 = bez
    u_prime = [0.0] * n
    u_prime[n - 1] = 1.0
    for i in range(1, n - 1):
        t = u[i]
        mt = 1.0 - t
        q = _eval_cubic(p0, c1, c2, p3, t)
        q1x = 3.0 * mt * mt * (c1[0] - p0[0]) + 6.0 * mt * t * (c2[0] - c1[0]) + 3.0 * t * t * (p3[0] - c2[0])
        q1y = 3.0 * mt * mt * (c1[1] - p0[1]) + 6.0 * mt * t * (c2[1] - c1[1]) + 3.0 * t * t * (p3[1] - c2[1])
        q2x = 6.0 * mt * (c2[0] - 2.0 * c1[0] + p0[0]) + 6.0 * t * (p3[0] - 2.0 * c2[0] + c1[0])
        q2y = 6.0 * mt * (c2[1] - 2.0 * c1[1] + p0[1]) + 6.0 * t * (p3[1] - 2.0 * c2[1] + c1[1])
        dx = q[0] - pts[first + i][0]
        dy = q[1] - pts[first + i][1]
        num = dx * q1x + dy * q1y
        den = q1x * q1x + q1y * q1y + dx * q2x + dy * q2y
        nxt_u = t if abs(den) < 1e-9 else (t - num / den)
        u_prime[i] = 0.0 if nxt_u < 0.0 else (1.0 if nxt_u > 1.0 else nxt_u)
    return u_prime


def _max_error(
    pts: List[Pt], first: int, last: int, bez: Tuple[Pt, Pt, Pt, Pt], u: List[float]
) -> Tuple[float, int]:
    max_d = 0.0
    split = (last - first + 1) // 2 + first
    p0, c1, c2, p3 = bez
    for i in range(first + 1, last):
        p = _eval_cubic(p0, c1, c2, p3, u[i - first])
        d = _dist_sq(p, pts[i])
        if d >= max_d:
            max_d = d
            split = i
    return max_d, split


def _fit_cubic_recursive(
    pts: List[Pt],
    first: int,
    last: int,
    t1: Pt,
    t2: Pt,
    err_sq: float,
    out: List[Seg],
    depth: int,
) -> None:
    n = last - first + 1
    if n == 2:
        out.append(("L", pts[last]))
        return

    ax, ay = pts[first]
    bx, by = pts[last]
    abx = bx - ax
    aby = by - ay
    ab_len_sq = abx * abx + aby * aby
    if ab_len_sq > 1e-9:
        max_line = 0.0
        for i in range(first + 1, last):
            px, py = pts[i]
            t = ((px - ax) * abx + (py - ay) * aby) / ab_len_sq
            if t < 0.0:
                t = 0.0
            elif t > 1.0:
                t = 1.0
            d = (px - (ax + t * abx)) ** 2 + (py - (ay + t * aby)) ** 2
            if d > max_line:
                max_line = d
        if max_line <= err_sq * 0.45:
            out.append(("L", pts[last]))
            return

    u = [0.0] * n
    for i in range(1, n):
        u[i] = u[i - 1] + _dist(pts[first + i], pts[first + i - 1])
    tot = u[n - 1]
    if tot > 1e-9:
        for i in range(1, n):
            u[i] /= tot
    u[n - 1] = 1.0

    bez = _generate_bezier(pts, first, last, u, t1, t2)
    max_d, split = _max_error(pts, first, last, bez, u)
    if max_d <= err_sq or depth >= 10:
        out.append(("C", bez[1], bez[2], bez[3]))
        return

    if max_d < err_sq * 4.0:
        for _ in range(3):
            u = _reparameterize(pts, first, last, u, bez)
            bez = _generate_bezier(pts, first, last, u, t1, t2)
            max_d, split = _max_error(pts, first, last, bez, u)
            if max_d <= err_sq:
                out.append(("C", bez[1], bez[2], bez[3]))
                return

    safe_split = max(first + 1, min(last - 1, split))
    tc = _norm(
        (pts[safe_split - 1][0] - pts[safe_split + 1][0]) * 0.5,
        (pts[safe_split - 1][1] - pts[safe_split + 1][1]) * 0.5,
    )
    _fit_cubic_recursive(pts, first, safe_split, t1, tc, err_sq, out, depth + 1)
    _fit_cubic_recursive(pts, safe_split, last, (-tc[0], -tc[1]), t2, err_sq, out, depth + 1)


def _fit_chain(
    raw: List[Pt], closed: bool, opts: VectorizeOptionsModel
) -> Tuple[Pt, List[Seg]]:
    sf = opts.smoothing / 100.0
    pf = opts.pathPrecision / 100.0
    cf = opts.cornerSharpness / 100.0

    faired = _smooth_staircase(raw, closed, round(1 + sf * 4), 0.22 + sf * 0.26)
    rdp_eps = 0.32 + (1.0 - pf) * 1.45 + sf * 0.35
    bez_err = 0.45 + (1.0 - pf) * 1.85 + sf * 0.65
    bez_err_sq = bez_err * bez_err
    corner_cos = math.cos(math.radians(132.0 - cf * 96.0))
    all_straight = opts.cornerSharpness >= 98

    def fit_span(span: List[Pt], out: List[Seg]) -> None:
        m = len(span)
        if m < 2:
            return
        if m == 2 or all_straight:
            for i in range(1, m):
                out.append(("L", span[i]))
            return
        t1 = _norm(span[1][0] - span[0][0], span[1][1] - span[0][1])
        t2 = _norm(span[m - 2][0] - span[m - 1][0], span[m - 2][1] - span[m - 1][1])
        _fit_cubic_recursive(span, 0, m - 1, t1, t2, bez_err_sq, out, 0)

    if closed:
        n = len(faired)
        if n < 3:
            return faired[0], []
        best_start = 0
        best_score = -1e9
        for i in range(n):
            pr = faired[(i - 1) % n]
            cu = faired[i]
            nx = faired[(i + 1) % n]
            u = _norm(cu[0] - pr[0], cu[1] - pr[1])
            v = _norm(nx[0] - cu[0], nx[1] - cu[1])
            turn = 1.0 - (u[0] * v[0] + u[1] * v[1])
            if turn > best_score:
                best_score = turn
                best_start = i

        rot = [faired[(best_start + i) % n] for i in range(n)]
        rot.append(rot[0])
        mid = n // 2
        simplified = _rdp_open(rot[: mid + 1], rdp_eps) + _rdp_open(rot[mid:], rdp_eps)[1:]
        m = len(simplified) - 1
        if m < 3:
            return simplified[0], [("L", p) for p in simplified[1:]]

        corners: List[int] = []
        for i in range(m):
            pr = simplified[(i - 1) % m]
            cu = simplified[i]
            nx = simplified[(i + 1) % m]
            u = _norm(cu[0] - pr[0], cu[1] - pr[1])
            v = _norm(nx[0] - cu[0], nx[1] - cu[1])
            if (u[0] * v[0] + u[1] * v[1]) < corner_cos:
                corners.append(i)

        segments: List[Seg] = []
        if not corners and not all_straight:
            half = m // 2
            span_a = simplified[: half + 1]
            span_b = simplified[half:]
            tan0 = _norm(simplified[1][0] - simplified[m - 1][0], simplified[1][1] - simplified[m - 1][1])
            tan_h = _norm(simplified[half + 1][0] - simplified[half - 1][0], simplified[half + 1][1] - simplified[half - 1][1])
            _fit_cubic_recursive(span_a, 0, len(span_a) - 1, tan0, (-tan_h[0], -tan_h[1]), bez_err_sq, segments, 0)
            _fit_cubic_recursive(span_b, 0, len(span_b) - 1, tan_h, (-tan0[0], -tan0[1]), bez_err_sq, segments, 0)
            return simplified[0], segments

        if not corners:
            corners.append(0)
        nc = len(corners)
        for c in range(nc):
            a_idx = corners[c]
            b_idx = corners[(c + 1) % nc]
            span = [simplified[a_idx]]
            idx = a_idx
            while True:
                idx = (idx + 1) % m
                span.append(simplified[idx])
                if idx == b_idx:
                    break
            fit_span(span, segments)
        return simplified[corners[0]], segments

    simplified = _rdp_open(faired, rdp_eps)
    m = len(simplified)
    if m <= 2:
        return simplified[0], ([("L", simplified[1])] if m == 2 else [])
    corner_indices = [0]
    for i in range(1, m - 1):
        u = _norm(simplified[i][0] - simplified[i - 1][0], simplified[i][1] - simplified[i - 1][1])
        v = _norm(simplified[i + 1][0] - simplified[i][0], simplified[i + 1][1] - simplified[i][1])
        if (u[0] * v[0] + u[1] * v[1]) < corner_cos:
            corner_indices.append(i)
    corner_indices.append(m - 1)
    segments = []
    for c in range(len(corner_indices) - 1):
        fit_span(simplified[corner_indices[c] : corner_indices[c + 1] + 1], segments)
    return simplified[0], segments


def _reverse_fitted(start: Pt, segments: List[Seg]) -> Tuple[Pt, List[Seg]]:
    if not segments:
        return start, []
    before: List[Pt] = [start]
    for i in range(len(segments) - 1):
        seg = segments[i]
        before.append(seg[1] if seg[0] == "L" else seg[3])
    last_seg = segments[-1]
    new_start = last_seg[1] if last_seg[0] == "L" else last_seg[3]
    rev: List[Seg] = []
    for i in range(len(segments) - 1, -1, -1):
        seg = segments[i]
        tgt = before[i]
        if seg[0] == "L":
            rev.append(("L", tgt))
        else:
            rev.append(("C", seg[2], seg[1], tgt))
    return new_start, rev


def _contours_to_path_data(contours: List[Tuple[Pt, List[Seg]]]) -> str:
    parts: List[str] = []
    for start, segs in contours:
        if not segs:
            continue
        parts.append(f"M{_fmt(start[0])} {_fmt(start[1])}")
        for s in segs:
            if s[0] == "L":
                parts.append(f"L{_fmt(s[1][0])} {_fmt(s[1][1])}")
            else:
                parts.append(
                    f"C{_fmt(s[1][0])} {_fmt(s[1][1])} {_fmt(s[2][0])} {_fmt(s[2][1])} {_fmt(s[3][0])} {_fmt(s[3][1])}"
                )
        parts.append("Z")
    return " ".join(parts)


@dataclass
class _RawChain:
    points: List[Pt]
    closed: bool
    start_vert: int
    end_vert: int
    start_dir: int
    end_dir: int
    label_pos: int
    label_neg: int


@dataclass
class _OrientedEdge:
    chain_idx: int
    forward: bool
    from_vert: int
    to_vert: int
    out_dir: int
    in_dir: int
    used: bool = False


def trace_quantized_grid(
    job_id: str,
    grid: QuantizedGrid,
    overrides: Dict[int, PaletteOverrideModel],
    options: VectorizeOptionsModel,
    quantize_ms: float = 0.0,
) -> VectorizeResponse:
    from app.engine.exporters import build_svg_string

    t0 = time.perf_counter()
    w = grid.width
    h = grid.height

    def resolve_target(cid: int) -> int:
        cur = cid
        for _ in range(16):
            ov = overrides.get(cur)
            if ov is not None and ov.mergedInto is not None and ov.mergedInto != cur:
                cur = ov.mergedInto
            else:
                break
        return cur

    active_colors: Dict[int, Tuple[str, str, bool]] = {}
    for p in grid.palette:
        ov = overrides.get(p.id)
        if ov is not None and (ov.mergedInto is not None or ov.hidden):
            continue
        if options.removeBackground and options.bgMode == "color" and p.id == grid.detected_bg_id:
            continue
        active_colors[p.id] = (
            ov.hex if (ov is not None and ov.hex) else p.hex,
            p.hex,
            p.id == grid.detected_bg_id,
        )

    # Vectorized effective label grid mapping
    max_id = len(grid.palette)
    lut = np.full(max_id + 1, -1, dtype=np.int16)
    for cid in range(max_id):
        resolved = resolve_target(cid)
        lut[cid] = resolved if resolved in active_colors else -1

    eff = np.full((h, w), -1, dtype=np.int16)
    valid_mask = grid.labels >= 0
    if options.removeBackground and options.bgMode == "flood":
        valid_mask = valid_mask & (grid.bg_flood_mask == 0)
    eff[valid_mask] = lut[grid.labels[valid_mask]]

    # Padded grid (H+2, W+2) with -1 border for vectorized crack discovery
    pad = np.full((h + 2, w + 2), -1, dtype=np.int16)
    pad[1 : h + 1, 1 : w + 1] = eff

    # Horizontal cracks: y in [0..h], x in [0..w-1]
    above = pad[0 : h + 1, 1 : w + 1]
    below = pad[1 : h + 2, 1 : w + 1]
    hy, hx = np.nonzero(above != below)

    # Vertical cracks: y in [0..h-1], x in [0..w]
    left = pad[1 : h + 1, 0 : w + 1]
    right = pad[1 : h + 1, 1 : w + 2]
    vy, vx = np.nonzero(left != right)

    v_stride = w + 1
    num_verts = (w + 1) * (h + 1)

    h_u = (hy * v_stride + hx).astype(np.int32)
    h_v = (h_u + 1).astype(np.int32)
    h_lp = below[hy, hx].astype(np.int16)
    h_ln = above[hy, hx].astype(np.int16)

    v_u = (vy * v_stride + vx).astype(np.int32)
    v_v = (v_u + v_stride).astype(np.int32)
    v_lp = left[vy, vx].astype(np.int16)
    v_ln = right[vy, vx].astype(np.int16)

    edge_u = np.concatenate([h_u, v_u]).tolist()
    edge_v = np.concatenate([h_v, v_v]).tolist()
    edge_lp = np.concatenate([h_lp, v_lp]).tolist()
    edge_ln = np.concatenate([h_ln, v_ln]).tolist()
    num_edges = len(edge_u)

    vert_deg = [0] * num_verts
    vert_edges: List[List[int]] = [[] for _ in range(num_verts)]
    for e_idx in range(num_edges):
        u = edge_u[e_idx]
        v = edge_v[e_idx]
        vert_edges[u].append(e_idx)
        vert_edges[v].append(e_idx)
        vert_deg[u] += 1
        vert_deg[v] += 1

    edge_visited = bytearray(num_edges)
    chains: List[_RawChain] = []

    def step_dir(fv: int, tv: int) -> int:
        diff = tv - fv
        if diff == 1:
            return 0
        if diff == v_stride:
            return 1
        if diff == -1:
            return 2
        return 3

    def trace_from(start_vert: int, first_edge: int, is_closed: bool) -> None:
        pts: List[Pt] = [(float(start_vert % v_stride), float(start_vert // v_stride))]
        cur_vert = start_vert
        cur_edge = first_edge
        u0 = edge_u[cur_edge]
        v0 = edge_v[cur_edge]
        fwd0 = u0 == cur_vert
        l_pos = edge_lp[cur_edge] if fwd0 else edge_ln[cur_edge]
        l_neg = edge_ln[cur_edge] if fwd0 else edge_lp[cur_edge]
        next_vert = v0 if fwd0 else u0
        s_dir = step_dir(cur_vert, next_vert)
        l_dir = s_dir

        edge_visited[cur_edge] = 1
        pts.append((float(next_vert % v_stride), float(next_vert // v_stride)))
        cur_vert = next_vert

        while True:
            if is_closed:
                if cur_vert == start_vert:
                    break
            else:
                if vert_deg[cur_vert] != 2:
                    break

            inc = vert_edges[cur_vert]
            next_edge = inc[1] if inc[0] == cur_edge else inc[0]
            if edge_visited[next_edge]:
                break

            edge_visited[next_edge] = 1
            nu = edge_u[next_edge]
            nv = edge_v[next_edge]
            next_vert = nv if nu == cur_vert else nu
            l_dir = step_dir(cur_vert, next_vert)
            cur_edge = next_edge
            cur_vert = next_vert
            if not (is_closed and cur_vert == start_vert):
                pts.append((float(cur_vert % v_stride), float(cur_vert // v_stride)))

        chains.append(
            _RawChain(
                points=pts,
                closed=is_closed,
                start_vert=start_vert,
                end_vert=cur_vert,
                start_dir=s_dir,
                end_dir=l_dir,
                label_pos=l_pos,
                label_neg=l_neg,
            )
        )

    for v_id in range(num_verts):
        deg = vert_deg[v_id]
        if deg == 0 or deg == 2:
            continue
        for e_idx in vert_edges[v_id]:
            if not edge_visited[e_idx]:
                trace_from(v_id, e_idx, False)

    for e_idx in range(num_edges):
        if not edge_visited[e_idx]:
            trace_from(edge_u[e_idx], e_idx, True)

    fitted = [_fit_chain(ch.points, ch.closed, options) for ch in chains]

    contours_by_label: Dict[int, List[Tuple[Pt, List[Seg]]]] = {}
    open_by_label: Dict[int, Dict[int, List[_OrientedEdge]]] = {}

    def push_contour(lbl: int, item: Tuple[Pt, List[Seg]]) -> None:
        contours_by_label.setdefault(lbl, []).append(item)

    def push_open(lbl: int, oe: _OrientedEdge) -> None:
        open_by_label.setdefault(lbl, {}).setdefault(oe.from_vert, []).append(oe)

    for c_idx, ch in enumerate(chains):
        fit = fitted[c_idx]
        if ch.closed:
            if ch.label_pos in active_colors:
                push_contour(ch.label_pos, fit)
            if ch.label_neg in active_colors:
                push_contour(ch.label_neg, _reverse_fitted(fit[0], fit[1]))
        else:
            if ch.label_pos in active_colors:
                push_open(
                    ch.label_pos,
                    _OrientedEdge(c_idx, True, ch.start_vert, ch.end_vert, ch.start_dir, ch.end_dir),
                )
            if ch.label_neg in active_colors:
                push_open(
                    ch.label_neg,
                    _OrientedEdge(
                        c_idx,
                        False,
                        ch.end_vert,
                        ch.start_vert,
                        (ch.end_dir + 2) % 4,
                        (ch.start_dir + 2) % 4,
                    ),
                )

    for lbl, v_map in open_by_label.items():
        for edge_list in v_map.values():
            for start_edge in edge_list:
                if start_edge.used:
                    continue
                cycle_segs: List[Seg] = []
                cycle_start: Optional[Pt] = None
                cur: Optional[_OrientedEdge] = start_edge
                safety = 0
                while cur is not None and not cur.used and safety < 200000:
                    safety += 1
                    cur.used = True
                    fit = fitted[cur.chain_idx]
                    ori = fit if cur.forward else _reverse_fitted(fit[0], fit[1])
                    if cycle_start is None:
                        cycle_start = ori[0]
                    cycle_segs.extend(ori[1])

                    cands = v_map.get(cur.to_vert, [])
                    if cur.to_vert == start_edge.from_vert:
                        if not any(not c.used for c in cands) or start_edge.out_dir == (cur.in_dir + 1) % 4:
                            break

                    prefs = (
                        (cur.in_dir + 1) % 4,
                        cur.in_dir,
                        (cur.in_dir + 3) % 4,
                        (cur.in_dir + 2) % 4,
                    )
                    nxt: Optional[_OrientedEdge] = None
                    for pd in prefs:
                        for cand in cands:
                            if not cand.used and cand.out_dir == pd:
                                nxt = cand
                                break
                        if nxt is not None:
                            break
                    cur = nxt

                if cycle_start is not None and cycle_segs:
                    push_contour(lbl, (cycle_start, cycle_segs))

    layers: List[VectorLayerModel] = []
    total_shapes = 0
    total_anchors = 0
    total_segments = 0

    for cid, (hex_col, orig_hex, is_bg) in active_colors.items():
        raw_contours = contours_by_label.get(cid)
        if not raw_contours:
            continue
        contour_models: List[VectorContourModel] = []
        seg_count = 0
        for st, segs in raw_contours:
            if not segs:
                continue
            seg_models = [
                LineSegmentModel(type="L", to=PointModel(x=round(s[1][0], 2), y=round(s[1][1], 2)))
                if s[0] == "L"
                else CubicSegmentModel(
                    type="C",
                    cp1=PointModel(x=round(s[1][0], 2), y=round(s[1][1], 2)),
                    cp2=PointModel(x=round(s[2][0], 2), y=round(s[2][1], 2)),
                    to=PointModel(x=round(s[3][0], 2), y=round(s[3][1], 2)),
                )
                for s in segs
            ]
            contour_models.append(
                VectorContourModel(
                    start=PointModel(x=round(st[0], 2), y=round(st[1], 2)),
                    segments=seg_models,
                    closed=True,
                )
            )
            seg_count += len(seg_models)

        if not contour_models:
            continue
        total_shapes += len(contour_models)
        total_anchors += seg_count
        total_segments += seg_count

        layers.append(
            VectorLayerModel(
                colorId=cid,
                hex=hex_col,
                originalHex=orig_hex,
                isBackground=is_bg,
                contours=contour_models,
                pathData=_contours_to_path_data(raw_contours),
                anchorCount=seg_count,
                segmentCount=seg_count,
            )
        )

    layers.sort(key=lambda layer: (0 if layer.isBackground else 1, layer.colorId))
    svg_str = build_svg_string(
        w, h, layers, options.preset, options.antiGapStroke, pretty=False
    )
    duration_ms = int(round(quantize_ms + (time.perf_counter() - t0) * 1000.0))

    palette_models = [
        PaletteColorModel(
            id=p.id,
            r=p.r,
            g=p.g,
            b=p.b,
            hex=p.hex,
            pixelCount=p.pixel_count,
            percentage=round(p.percentage, 2),
            isBackground=p.is_background,
        )
        for p in grid.palette
    ]

    return VectorizeResponse(
        jobId=job_id,
        width=w,
        height=h,
        originalWidth=grid.original_width,
        originalHeight=grid.original_height,
        palette=palette_models,
        detectedBgId=grid.detected_bg_id,
        layers=layers,
        stats=VectorStatsModel(
            shapes=total_shapes,
            anchors=total_anchors,
            segments=total_segments,
            colors=len(layers),
            durationMs=duration_ms,
            svgBytes=len(svg_str.encode("utf-8")),
        ),
        svgString=svg_str,
    )
