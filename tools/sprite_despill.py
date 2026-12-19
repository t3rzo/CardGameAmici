#!/usr/bin/env python3
"""Reusable magenta despill, pink-haze removal, and speck cleaner for 6x4 (1920x1280) sprite sheets.

Runs strictly per 320x320 cell so adjacent frames never bleed into each other.
Preserves deep crimson details (R >> B ~= G) untouched while removing H.264 4:2:0
magenta ink-edge crust, translucent pink spin arcs/smoke/dust, and stray floating specks.

Usage:
  python tools/sprite_despill.py --in sheet.png --out sheet_clean.png [--min-component 45] [--largest-only]
"""
from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image

COLS = 6
ROWS = 4
CELL_W = 320
CELL_H = 320


def despill_and_clean_cell(
    cell_rgba: Image.Image,
    min_component_px: int = 45,
    largest_only: bool = False,
) -> Image.Image:
    w, h = cell_rgba.size
    px = bytearray(cell_rgba.tobytes())
    n = w * h

    # Pass 1: Chroma matte + symmetric magenta despill
    for idx in range(n):
        i = idx * 4
        r = px[i]
        g = px[i + 1]
        b = px[i + 2]
        a = px[i + 3]
        if a == 0:
            continue

        min_rb = r if r < b else b
        m = min_rb - g
        rb_diff = abs(r - b)

        if m > 10:
            # Dissolve translucent/bright pink-magenta haze, spin arcs, pink smoke, pink dust
            if m > 42 and rb_diff < 55 and g < 185:
                if (min_rb > 185 and (m > 55 or a < 245)) or a < 230:
                    px[i + 3] = 0
                    continue

            # Strip opaque/solid edge magenta spill (black ink outline & steel coils)
            if rb_diff < 75 or (b > g + 18 and r > g + 18):
                if m > 150 and g < 28:
                    px[i + 3] = 0
                    continue
                new_r = r - m
                new_b = b - m
                px[i] = new_r if new_r > 0 else 0
                px[i + 2] = new_b if new_b > 0 else 0
                if m > 105 and g < 40:
                    px[i + 3] = int(a * max(0.0, 1.0 - (m - 105) / 50.0))

    # Pass 2: 4-connected component speck cleaner
    visited = bytearray(n)
    alpha_thresh = 24
    components: list[list[int]] = []
    for start in range(n):
        if visited[start] or px[start * 4 + 3] < alpha_thresh:
            continue
        comp: list[int] = []
        q = deque([start])
        visited[start] = 1
        while q:
            cur = q.popleft()
            comp.append(cur)
            cx = cur % w
            cy = cur // w
            if cx > 0 and not visited[cur - 1] and px[(cur - 1) * 4 + 3] >= alpha_thresh:
                visited[cur - 1] = 1
                q.append(cur - 1)
            if cx + 1 < w and not visited[cur + 1] and px[(cur + 1) * 4 + 3] >= alpha_thresh:
                visited[cur + 1] = 1
                q.append(cur + 1)
            if cy > 0 and not visited[cur - w] and px[(cur - w) * 4 + 3] >= alpha_thresh:
                visited[cur - w] = 1
                q.append(cur - w)
            if cy + 1 < h and not visited[cur + w] and px[(cur + w) * 4 + 3] >= alpha_thresh:
                visited[cur + w] = 1
                q.append(cur + w)
        components.append(comp)

    if largest_only and components:
        keep_idx = max(range(len(components)), key=lambda k: len(components[k]))
        for k, comp in enumerate(components):
            if k != keep_idx:
                for p in comp:
                    px[p * 4 + 3] = 0
    elif min_component_px > 0:
        for comp in components:
            if len(comp) < min_component_px:
                for p in comp:
                    px[p * 4 + 3] = 0

    # Pass 3: Zero RGB on fully transparent pixels so PNGs compress cleanly
    # and alpha-0 regions never carry residual magenta RGB during QA diffs or mip/bilinear filtering.
    for idx in range(n):
        i = idx * 4
        if px[i + 3] == 0:
            px[i] = 0
            px[i + 1] = 0
            px[i + 2] = 0

    return Image.frombytes("RGBA", (w, h), bytes(px))


def despill_sheet(
    in_path: Path,
    out_path: Path,
    min_component_px: int = 45,
    largest_only: bool = False,
) -> tuple[int, int]:
    with Image.open(in_path) as raw:
        im = raw.convert("RGBA")
    w, h = im.size
    if w == COLS * CELL_W and h == ROWS * CELL_H:
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for idx in range(COLS * ROWS):
            col = idx % COLS
            row = idx // COLS
            box = (col * CELL_W, row * CELL_H, (col + 1) * CELL_W, (row + 1) * CELL_H)
            cleaned = despill_and_clean_cell(im.crop(box), min_component_px, largest_only)
            out.paste(cleaned, (box[0], box[1]))
    else:
        out = despill_and_clean_cell(im, min_component_px, largest_only)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, optimize=False)
    return w, h


def main() -> int:
    parser = argparse.ArgumentParser(description="Magenta despill and speck cleaner for sprite sheets.")
    parser.add_argument("--in", dest="in_path", required=True, help="Input PNG sprite sheet")
    parser.add_argument("--out", dest="out_path", required=True, help="Output cleaned PNG sprite sheet")
    parser.add_argument("--min-component", type=int, default=45, help="Drop components smaller than N px (ignored if --largest-only)")
    parser.add_argument("--largest-only", action="store_true", help="Keep only the largest connected component per cell")
    args = parser.parse_args()

    w, h = despill_sheet(Path(args.in_path), Path(args.out_path), args.min_component, args.largest_only)
    print(f"OK despill {args.out_path}: {w}x{h} (largest_only={args.largest_only}, min_component={args.min_component})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
