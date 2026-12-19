#!/usr/bin/env python3
"""Reusable automated pixel QA debugger for CardGameAmici 6x4 (1920x1280) sprite sheets.

Zero external dependencies beyond Pillow. Checks resolution, blank cells,
magenta/pink halo crust, edge clipping, bottom baseline drift, loop seam
continuity, and state continuity against the base idle frame 0.

Example:
  python tools/sprite_qa.py \
    --sheets-dir godot/assets/illustrated-cast/dummy \
    --prefix dummy \
    --out-dir "C:\\Users\\Admin\\Desktop\\sprite-pipeline\\_qa\\dummy" \
    --loops idle,sleep \
    --base idle \
    --extra-variants "v1_tightkey=idle-alt:C:\\...\\versions\\v1_tightkey\\dummy-idle-alt.png"
"""
from __future__ import annotations

import argparse
from collections import deque
import json
import sys
from pathlib import Path
from typing import Any

from PIL import Image

EXPECTED_W = 1920
EXPECTED_H = 1280
COLS = 6
ROWS = 4
CELL_W = 320
CELL_H = 320
FRAME_COUNT = COLS * ROWS

# Thresholds tuned for 320x320 cel-shaded fighting-game sprites on #FF00FF colorkey
HALO_WARN_TOTAL = 80
HALO_FAIL_TOTAL = 800
HALO_WARN_CELL = 20
HALO_FAIL_CELL = 150
SEAM_RATIO_WARN = 1.8
SEAM_RATIO_FAIL = 3.0
SEAM_ABS_WARN = 4.0
CONTINUITY_WARN_DIFF = 5.0
CONTINUITY_FAIL_DIFF = 10.0
BASELINE_WARN_DRIFT = 8
BASELINE_FAIL_DRIFT = 20


def _cell_bytes(sheet_rgba: Image.Image, idx: int) -> bytes:
    col = idx % COLS
    row = idx // COLS
    box = (col * CELL_W, row * CELL_H, (col + 1) * CELL_W, (row + 1) * CELL_H)
    return sheet_rgba.crop(box).tobytes()


def _mean_rgba_delta(a: bytes, b: bytes) -> float:
    # Fast pure-Python byte delta (every pixel is 4 bytes RGBA)
    total = 0
    n = len(a)
    for i in range(n):
        d = a[i] - b[i]
        total += -d if d < 0 else d
    return total / n


def _foot_center_x(buf: bytes, bbox: list[int], band_px: int = 45) -> float:
    """Compute horizontal center from the grounded foot/base band so capes, scarves, or headbands do not skew alignment."""
    y1 = bbox[3] + 1
    y0 = max(bbox[1], y1 - band_px)
    min_x = CELL_W
    max_x = -1
    for y in range(y0, y1):
        row = y * CELL_W * 4
        for x in range(CELL_W):
            if buf[row + x * 4 + 3] >= 40:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
    if max_x >= min_x:
        return (min_x + max_x) * 0.5
    return (bbox[0] + bbox[2]) * 0.5


def _aligned_rgba_delta(src_buf: bytes, src_bbox: list[int] | None, base_buf: bytes, base_bbox: list[int] | None) -> tuple[float, float]:
    """Scale-normalize src frame to match base opaque height, then align grounded foot/base center & bottom before diffing."""
    if not src_bbox or not base_bbox:
        return _mean_rgba_delta(src_buf, base_buf), 1.0
    src_h = max(1, src_bbox[3] - src_bbox[1] + 1)
    base_h = max(1, base_bbox[3] - base_bbox[1] + 1)
    scale_ratio = src_h / base_h
    base_cx = _foot_center_x(base_buf, base_bbox)
    src_cx = _foot_center_x(src_buf, src_bbox)
    if abs(scale_ratio - 1.0) > 0.02:
        src_im = Image.frombytes("RGBA", (CELL_W, CELL_H), src_buf)
        inv_s = 1.0 / scale_ratio
        nw = max(1, int(round(CELL_W * inv_s)))
        nh = max(1, int(round(CELL_H * inv_s)))
        resized = src_im.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))
        paste_x = int(round(base_cx - src_cx * inv_s))
        paste_y = int(round(base_bbox[3] - src_bbox[3] * inv_s))
        canvas.alpha_composite(resized, (paste_x, paste_y))
        return _mean_rgba_delta(canvas.tobytes(), base_buf), round(scale_ratio, 3)

    dx = int(round(base_cx - src_cx))
    dy = int(base_bbox[3] - src_bbox[3])
    total = 0
    for y in range(CELL_H):
        sy = y - dy
        row_b = y * CELL_W * 4
        for x in range(CELL_W):
            sx = x - dx
            bi = row_b + x * 4
            if 0 <= sx < CELL_W and 0 <= sy < CELL_H:
                si = (sy * CELL_W + sx) * 4
                sr, sg, sb, sa = src_buf[si], src_buf[si + 1], src_buf[si + 2], src_buf[si + 3]
            else:
                sr = sg = sb = sa = 0
            dr = sr - base_buf[bi]
            dg = sg - base_buf[bi + 1]
            db = sb - base_buf[bi + 2]
            da = sa - base_buf[bi + 3]
            total += (-dr if dr < 0 else dr) + (-dg if dg < 0 else dg) + (-db if db < 0 else db) + (-da if da < 0 else da)
    return total / len(base_buf), round(scale_ratio, 3)


