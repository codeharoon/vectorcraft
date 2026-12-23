from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from typing import List, Tuple

import numpy as np
from PIL import Image
from scipy import ndimage


def rgb_to_hex(r: int, g: int, b: int) -> str:
    return f"#{max(0, min(255, int(r))):02x}{max(0, min(255, int(g))):02x}{max(0, min(255, int(b))):02x}"


def hex_to_rgb(hex_color: str) -> Tuple[int, int, int]:
    clean = hex_color.strip().lstrip("#")
    if len(clean) == 3:
        clean = "".join(c * 2 for c in clean)
    val = int(clean, 16)
    return ((val >> 16) & 255, (val >> 8) & 255, val & 255)


@dataclass
class PaletteEntry:
    id: int
    r: int
    g: int
    b: int
    hex: str
    pixel_count: int
    percentage: float
    is_background: bool


@dataclass
class QuantizedGrid:
    width: int
    height: int
    original_width: int
    original_height: int
    labels: np.ndarray  # int16 (H, W), -1 = transparent
    bg_flood_mask: np.ndarray  # uint8 (H, W), 1 = outer border-connected background
    palette: List[PaletteEntry]
    detected_bg_id: int


def _redmean_dist_sq(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Vectorized perceptual redmean squared distance.
    a: (N, 3) float32/float64, b: (M, 3) or (3,) -> returns (N, M) or (N,)
    """
    if b.ndim == 1:
        r_mean = 0.5 * (a[:, 0] + b[0])
        dr = a[:, 0] - b[0]
        dg = a[:, 1] - b[1]
        db = a[:, 2] - b[2]
    else:
        r_mean = 0.5 * (a[:, None, 0] + b[None, :, 0])
        dr = a[:, None, 0] - b[None, :, 0]
        dg = a[:, None, 1] - b[None, :, 1]
        db = a[:, None, 2] - b[None, :, 2]
    wr = 2.0 + r_mean / 256.0
    wg = 4.0
    wb = 2.0 + (255.0 - r_mean) / 256.0
    return wr * dr * dr + wg * dg * dg + wb * db * db


def _compute_gradient(rgba: np.ndarray) -> np.ndarray:
    """Computes L1 RGB gradient magnitude map (H, W) float32."""
    rgb = rgba[:, :, :3].astype(np.float32)
    alpha = rgba[:, :, 3]
    h, w, _ = rgb.shape
    grad = np.zeros((h, w), dtype=np.float32)
    if h > 2 and w > 2:
        gx = np.abs(rgb[1:-1, 2:, :] - rgb[1:-1, :-2, :]).sum(axis=2)
        gy = np.abs(rgb[2:, 1:-1, :] - rgb[:-2, 1:-1, :]).sum(axis=2)
        grad[1:-1, 1:-1] = gx + gy
    grad[alpha < 128] = 999.0
    return grad


def _detect_optimal_color_count(samples: np.ndarray) -> int:
    """Clusters low-gradient interior RGB samples into 4-bit bins and counts distinct perceptual modes."""
    n = samples.shape[0]
    if n == 0:
        return 2

    q = (samples.astype(np.int32) >> 4)
    keys = (q[:, 0] << 8) | (q[:, 1] << 4) | q[:, 2]
    uniq_keys, inv, counts = np.unique(keys, return_inverse=True, return_counts=True)

    min_count = max(3, int(n * 0.0012))
    keep = counts >= min_count
    if not np.any(keep):
        return 2

    # Compute mean RGB per kept bin
    kept_indices = np.nonzero(keep)[0]
    order = kept_indices[np.argsort(-counts[kept_indices])]

    sum_r = np.bincount(inv, weights=samples[:, 0], minlength=len(uniq_keys))
    sum_g = np.bincount(inv, weights=samples[:, 1], minlength=len(uniq_keys))
    sum_b = np.bincount(inv, weights=samples[:, 2], minlength=len(uniq_keys))

    peaks: List[List[float]] = []  # [r, g, b, count]
    merge_thresh_sq = float(48 * 48 * 3)

    for idx in order:
        cnt = float(counts[idx])
        mr = sum_r[idx] / cnt
        mg = sum_g[idx] / cnt
        mb = sum_b[idx] / cnt
        merged = False
        for p in peaks:
            r_mean = 0.5 * (mr + p[0])
            dr, dg, db = mr - p[0], mg - p[1], mb - p[2]
            d = (2.0 + r_mean / 256.0) * dr * dr + 4.0 * dg * dg + (2.0 + (255.0 - r_mean) / 256.0) * db * db
            if d < merge_thresh_sq:
                tot = p[3] + cnt
                p[0] = (p[0] * p[3] + mr * cnt) / tot
                p[1] = (p[1] * p[3] + mg * cnt) / tot
                p[2] = (p[2] * p[3] + mb * cnt) / tot
                p[3] = tot
                merged = True
                break
        if not merged:
            peaks.append([mr, mg, mb, cnt])
            if len(peaks) >= 16:
                break

    return max(2, min(14, len(peaks)))


def _suppress_edge_halos(labels: np.ndarray, grad: np.ndarray) -> None:
    """Replaces isolated 1px anti-aliasing fringe pixels with their dominant 3x3 neighbor label."""
    h, w = labels.shape
    if h < 3 or w < 3:
        return
    src = labels.copy()
    inner = src[1:-1, 1:-1]
    same4 = (
        (src[1:-1, :-2] == inner).astype(np.int8)
        + (src[1:-1, 2:] == inner).astype(np.int8)
        + (src[:-2, 1:-1] == inner).astype(np.int8)
        + (src[2:, 1:-1] == inner).astype(np.int8)
    )
    candidates = (inner >= 0) & (grad[1:-1, 1:-1] >= 55.0) & (same4 <= 1)
    ys, xs = np.nonzero(candidates)
    for y0, x0 in zip(ys, xs):
        y = int(y0) + 1
        x = int(x0) + 1
        cur = int(src[y, x])
        patch = src[y - 1 : y + 2, x - 1 : x + 2].ravel()
        valid = patch[(patch >= 0) & (patch != cur)]
        if valid.size >= 4:
            vals, cnts = np.unique(valid, return_counts=True)
            best_idx = int(np.argmax(cnts))
            if int(cnts[best_idx]) >= 4:
                labels[y, x] = vals[best_idx]


def _filter_speckles(labels: np.ndarray, min_area: int) -> None:
    """Merges 4-connected pixel components smaller than min_area into their longest-shared neighbor."""
    if min_area <= 1:
        return
    h, w = labels.shape
    structure = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=np.int8)
    unique_labels = np.unique(labels)

    for lbl in unique_labels:
        if lbl < 0:
            continue
        mask = labels == lbl
        comp_map, num_comp = ndimage.label(mask, structure=structure)
        if num_comp == 0:
            continue
        sizes = np.bincount(comp_map.ravel())
        small_ids = np.nonzero((sizes > 0) & (sizes < min_area))[0]
        small_ids = small_ids[small_ids > 0]
        if small_ids.size == 0:
            continue

        slices = ndimage.find_objects(comp_map)
        for cid in small_ids:
            sl = slices[int(cid) - 1]
            if sl is None:
                continue
            y0 = max(0, sl[0].start - 1)
            y1 = min(h, sl[0].stop + 1)
            x0 = max(0, sl[1].start - 1)
            x1 = min(w, sl[1].stop + 1)
            sub_comp = comp_map[y0:y1, x0:x1] == cid
            dilated = ndimage.binary_dilation(sub_comp, structure=structure)
            border = dilated & (~sub_comp)
            sub_labels = labels[y0:y1, x0:x1]
            neighbors = sub_labels[border]
            neighbors = neighbors[(neighbors >= 0) & (neighbors != lbl)]
            if neighbors.size > 0:
                vals, cnts = np.unique(neighbors, return_counts=True)
                best_lbl = vals[int(np.argmax(cnts))]
                sub_labels[sub_comp] = best_lbl


def _build_bg_flood_mask(labels: np.ndarray, bg_id: int) -> np.ndarray:
    """Computes outer border-connected background mask using connected components."""
    h, w = labels.shape
    if bg_id < 0:
        return np.zeros((h, w), dtype=np.uint8)
    bg_pixels = labels == bg_id
    structure = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=np.int8)
    comp_map, num = ndimage.label(bg_pixels, structure=structure)
    if num == 0:
        return np.zeros((h, w), dtype=np.uint8)

    border_ids = np.unique(
        np.concatenate([
            comp_map[0, :],
            comp_map[-1, :],
            comp_map[:, 0],
            comp_map[:, -1],
        ])
    )
    border_ids = border_ids[border_ids > 0]
    if border_ids.size == 0:
        return np.zeros((h, w), dtype=np.uint8)
    return np.isin(comp_map, border_ids).astype(np.uint8)


def quantize_image_bytes(
    image_bytes: bytes,
    requested_colors: int,
    auto_colors: bool,
    speckle_filter: int,
    max_dimension: int,
) -> QuantizedGrid:
    """Loads an image via Pillow, scales cleanly, runs perceptual k-means++,
    suppresses anti-aliasing edge halos and speckles, and detects outer background."""
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGBA")
        orig_w, orig_h = img.size
        scale = min(1.0, float(max_dimension) / float(max(orig_w, orig_h)))
        w = max(16, int(round(orig_w * scale)))
        h = max(16, int(round(orig_h * scale)))
        if w != orig_w or h != orig_h:
            img = img.resize((w, h), Image.Resampling.LANCZOS)
        rgba = np.asarray(img, dtype=np.uint8)

    grad = _compute_gradient(rgba)
    alpha = rgba[:, :, 3]
    rgb = rgba[:, :, :3].astype(np.float32)

    opaque_mask = alpha >= 128
    interior_mask = opaque_mask & (grad < 75.0)
    samples = rgb[interior_mask]
    if samples.shape[0] < 200:
        samples = rgb[opaque_mask]

    if samples.shape[0] > 14000:
        stride = max(1, samples.shape[0] // 14000)
        samples = samples[::stride]

    k = (
        _detect_optimal_color_count(samples)
        if auto_colors
        else max(2, min(32, int(requested_colors)))
    )

    # Deterministic k-means++ in perceptual redmean space
    rng = np.random.default_rng(42197 + k * 31)
    centroids = np.zeros((k, 3), dtype=np.float32)
    n_samples = samples.shape[0]

    if n_samples > 0:
        centroids[0] = samples[int(rng.integers(0, n_samples))]
        min_d = np.full(n_samples, np.inf, dtype=np.float64)
        for c in range(1, k):
            d = _redmean_dist_sq(samples, centroids[c - 1])
            min_d = np.minimum(min_d, d)
            total_d = float(min_d.sum())
            if total_d <= 0.0:
                centroids[c] = samples[int(rng.integers(0, n_samples))]
            else:
                probs = min_d / total_d
                idx = int(rng.choice(n_samples, p=probs))
                centroids[c] = samples[idx]

        # Vectorized Lloyd iterations
        for _ in range(14):
            dists = _redmean_dist_sq(samples, centroids)  # (N, K)
            nearest = np.argmin(dists, axis=1)
            max_shift = 0.0
            for c in range(k):
                members = samples[nearest == c]
                if members.shape[0] > 0:
                    new_c = members.mean(axis=0)
                    shift = float(np.abs(new_c - centroids[c]).sum())
                    if shift > max_shift:
                        max_shift = shift
                    centroids[c] = new_c
            if max_shift < 0.4:
                break

    # Assign all pixels in chunks to keep peak memory small
    flat_rgb = rgb.reshape(-1, 3)
    flat_opaque = opaque_mask.ravel()
    labels_flat = np.full(h * w, -1, dtype=np.int16)

    opaque_indices = np.nonzero(flat_opaque)[0]
    chunk_size = 65536
    for start in range(0, opaque_indices.size, chunk_size):
        idx_chunk = opaque_indices[start : start + chunk_size]
        dists = _redmean_dist_sq(flat_rgb[idx_chunk], centroids)
        labels_flat[idx_chunk] = np.argmin(dists, axis=1).astype(np.int16)

    labels = labels_flat.reshape(h, w)

    # Clean anti-aliasing edge halos and tiny speckles
    _suppress_edge_halos(labels, grad)
    if speckle_filter > 1:
        _filter_speckles(labels, speckle_filter)

    # Compute exact mean RGB per active label and sort descending by coverage
    opaque_total = int((labels >= 0).sum())
    active_stats: List[Tuple[int, int, int, int, int]] = []  # (old_id, count, r, g, b)
    for c in range(k):
        mask = labels == c
        cnt = int(mask.sum())
        if cnt > 0:
            mean_rgb = rgba[mask, :3].mean(axis=0)
            active_stats.append(
                (c, cnt, int(round(mean_rgb[0])), int(round(mean_rgb[1])), int(round(mean_rgb[2])))
            )

    active_stats.sort(key=lambda item: item[1], reverse=True)
    remap = np.full(k, -1, dtype=np.int16)
    for new_id, (old_id, *_rest) in enumerate(active_stats):
        remap[old_id] = new_id

    valid = labels >= 0
    labels[valid] = remap[labels[valid]]

    # Detect dominant border-touching background label
    border_vals = np.concatenate([
        labels[0, :],
        labels[-1, :],
        labels[1:-1, 0] if h > 2 else np.empty(0, dtype=np.int16),
        labels[1:-1, -1] if h > 2 else np.empty(0, dtype=np.int16),
    ])
    border_total = border_vals.size
    border_valid = border_vals[border_vals >= 0]
    detected_bg_id = -1
    if border_valid.size > 0:
        b_vals, b_cnts = np.unique(border_valid, return_counts=True)
        best_i = int(np.argmax(b_cnts))
        if int(b_cnts[best_i]) >= border_total * 0.25:
            detected_bg_id = int(b_vals[best_i])

    palette = [
        PaletteEntry(
            id=new_id,
            r=r,
            g=g,
            b=b,
            hex=rgb_to_hex(r, g, b),
            pixel_count=cnt,
            percentage=(cnt / opaque_total * 100.0) if opaque_total > 0 else 0.0,
            is_background=(new_id == detected_bg_id),
        )
        for new_id, (_old, cnt, r, g, b) in enumerate(active_stats)
    ]

    bg_flood_mask = _build_bg_flood_mask(labels, detected_bg_id)

    return QuantizedGrid(
        width=w,
        height=h,
        original_width=orig_w,
        original_height=orig_h,
        labels=labels,
        bg_flood_mask=bg_flood_mask,
        palette=palette,
        detected_bg_id=detected_bg_id,
    )