def _count_red_holes(buf: bytes) -> tuple[int, int]:
    solid = 0
    holes = 0
    for i in range(0, len(buf), 4):
        r, g, b, a = buf[i], buf[i + 1], buf[i + 2], buf[i + 3]
        if r > 120 and g < 80 and b < 80:
            if a >= 200:
                solid += 1
            elif a > 8:
                holes += 1
    return solid, holes


def _count_components(buf: bytes, alpha_thresh: int = 40, min_px: int = 10) -> int:
    """Count 4-connected opaque islands of at least min_px pixels inside a 320x320 cell."""
    n = CELL_W * CELL_H
    visited = bytearray(n)
    count = 0
    for start in range(n):
        if visited[start] or buf[start * 4 + 3] < alpha_thresh:
            continue
        size = 0
        q = deque([start])
        visited[start] = 1
        while q:
            cur = q.popleft()
            size += 1
            cx = cur % CELL_W
            cy = cur // CELL_W
            if cx > 0 and not visited[cur - 1] and buf[(cur - 1) * 4 + 3] >= alpha_thresh:
                visited[cur - 1] = 1
                q.append(cur - 1)
            if cx + 1 < CELL_W and not visited[cur + 1] and buf[(cur + 1) * 4 + 3] >= alpha_thresh:
                visited[cur + 1] = 1
                q.append(cur + 1)
            if cy > 0 and not visited[cur - CELL_W] and buf[(cur - CELL_W) * 4 + 3] >= alpha_thresh:
                visited[cur - CELL_W] = 1
                q.append(cur - CELL_W)
            if cy + 1 < CELL_H and not visited[cur + CELL_W] and buf[(cur + CELL_W) * 4 + 3] >= alpha_thresh:
                visited[cur + CELL_W] = 1
                q.append(cur + CELL_W)
        if size >= min_px:
            count += 1
    return count


def _analyze_cell(buf: bytes) -> dict[str, Any]:
    opaque_count = 0
    halo_hard = 0
    halo_soft = 0
    touch_left = False
    touch_right = False
    touch_top = False
    min_x = CELL_W
    max_x = -1
    min_y = CELL_H
    max_y = -1
    alpha_16_count = 0

    for y in range(CELL_H):
        row_off = y * CELL_W * 4
        for x in range(CELL_W):
            i = row_off + x * 4
            r = buf[i]
            g = buf[i + 1]
            b = buf[i + 2]
            a = buf[i + 3]

            if a > 16:
                alpha_16_count += 1

            if a >= 40:
                opaque_count += 1
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
                if x == 0:
                    touch_left = True
                if x == CELL_W - 1:
                    touch_right = True
                if y == 0:
                    touch_top = True

            if a > 8:
                min_rb = r if r < b else b
                if r > 140 and b > 120 and g < min_rb - 35:
                    halo_hard += 1
                elif 10 <= a <= 230 and (r - g) > 35 and (b - g) > 25:
                    halo_soft += 1

    bbox = [min_x, min_y, max_x, max_y] if max_x >= 0 else None
    clips = []
    if touch_left:
        clips.append("left(x=0)")
    if touch_right:
        clips.append("right(x=319)")
    if touch_top:
        clips.append("top(y=0)")

    return {
        "blank": alpha_16_count < 20,
        "alpha16_pixels": alpha_16_count,
        "opaque_pixels": opaque_count,
        "components": _count_components(buf),
        "halo_hard": halo_hard,
        "halo_soft": halo_soft,
        "halo_total": halo_hard + halo_soft,
        "clips": clips,
        "bbox": bbox,
        "max_y": max_y if max_y >= 0 else None,
        "min_y": min_y if min_y >= 0 else None,
        "height_px": (max_y - min_y + 1) if max_y >= 0 else 0,
    }


def _slice_summary(cells: list[dict[str, Any]], start: int, end_inclusive: int) -> dict[str, Any]:
    sub = cells[start : end_inclusive + 1]
    total_halo = sum(c["halo_total"] for c in sub)
    hard_halo = sum(c["halo_hard"] for c in sub)
    soft_halo = sum(c["halo_soft"] for c in sub)
    worst = max(range(start, end_inclusive + 1), key=lambda k: cells[k]["halo_total"])
    return {
        "range": f"{start}-{end_inclusive}",
        "halo_total": total_halo,
        "halo_hard": hard_halo,
        "halo_soft": soft_halo,
        "worst_frame": worst,
        "worst_frame_halo": cells[worst]["halo_total"],
    }


def analyze_sheet(
    anim_name: str,
    sheet_path: Path,
    label: str,
    is_loop: bool,
    base_f0_buf: bytes | None,
    base_f0_bbox: list[int] | None,
    base_f0_max_y: int | None,
    base_f0_height: int | None,
    return_bufs: bool = False,
) -> dict[str, Any] | tuple[dict[str, Any], list[bytes]]:
    issues: list[str] = []
    status = "PASS"

    def elevate(level: str, msg: str) -> None:
        nonlocal status
        order = {"PASS": 0, "WARN": 1, "FAIL": 2}
        if order[level] > order[status]:
            status = level
        issues.append(f"[{level}] {msg}")

    with Image.open(sheet_path) as raw:
        w, h = raw.size
        im = raw.convert("RGBA")
        file_bytes = sheet_path.stat().st_size

    res_ok = (w == EXPECTED_W and h == EXPECTED_H)
    if not res_ok:
        elevate("FAIL", f"Wrong resolution {w}x{h} (expected {EXPECTED_W}x{EXPECTED_H})")
        return {
            "anim": anim_name,
            "variant": label,
            "path": str(sheet_path),
            "file_bytes": file_bytes,
            "width": w,
            "height": h,
            "resolution_ok": False,
            "status": status,
            "issues": issues,
        }

    bufs = [_cell_bytes(im, i) for i in range(FRAME_COUNT)]
    cells = []
    for i, b in enumerate(bufs):
        c = _analyze_cell(b)
        c["frame"] = i
        cells.append(c)

    blank_frames = [c["frame"] for c in cells if c["blank"]]
    if blank_frames:
        elevate("FAIL", f"Blank frames detected: {blank_frames}")

    total_halo = sum(c["halo_total"] for c in cells)
    total_halo_hard = sum(c["halo_hard"] for c in cells)
    total_halo_soft = sum(c["halo_soft"] for c in cells)
    worst_cell = max(cells, key=lambda c: c["halo_total"])
    flagged_halo_frames = [c["frame"] for c in cells if c["halo_total"] >= HALO_WARN_CELL]

    if total_halo >= HALO_FAIL_TOTAL or worst_cell["halo_total"] >= HALO_FAIL_CELL:
        elevate(
            "FAIL",
            f"Magenta/pink halo crust high: total={total_halo} px (hard={total_halo_hard}, soft={total_halo_soft}), "
            f"worst=f{worst_cell['frame']} ({worst_cell['halo_total']} px)",
        )
    elif total_halo >= HALO_WARN_TOTAL or worst_cell["halo_total"] >= HALO_WARN_CELL:
        elevate(
            "WARN",
            f"Magenta/pink halo detected: total={total_halo} px (hard={total_halo_hard}, soft={total_halo_soft}), "
            f"worst=f{worst_cell['frame']} ({worst_cell['halo_total']} px)",
        )

    clipped_frames = [{"frame": c["frame"], "edges": c["clips"]} for c in cells if c["clips"]]
    if clipped_frames:
        elevate("FAIL", f"Edge clipping on {len(clipped_frames)} frame(s): {clipped_frames[:6]}")

    max_ys = [c["max_y"] for c in cells if c["max_y"] is not None]
    baseline_min = min(max_ys) if max_ys else None
    baseline_max = max(max_ys) if max_ys else None
    baseline_drift = (baseline_max - baseline_min) if (baseline_min is not None and baseline_max is not None) else 0
    # Knockdown defeat intentionally moves downward/tips; report drift as info there rather than failing
    if anim_name != "defeat":
        if baseline_drift >= BASELINE_FAIL_DRIFT:
            elevate("FAIL", f"Bottom baseline drift {baseline_drift} px (max_y {baseline_min}..{baseline_max})")
        elif baseline_drift >= BASELINE_WARN_DRIFT:
            elevate("WARN", f"Bottom baseline drift {baseline_drift} px (max_y {baseline_min}..{baseline_max})")

    # Focused slice breakdowns requested by pipeline spec
    slices: dict[str, Any] = {}
    if anim_name == "idle-alt":
        slices["spin_6_18"] = _slice_summary(cells, 6, 18)
    if anim_name == "attack":
        slices["fire_8_16"] = _slice_summary(cells, 8, 16)

    # Per-cell connected-component artifact check
    extra_component_frames = [c["frame"] for c in cells if c["components"] > 1]
    if extra_component_frames and anim_name in {"idle", "sleep", "attack", "hit"}:
        elevate("WARN", f"Extra disconnected components (>1 island, >=10px) on frame(s): {extra_component_frames[:8]}")

    # Motion cadence / stutter & freeze-tail audit (all 23 consecutive steps)
    step_deltas = [_mean_rgba_delta(bufs[i], bufs[i + 1]) for i in range(FRAME_COUNT - 1)]
    mean_step = sum(step_deltas) / len(step_deltas)
    min_step = min(step_deltas)
    max_step = max(step_deltas)
    max_idx = max(range(len(step_deltas)), key=lambda i: step_deltas[i])
    dup_step_pairs = [[i, i + 1] for i, d in enumerate(step_deltas) if d < 0.05]
    spike_thresh = max(8.0, mean_step * 3.2)
    spike_pairs = [[i, i + 1] for i, d in enumerate(step_deltas) if d > spike_thresh]
    f22_to_f23 = step_deltas[-1]
    cadence: dict[str, Any] = {
        "mean_step": round(mean_step, 3),
        "min_step": round(min_step, 3),
        "max_step": round(max_step, 3),
        "max_step_pair": [max_idx, max_idx + 1],
        "duplicate_pairs": dup_step_pairs,
        "spike_pairs": spike_pairs,
        "f22_to_f23": round(f22_to_f23, 3),
    }
    if anim_name == "defeat":
        cadence["ko_freeze_stable"] = f22_to_f23 < 4.0
        if f22_to_f23 >= 6.0:
            elevate("WARN", f"Defeat tail still moving fast (f22->f23={f22_to_f23:.2f}); KO freeze may catch mid-fall")

    # Loop seam audit
    loop_audit: dict[str, Any] | None = None
    if is_loop:
        d_23_0 = _mean_rgba_delta(bufs[23], bufs[0])
        d_0_1 = step_deltas[0]
        ratio = d_23_0 / max(0.01, d_0_1)
        dup_pairs = list(dup_step_pairs)
        if d_23_0 < 0.05:
            dup_pairs.append([23, 0])
        loop_audit = {
            "delta_23_to_0": round(d_23_0, 3),
            "delta_0_to_1": round(d_0_1, 3),
            "mean_step_delta": round(mean_step, 3),
            "seam_ratio_vs_0_1": round(ratio, 3),
            "duplicate_pairs": dup_pairs,
        }
        if mean_step < 0.15:
            elevate("WARN", f"Loop appears nearly frozen (mean_step={mean_step:.3f})")
        if dup_step_pairs:
            elevate("WARN", f"Mid-loop duplicate frame pause(s): {dup_step_pairs[:6]}")
        if d_23_0 < 0.05:
            elevate("WARN", f"Duplicate-frame pause at loop seam (f23->f0 delta={d_23_0:.3f})")
        elif ratio >= SEAM_RATIO_FAIL and d_23_0 >= SEAM_ABS_WARN:
            elevate("FAIL", f"Loop seam jump f23->f0={d_23_0:.3f} vs f0->f1={d_0_1:.3f} (ratio {ratio:.2f}x)")
        elif ratio >= SEAM_RATIO_WARN and d_23_0 >= SEAM_ABS_WARN * 0.5:
            elevate("WARN", f"Loop seam slightly uneven f23->f0={d_23_0:.3f} vs f0->f1={d_0_1:.3f} (ratio {ratio:.2f}x)")

    red_solid, red_holes = _count_red_holes(bufs[0])
    if red_holes > 0:
        elevate("WARN", f"Crimson hole pixels on f0: {red_holes} (solid={red_solid})")

    # State continuity audit vs base idle frame 0
    continuity: dict[str, Any] = {}
    if base_f0_buf is not None:
        f0_diff = _mean_rgba_delta(bufs[0], base_f0_buf)
        f23_diff = _mean_rgba_delta(bufs[23], base_f0_buf)
        f0_by = (cells[0]["max_y"] - base_f0_max_y) if (cells[0]["max_y"] is not None and base_f0_max_y is not None) else None
        f0_h_delta = (cells[0]["height_px"] - base_f0_height) if base_f0_height is not None else None
        continuity = {
            "f0_vs_base_f0_diff": round(f0_diff, 3),
            "f23_vs_base_f0_diff": round(f23_diff, 3),
            "f0_baseline_y_delta": f0_by,
            "f0_height_delta": f0_h_delta,
        }
        if anim_name == "defeat":
            f0_aligned, scale_ratio = _aligned_rgba_delta(bufs[0], cells[0]["bbox"], base_f0_buf, base_f0_bbox)
            continuity["f0_aligned_vs_base_f0_diff"] = round(f0_aligned, 3)
            continuity["f0_scale_ratio_vs_base"] = scale_ratio
            if f0_by is not None and abs(f0_by) > 4:
                elevate("WARN", f"Defeat start baseline differs from base f0 by {f0_by} px")
            if f0_aligned >= CONTINUITY_FAIL_DIFF:
                elevate("FAIL", f"Start pose mismatch vs base f0 (aligned): diff={f0_aligned:.2f} (raw={f0_diff:.2f}, scale={scale_ratio}x)")
            elif f0_aligned >= CONTINUITY_WARN_DIFF:
                elevate("WARN", f"Start pose differs from base f0 (aligned): diff={f0_aligned:.2f} (raw={f0_diff:.2f}, scale={scale_ratio}x)")
        elif anim_name in {"idle-alt", "attack"}:
            if f0_diff >= CONTINUITY_FAIL_DIFF:
                elevate("FAIL", f"Start pose mismatch vs base f0: diff={f0_diff:.2f}")
            elif f0_diff >= CONTINUITY_WARN_DIFF:
                elevate("WARN", f"Start pose differs from base f0: diff={f0_diff:.2f}")
        if anim_name in {"idle-alt", "attack", "hit"}:
            if f23_diff >= CONTINUITY_FAIL_DIFF:
                elevate("FAIL", f"End pose mismatch vs base f0: diff={f23_diff:.2f}")
            elif f23_diff >= CONTINUITY_WARN_DIFF:
                elevate("WARN", f"End pose differs from base f0: diff={f23_diff:.2f}")

    # Strip heavy per-pixel info while keeping crisp per-cell telemetry
    result = {
        "anim": anim_name,
        "variant": label,
        "path": str(sheet_path),
        "file_bytes": file_bytes,
        "width": w,
        "height": h,
        "resolution_ok": res_ok,
        "is_loop": is_loop,
        "status": status,
        "issues": issues,
        "blank_frames": blank_frames,
        "red_check": {"solid": red_solid, "holes": red_holes},
        "halo": {
            "total": total_halo,
            "hard": total_halo_hard,
            "soft": total_halo_soft,
            "worst_frame": worst_cell["frame"],
            "worst_frame_pixels": worst_cell["halo_total"],
            "flagged_frames": flagged_halo_frames,
        },
        "slices": slices,
        "clipping": clipped_frames,
        "extra_component_frames": extra_component_frames,
        "baseline": {
            "min_max_y": baseline_min,
            "max_max_y": baseline_max,
            "drift_px": baseline_drift,
        },
        "cadence": cadence,
        "loop_audit": loop_audit,
        "continuity": continuity,
        "cells": cells,
    }
    if return_bufs:
        return result, bufs
    return result


def _evaluate_transitions(
    primary_map: dict[str, tuple[dict[str, Any], list[bytes]]],
    base_name: str,
) -> list[dict[str, Any]]:
    """Evaluate every applicable cross-animation in-game state transition for the active pack."""
    out: list[dict[str, Any]] = []

    def grade_diff(diff: float, warn_at: float = CONTINUITY_WARN_DIFF, fail_at: float = CONTINUITY_FAIL_DIFF) -> str:
        if diff >= fail_at:
            return "FAIL"
        if diff >= warn_at:
            return "WARN"
        return "PASS"

    def add_pair(
        label: str,
        src_anim: str,
        src_f: int,
        dst_anim: str,
        dst_f: int,
        *,
        info_only: bool = False,
        align_scale: bool = False,
        note: str = "",
        is_loop_wrap: bool = False,
    ) -> None:
        if src_anim not in primary_map or dst_anim not in primary_map:
            return
        sr, sbufs = primary_map[src_anim]
        dr, dbufs = primary_map[dst_anim]
        if not sr.get("resolution_ok") or not dr.get("resolution_ok"):
            return
        sb, db = sbufs[src_f], dbufs[dst_f]
        sc, dc = sr["cells"][src_f], dr["cells"][dst_f]
        raw_d = _mean_rgba_delta(sb, db)
        aligned_d = None
        scale_ratio = None
        effective_d = raw_d
        if align_scale:
            aligned_d, scale_ratio = _aligned_rgba_delta(db, dc["bbox"], sb, sc["bbox"])
            effective_d = aligned_d
        if info_only:
            status = "INFO"
        elif is_loop_wrap:
            la = sr.get("loop_audit") or {}
            ratio = la.get("seam_ratio_vs_0_1", 1.0)
            if raw_d < 0.05:
                status = "WARN"
            elif ratio >= SEAM_RATIO_FAIL and raw_d >= SEAM_ABS_WARN:
                status = "FAIL"
            elif ratio >= SEAM_RATIO_WARN and raw_d >= SEAM_ABS_WARN * 0.5:
                status = "WARN"
            else:
                status = "PASS"
            note = note or f"ratio {ratio:.2f}x vs f0->f1 ({la.get('delta_0_to_1', 0):.2f})"
        else:
            status = grade_diff(effective_d)
        entry: dict[str, Any] = {
            "transition": f"{src_anim}[f{src_f}] -> {dst_anim}[f{dst_f}]",
            "label": label,
            "src_anim": src_anim,
            "src_frame": src_f,
            "dst_anim": dst_anim,
            "dst_frame": dst_f,
            "delta": round(raw_d, 3),
            "status": status,
            "note": note,
        }
        if aligned_d is not None:
            entry["aligned_delta"] = round(aligned_d, 3)
            entry["scale_ratio"] = scale_ratio
        out.append(entry)

    add_pair("Base loop wrap", base_name, 23, base_name, 0, is_loop_wrap=True)
    add_pair("Fidget entry", base_name, 0, "idle-alt", 0, note="Triggered on Frame 0 wrap every 2-4 idle loops")
    add_pair("Fidget exit", "idle-alt", 23, base_name, 0, note="Returns directly to base idle Frame 0")
    add_pair("Advance entry", base_name, 0, "advance", 0, note="Melee dash-glide start")
    add_pair("Advance -> Attack", "advance", 23, "attack", 0, note="Dash arrival into attack")
    add_pair("Attack entry", base_name, 0, "attack", 0, note="Stationary or neutral attack start")
    add_pair("Attack exit", "attack", 23, base_name, 0, note="Re-holster / return to idle")
    add_pair("Hit entry (mid-recoil)", base_name, 0, "hit", 0, info_only=True, note="Hits start mid-recoil by design")
    add_pair("Hit recovery", "hit", 23, base_name, 0, note="Settles back to standing idle")
    add_pair("Sleep loop wrap", "sleep", 23, "sleep", 0, is_loop_wrap=True)
    add_pair("Dormant hit recovery", "hit", 23, "sleep", 0, info_only=True, note="Standing recoil returning to slumped sleep")
    add_pair("KO entry (aligned)", base_name, 0, "defeat", 0, align_scale=True, note="Compares defeat f0 scaled/aligned to base f0")
    if "defeat" in primary_map:
        dr, _ = primary_map["defeat"]
        if dr.get("resolution_ok"):
            f22_23 = dr["cadence"]["f22_to_f23"]
            st = "PASS" if f22_23 < 4.0 else ("WARN" if f22_23 < 6.0 else "FAIL")
            out.append({
                "transition": "defeat[f22] -> defeat[f23]",
                "label": "KO freeze stability",
                "src_anim": "defeat",
                "src_frame": 22,
                "dst_anim": "defeat",
                "dst_frame": 23,
                "delta": f22_23,
                "status": st,
                "note": "Stable settle before freezing permanently on f23" if st == "PASS" else "Tail still moving quickly before freeze",
            })
    return out


def _to_markdown(report: dict[str, Any]) -> str:
    lines = [
        f"# Sprite QA Report — `{report['prefix']}`",
        "",
        f"- Sheets directory: `{report['sheets_dir']}`",
        f"- Base reference: `{report['prefix']}-{report['base']}.png` (Frame 0)",
        f"- Loop sheets: `{', '.join(report['loops'])}`",
        "",
        "| Sheet | Variant | Status | Size (KB) | Halo Total (H/S) | Worst Cell | Clips | Base Drift | Loop Seam (23→0 / 0→1) | f0 vs Base | f23 vs Base |",
        "|---|---|---|---:|---:|---|---:|---:|---|---:|---:|",
    ]
    for r in report["sheets"]:
        if not r.get("resolution_ok"):
            lines.append(f"| `{r['anim']}` | `{r['variant']}` | **{r['status']}** | {r['file_bytes']/1024:.0f} | — | — | — | — | — | — | — |")
            continue
        seam = "—"
        if r["loop_audit"]:
            la = r["loop_audit"]
            seam = f"{la['delta_23_to_0']:.2f} / {la['delta_0_to_1']:.2f} ({la['seam_ratio_vs_0_1']:.2f}x)"
        cont = r.get("continuity") or {}
        if "f0_aligned_vs_base_f0_diff" in cont:
            f0d = f"{cont['f0_vs_base_f0_diff']:.2f} (aln {cont['f0_aligned_vs_base_f0_diff']:.2f})"
        elif "f0_vs_base_f0_diff" in cont:
            f0d = f"{cont['f0_vs_base_f0_diff']:.2f}"
        else:
            f0d = "—"
        f23d = f"{cont['f23_vs_base_f0_diff']:.2f}" if "f23_vs_base_f0_diff" in cont else "—"
        h = r["halo"]
        lines.append(
            f"| `{r['anim']}` | `{r['variant']}` | **{r['status']}** | {r['file_bytes']/1024:.0f} "
            f"| {h['total']} ({h['hard']}/{h['soft']}) | f{h['worst_frame']} ({h['worst_frame_pixels']}px) "
            f"| {len(r['clipping'])} | {r['baseline']['drift_px']}px | {seam} | {f0d} | {f23d} |"
        )

    lines.append("")
    if report.get("transitions"):
        lines.append("## Game-Sequence Transition Matrix")
        lines.append("")
        lines.append("| Transition | Label | Status | Raw Delta | Aligned | Note |")
        lines.append("|---|---|---|---:|---:|---|")
        for t in report["transitions"]:
            aln = f"{t['aligned_delta']:.2f} ({t['scale_ratio']}x)" if "aligned_delta" in t else "—"
            lines.append(
                f"| `{t['transition']}` | {t['label']} | **{t['status']}** | {t['delta']:.2f} | {aln} | {t['note']} |"
            )
        lines.append("")
    lines.append("## Focused Slice Checks & Issues")
    for r in report["sheets"]:
        if r.get("slices") or r.get("issues"):
            lines.append(f"### `{r['anim']}` (`{r['variant']}`) — {r['status']}")
            for sk, sv in (r.get("slices") or {}).items():
                lines.append(
                    f"- Slice `{sk}` (frames `{sv['range']}`): halo total `{sv['halo_total']}` px "
                    f"(hard `{sv['halo_hard']}`, soft `{sv['halo_soft']}`), worst `f{sv['worst_frame']}` (`{sv['worst_frame_halo']}` px)"
                )
            for issue in r.get("issues") or []:
                lines.append(f"- {issue}")
            lines.append("")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Automated 6x4 (1920x1280) sprite-sheet pixel QA.")
    parser.add_argument("--sheets-dir", required=True, help="Directory containing <prefix>-<anim>.png sheets")
    parser.add_argument("--prefix", required=True, help="Filename prefix, e.g. dummy or marco-pasta")
    parser.add_argument("--out-dir", required=True, help="Output directory for qa-report.json and qa-report.md")
    parser.add_argument("--loops", default="idle,sleep", help="Comma-separated looping animation names")
    parser.add_argument("--base", default="idle", help="Base idle animation name for continuity comparison")
    parser.add_argument("--variant", default="v1", help="Variant label for the primary sheets-dir")
    parser.add_argument(
        "--extra-variants",
        nargs="*",
        default=[],
        help="Optional extra sheets as label=anim:path",
    )
    args = parser.parse_args()

    sheets_dir = Path(args.sheets_dir)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    loops = {x.strip() for x in args.loops.split(",") if x.strip()}
    prefix_dash = args.prefix + "-"

    primary_files = sorted(sheets_dir.glob(f"{prefix_dash}*.png"))
    if not primary_files:
        print(f"ERROR: No sheets matching {prefix_dash}*.png in {sheets_dir}", file=sys.stderr)
        return 2

    # Load base idle frame 0 reference
    base_path = sheets_dir / f"{prefix_dash}{args.base}.png"
    base_f0_buf: bytes | None = None
    base_f0_bbox: list[int] | None = None
    base_f0_max_y: int | None = None
    base_f0_height: int | None = None
    if base_path.exists():
        with Image.open(base_path) as bim:
            rgba = bim.convert("RGBA")
            if rgba.size == (EXPECTED_W, EXPECTED_H):
                base_f0_buf = _cell_bytes(rgba, 0)
                stats0 = _analyze_cell(base_f0_buf)
                base_f0_bbox = stats0["bbox"]
                base_f0_max_y = stats0["max_y"]
                base_f0_height = stats0["height_px"]

    results: list[dict[str, Any]] = []
    primary_map: dict[str, tuple[dict[str, Any], list[bytes]]] = {}
    for p in primary_files:
        anim = p.stem[len(prefix_dash) :]
        res, bufs = analyze_sheet(
            anim, p, args.variant, anim in loops, base_f0_buf, base_f0_bbox, base_f0_max_y, base_f0_height, return_bufs=True
        )
        results.append(res)
        primary_map[anim] = (res, bufs)

    transitions = _evaluate_transitions(primary_map, args.base)

    for spec in args.extra_variants:
        label_part, rest = spec.split("=", 1)
        anim_part, path_part = rest.split(":", 1)
        ep = Path(path_part)
        if not ep.exists():
            print(f"WARN: extra variant missing: {ep}", file=sys.stderr)
            continue
        results.append(
            analyze_sheet(anim_part, ep, label_part, anim_part in loops, base_f0_buf, base_f0_bbox, base_f0_max_y, base_f0_height)
        )

    report = {
        "prefix": args.prefix,
        "sheets_dir": str(sheets_dir),
        "base": args.base,
        "loops": sorted(loops),
        "grid": {"cols": COLS, "rows": ROWS, "cell_w": CELL_W, "cell_h": CELL_H, "sheet_w": EXPECTED_W, "sheet_h": EXPECTED_H},
        "thresholds": {
            "halo_warn_total": HALO_WARN_TOTAL,
            "halo_fail_total": HALO_FAIL_TOTAL,
            "halo_warn_cell": HALO_WARN_CELL,
            "halo_fail_cell": HALO_FAIL_CELL,
            "seam_ratio_warn": SEAM_RATIO_WARN,
            "seam_ratio_fail": SEAM_RATIO_FAIL,
            "continuity_warn_diff": CONTINUITY_WARN_DIFF,
            "continuity_fail_diff": CONTINUITY_FAIL_DIFF,
        },
        "transitions": transitions,
        "sheets": results,
    }

    (out_dir / "qa-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    md = _to_markdown(report)
    (out_dir / "qa-report.md").write_text(md, encoding="utf-8")
    print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
