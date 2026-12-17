#!/usr/bin/env python3
"""
Generate 2D cel-shaded fighting-game Training Dummy sprite sheets (6x4, 24 frames, 320x320)
and a 4:5 card portrait for the "Combattimento di prova" zone.

Facing LEFT (enemy orientation, matching Mario Postongino / Matteo Iazzetta).
Foot anchor: (160, 300) inside each 320x320 cell -> offset [-160, -300], base_height 128, texture_scale 0.5.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DUMMY_DIR = ROOT / "godot" / "assets" / "illustrated-cast" / "dummy"
MANIFEST_PATH = ROOT / "godot" / "assets" / "illustrated-cast" / "dummy.json"
PORTRAIT_PATH = ROOT / "public" / "images" / "training-dummy.png"

CELL_W, CELL_H = 320, 320
COLS, ROWS = 6, 4
FRAMES = COLS * ROWS
SS = 2  # 2x supersampling for crisp antialiased anime linework

# Palette — warm dojo wood, stitched canvas, crimson martial headband & painted bullseye
INK = (28, 22, 30, 255)
WOOD_DARK = (108, 68, 38, 255)
WOOD_MID = (156, 104, 58, 255)
WOOD_LIGHT = (196, 142, 86, 255)
IRON_DARK = (64, 70, 86, 255)
IRON_MID = (108, 118, 138, 255)
IRON_LIGHT = (164, 174, 194, 255)
CANVAS_DARK = (178, 152, 118, 255)
CANVAS_MID = (224, 200, 162, 255)
CANVAS_LIGHT = (244, 226, 194, 255)
ROPE_DARK = (142, 102, 56, 255)
ROPE_MID = (192, 146, 84, 255)
RED_DARK = (148, 30, 42, 255)
RED_MID = (212, 52, 62, 255)
RED_LIGHT = (242, 102, 102, 255)
WHITE_TARGET = (248, 242, 228, 255)
GOLD_SPARK = (255, 226, 128, 255)
STRAW = (232, 198, 108, 255)


def rot_pt(px: float, py: float, ox: float, oy: float, rad: float) -> tuple[float, float]:
    c, s = math.cos(rad), math.sin(rad)
    dx, dy = px - ox, py - oy
    return ox + dx * c - dy * s, oy + dx * s + dy * c


def poly_rot(
    pts: list[tuple[float, float]],
    ox: float,
    oy: float,
    rad: float,
    tx: float = 0.0,
    ty: float = 0.0,
    scale: float = 1.0,
) -> list[tuple[float, float]]:
    out = []
    for x, y in pts:
        rx, ry = rot_pt(x, y, ox, oy, rad)
        out.append(((rx + tx) * scale, (ry + ty) * scale))
    return out


def draw_rounded_limb(
    d: ImageDraw.ImageDraw,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    r0: float,
    r1: float,
    fill: tuple[int, int, int, int],
    shade: tuple[int, int, int, int],
    outline_w: int,
) -> None:
    dx, dy = x1 - x0, y1 - y0
    dist = max(1e-4, math.hypot(dx, dy))
    nx, ny = -dy / dist, dx / dist
    quad = [
        (x0 + nx * r0, y0 + ny * r0),
        (x1 + nx * r1, y1 + ny * r1),
        (x1 - nx * r1, y1 - ny * r1),
        (x0 - nx * r0, y0 - ny * r0),
    ]
    # Outline silhouette first
    out_quad = [
        (x0 + nx * (r0 + outline_w), y0 + ny * (r0 + outline_w)),
        (x1 + nx * (r1 + outline_w), y1 + ny * (r1 + outline_w)),
        (x1 - nx * (r1 + outline_w), y1 - ny * (r1 + outline_w)),
        (x0 - nx * (r0 + outline_w), y0 - ny * (r0 + outline_w)),
    ]
    d.polygon(out_quad, fill=INK)
    d.ellipse((x0 - r0 - outline_w, y0 - r0 - outline_w, x0 + r0 + outline_w, y0 + r0 + outline_w), fill=INK)
    d.ellipse((x1 - r1 - outline_w, y1 - r1 - outline_w, x1 + r1 + outline_w, y1 + r1 + outline_w), fill=INK)

    # Base fill
    d.polygon(quad, fill=fill)
    d.ellipse((x0 - r0, y0 - r0, x0 + r0, y0 + r0), fill=fill)
    d.ellipse((x1 - r1, y1 - r1, x1 + r1, y1 + r1), fill=fill)

    # Bottom/back cel shadow strip
    shade_quad = [
        (x0 - nx * (r0 * 0.15), y0 - ny * (r0 * 0.15)),
        (x1 - nx * (r1 * 0.15), y1 - ny * (r1 * 0.15)),
        (x1 - nx * r1, y1 - ny * r1),
        (x0 - nx * r0, y0 - ny * r0),
    ]
    d.polygon(shade_quad, fill=shade)


def draw_dummy_frame(
    tilt_deg: float = 0.0,
    squash_y: float = 1.0,
    shift_x: float = 0.0,
    shift_y: float = 0.0,
    front_arm_deg: float = 0.0,
    back_arm_deg: float = 0.0,
    head_nod_deg: float = 0.0,
    band_wave: float = 0.0,
    hit_flash: float = 0.0,
    sparks: list[tuple[float, float, float, tuple[int, int, int, int]]] | None = None,
    smear_arc: float = 0.0,
    base_tilt_deg: float = 0.0,
    dust: float = 0.0,
) -> Image.Image:
    """Render one high-resolution frame of the fighting-game training dummy facing LEFT."""
    w, h = CELL_W * SS, CELL_H * SS
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Logical anchor at foot center (160, 300)
    ax, ay = 160.0 + shift_x, 300.0 + shift_y
    ol = int(3.2 * SS)

    def S(x: float, y: float) -> tuple[float, float]:
        return x * SS, y * SS

    # Dust puffs on ground (defeat/impact)
    if dust > 0.01:
        for i in range(5):
            ang = -math.pi + (i + 0.5) * (math.pi / 5.0)
            r = (14 + 34 * dust) * (0.7 + 0.3 * math.sin(i * 2.1))
            cx = ax + 24 * dust + math.cos(ang) * r * 1.4
            cy = ay - 6 - abs(math.sin(ang)) * r * 0.55
            rad = (10 + 12 * (1.0 - dust * 0.5)) * (0.75 + 0.25 * (i % 2))
            alpha = int(170 * (1.0 - dust * 0.72))
            if alpha > 8:
                d.ellipse(
                    ((cx - rad) * SS, (cy - rad) * SS, (cx + rad) * SS, (cy + rad) * SS),
                    fill=(216, 198, 168, alpha),
                )

    # --- Heavy Dojo Wooden Base + Spring Coil ---
    base_rad = math.radians(base_tilt_deg)
    base_pts = [
        (ax - 44, ay - 2),
        (ax + 44, ay - 2),
        (ax + 38, ay - 20),
        (ax - 38, ay - 20),
    ]
    base_top = [
        (ax - 34, ay - 20),
        (ax + 34, ay - 20),
        (ax + 26, ay - 28),
        (ax - 26, ay - 28),
    ]
    d.polygon(poly_rot(base_pts, ax, ay, base_rad, scale=SS), fill=WOOD_DARK, outline=INK, width=ol)
    # Wood highlight on base front-left
    base_hl = [
        (ax - 41, ay - 5),
        (ax - 4, ay - 5),
        (ax - 4, ay - 18),
        (ax - 36, ay - 18),
    ]
    d.polygon(poly_rot(base_hl, ax, ay, base_rad, scale=SS), fill=WOOD_MID)
    d.polygon(poly_rot(base_top, ax, ay, base_rad, scale=SS), fill=WOOD_LIGHT, outline=INK, width=ol)

    # Iron collar on base
    collar = [
        (ax - 15, ay - 27),
        (ax + 15, ay - 27),
        (ax + 13, ay - 36),
        (ax - 13, ay - 36),
    ]
    d.polygon(poly_rot(collar, ax, ay, base_rad, scale=SS), fill=IRON_MID, outline=INK, width=ol)

    # Spring pivot point (top of collar)
    piv_x, piv_y = rot_pt(ax, ay - 35, ax, ay, base_rad)
    body_rad = math.radians(tilt_deg)

    def body_pt(lx: float, ly: float) -> tuple[float, float]:
        """Local coords relative to spring pivot (lx right, ly up-negative)."""
        sx = lx
        sy = ly * squash_y
        rx, ry = rot_pt(piv_x + sx, piv_y + sy, piv_x, piv_y, body_rad)
        return rx, ry

    # Coiled steel spring (3 rings between base collar and wooden post)
    for k in range(3):
        t = (k + 0.5) / 3.0
        p1 = body_pt(-11, -4 - t * 18)
        p2 = body_pt(11, -1 - t * 18)
        draw_rounded_limb(d, p1[0] * SS, p1[1] * SS, p2[0] * SS, p2[1] * SS, 3.6 * SS, 3.6 * SS, IRON_LIGHT, IRON_DARK, int(2.2 * SS))

    # --- Back Arm (right side / behind torso when facing left) ---
    b_sh = body_pt(14, -124)
    b_ang = body_rad + math.radians(back_arm_deg)
    # Facing left: neutral back arm points down-right slightly behind torso
    b_el = (b_sh[0] + math.cos(math.radians(52) + b_ang) * 34, b_sh[1] + math.sin(math.radians(52) + b_ang) * 34)
    b_ha = (b_el[0] + math.cos(math.radians(125) + b_ang) * 30, b_el[1] + math.sin(math.radians(125) + b_ang) * 30)
    draw_rounded_limb(d, b_sh[0] * SS, b_sh[1] * SS, b_el[0] * SS, b_el[1] * SS, 8.5 * SS, 7.5 * SS, WOOD_DARK, (76, 46, 26, 255), ol)
    draw_rounded_limb(d, b_el[0] * SS, b_el[1] * SS, b_ha[0] * SS, b_ha[1] * SS, 7.5 * SS, 9.5 * SS, CANVAS_DARK, ROPE_DARK, ol)

    # --- Central Wooden Post (lower stem) ---
    post_bot = body_pt(0, -22)
    post_top = body_pt(0, -70)
    draw_rounded_limb(d, post_bot[0] * SS, post_bot[1] * SS, post_top[0] * SS, post_top[1] * SS, 10.5 * SS, 11.5 * SS, WOOD_MID, WOOD_DARK, ol)

    # --- Canvas / Straw Torso Cylinder ---
    torso_local = [
        (-28, -62),
        (26, -62),
        (30, -140),
        (-30, -140),
    ]
    torso_pts = [S(*body_pt(x, y)) for x, y in torso_local]
    d.polygon(torso_pts, fill=CANVAS_MID, outline=INK, width=ol)
    # Cel shade on right (back) half of torso
    torso_shade = [S(*body_pt(x, y)) for x, y in [(4, -64), (25, -64), (28, -138), (6, -138)]]
    d.polygon(torso_shade, fill=CANVAS_DARK)
    # Highlight on left (front) edge of torso
    torso_hl = [S(*body_pt(x, y)) for x, y in [(-26, -66), (-14, -66), (-16, -136), (-27, -136)]]
    d.polygon(torso_hl, fill=CANVAS_LIGHT)
    # Re-stroke torso outline cleanly
    d.polygon(torso_pts, outline=INK, width=ol)

    # Shoulder wooden crossbar caps
    sh_l = body_pt(-31, -133)
    sh_r = body_pt(30, -133)
    draw_rounded_limb(d, sh_l[0] * SS, sh_l[1] * SS, sh_r[0] * SS, sh_r[1] * SS, 8.5 * SS, 8.5 * SS, WOOD_MID, WOOD_DARK, ol)

    # Rope waist & chest bindings
    for ry_pos in (-72, -82, -132):
        r1 = body_pt(-29, ry_pos)
        r2 = body_pt(28, ry_pos + 2)
        draw_rounded_limb(d, r1[0] * SS, r1[1] * SS, r2[0] * SS, r2[1] * SS, 4.2 * SS, 4.2 * SS, ROPE_MID, ROPE_DARK, int(2.2 * SS))

    # --- Painted Red Bullseye Target on Chest (slightly left-shifted toward facing side) ---
    tc = body_pt(-7, -104)
    for rad, col in ((20.5, INK), (18.0, RED_MID), (12.2, WHITE_TARGET), (6.5, RED_MID)):
        r = rad * SS
        d.ellipse((tc[0] * SS - r, tc[1] * SS - r, tc[0] * SS + r, tc[1] * SS + r), fill=col)

    # --- Neck Post & Head ---
    neck_b = body_pt(0, -140)
    neck_t = body_pt(0, -155)
    draw_rounded_limb(d, neck_b[0] * SS, neck_b[1] * SS, neck_t[0] * SS, neck_t[1] * SS, 7.5 * SS, 7.5 * SS, WOOD_MID, WOOD_DARK, ol)

    head_piv = body_pt(0, -154)
    head_rad = body_rad + math.radians(head_nod_deg)

    def head_pt(hx: float, hy: float) -> tuple[float, float]:
        return rot_pt(head_piv[0] + hx, head_piv[1] + hy, head_piv[0], head_piv[1], head_rad)

    # Fluttering red headband tails (behind head, pointing right)
    tail_anchor = head_pt(22, -26)
    for idx, (length, y_off, phase) in enumerate(((32, -4, 0.0), (26, 7, 1.1))):
        w1 = math.sin(band_wave + phase) * 6.5
        w2 = math.sin(band_wave + phase + 1.3) * 10.0
        p0 = tail_anchor
        p1 = head_pt(22 + length * 0.55, -26 + y_off + w1)
        p2 = head_pt(22 + length, -26 + y_off + 3 + w2)
        p3 = head_pt(22 + length * 0.55, -18 + y_off + w1)
        p4 = head_pt(22, -19 + y_off * 0.3)
        tail_poly = [S(*p) for p in (p0, p1, p2, p3, p4)]
        d.polygon(tail_poly, fill=RED_MID if idx == 0 else RED_DARK, outline=INK, width=int(2.6 * SS))

    # Stitched Canvas Head (rounded cylinder/oval)
    hc = head_pt(0, -24)
    hrx, hry = 23.5 * SS, 26.5 * SS
    # Draw head via rotated polygon ellipse so it tilts cleanly with head_rad
    head_ring = []
    for k in range(24):
        a = 2 * math.pi * k / 24.0
        px, py = head_pt(math.cos(a) * 23.0, -24 + math.sin(a) * 26.0)
        head_ring.append(S(px, py))
    d.polygon(head_ring, fill=CANVAS_MID, outline=INK, width=ol)

    # Head cel-shade on right side
    head_shade = []
    for k in range(-6, 7):
        a = (k / 12.0) * math.pi
        px, py = head_pt(math.cos(a) * 21.5, -24 + math.sin(a) * 24.5)
        head_shade.append(S(px, py))
    head_shade.append(S(*head_pt(5, -4)))
    head_shade.append(S(*head_pt(7, -44)))
    d.polygon(head_shade, fill=CANVAS_DARK)
    d.polygon(head_ring, outline=INK, width=ol)

    # Red Martial Headband across forehead
    hb_pts = [S(*head_pt(x, y)) for x, y in [(-23, -36), (23, -36), (24, -26), (-24, -26)]]
    d.polygon(hb_pts, fill=RED_MID, outline=INK, width=int(2.6 * SS))
    hb_hl = [S(*head_pt(x, y)) for x, y in [(-21, -34), (-2, -34), (-2, -29), (-21, -29)]]
    d.polygon(hb_hl, fill=RED_LIGHT)

    # Painted X-eyes / determined training-dummy face facing LEFT
    for ex in (-13.5, -3.5):
        e1 = S(*head_pt(ex - 3.2, -21.5))
        e2 = S(*head_pt(ex + 3.2, -15.5))
        e3 = S(*head_pt(ex + 3.2, -21.5))
        e4 = S(*head_pt(ex - 3.2, -15.5))
        d.line([e1, e2], fill=INK, width=int(2.8 * SS))
        d.line([e3, e4], fill=INK, width=int(2.8 * SS))
    # Stitched mouth line
    m1 = S(*head_pt(-15, -9))
    m2 = S(*head_pt(-3, -9.5))
    d.line([m1, m2], fill=INK, width=int(2.4 * SS))
    for mx in (-13, -9, -5):
        d.line([S(*head_pt(mx, -11.5)), S(*head_pt(mx, -6.8))], fill=INK, width=int(1.8 * SS))

    # --- Front Arm (left side / foreground when facing left) ---
    f_sh = body_pt(-16, -124)
    f_ang = body_rad + math.radians(front_arm_deg)
    # Neutral front arm guards forward-left (boxing/martial guard)
    upper_dir = math.radians(142) + f_ang
    fore_dir = math.radians(202) + f_ang * 1.18
    f_el = (f_sh[0] + math.cos(upper_dir) * 34, f_sh[1] + math.sin(upper_dir) * 34)
    f_ha = (f_el[0] + math.cos(fore_dir) * 36, f_el[1] + math.sin(fore_dir) * 36)

    # Motion smear arc during attack peak (kept cleanly inside cell margin)
    if smear_arc > 0.01:
        smear_pts = []
        for k in range(10):
            u = k / 9.0
            a = math.radians(135 + u * 90) + body_rad * 0.5
            r_out = 68 + 18 * smear_arc
            smear_pts.append(S(max(12.0, f_sh[0] + math.cos(a) * r_out), f_sh[1] + math.sin(a) * r_out))
        for k in range(9, -1, -1):
            u = k / 9.0
            a = math.radians(135 + u * 90) + body_rad * 0.5
            r_in = 46 + 8 * smear_arc
            smear_pts.append(S(max(20.0, f_sh[0] + math.cos(a) * r_in), f_sh[1] + math.sin(a) * r_in))
        d.polygon(smear_pts, fill=(255, 224, 148, int(190 * smear_arc)))

    # Wooden joint pin at shoulder
    draw_rounded_limb(d, f_sh[0] * SS, f_sh[1] * SS, f_el[0] * SS, f_el[1] * SS, 9.0 * SS, 8.0 * SS, WOOD_LIGHT, WOOD_DARK, ol)
    # Wrapped canvas padded boxing/striking forearm
    draw_rounded_limb(d, f_el[0] * SS, f_el[1] * SS, f_ha[0] * SS, f_ha[1] * SS, 8.5 * SS, 11.5 * SS, CANVAS_LIGHT, CANVAS_DARK, ol)
    # Red martial wrap band near fist
    w_a = (f_el[0] * 0.35 + f_ha[0] * 0.65, f_el[1] * 0.35 + f_ha[1] * 0.65)
    w_b = (f_el[0] * 0.12 + f_ha[0] * 0.88, f_el[1] * 0.12 + f_ha[1] * 0.88)
    draw_rounded_limb(d, w_a[0] * SS, w_a[1] * SS, w_b[0] * SS, w_b[1] * SS, 9.5 * SS, 10.5 * SS, RED_MID, RED_DARK, int(2.2 * SS))

    # Iron joint bolt at shoulder
    d.ellipse(
        (f_sh[0] * SS - 5.5 * SS, f_sh[1] * SS - 5.5 * SS, f_sh[0] * SS + 5.5 * SS, f_sh[1] * SS + 5.5 * SS),
        fill=IRON_LIGHT,
        outline=INK,
        width=int(2.2 * SS),
    )

    # Impact wood chips / straw / sparks
    if sparks:
        for sx, sy, sr, scol in sparks:
            pts = [
                S(sx - sr * 1.4, sy),
                S(sx, sy - sr * 0.55),
                S(sx + sr * 1.4, sy),
                S(sx, sy + sr * 0.55),
            ]
            d.polygon(pts, fill=scol, outline=INK, width=max(1, int(1.4 * SS)))

    # Subtle white impact flash overlay on hit frames
    if hit_flash > 0.01:
        alpha_mask = img.split()[3]
        flash_layer = Image.new("RGBA", (w, h), (255, 244, 214, int(130 * hit_flash)))
        flash_layer.putalpha(alpha_mask.point(lambda a: int(a * 0.52 * hit_flash)))
        img = Image.alpha_composite(img, flash_layer)

    return img.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)


def build_sheet(frames: list[Image.Image], path: Path) -> None:
    sheet = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        col = i % COLS
        row = i // COLS
        sheet.paste(frame, (col * CELL_W, row * CELL_H))
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path, optimize=True)


def generate_idle() -> list[Image.Image]:
    out = []
    for i in range(FRAMES):
        p = i / FRAMES
        ang = 2 * math.pi * p
        tilt = math.sin(ang) * 3.8
        squash = 1.0 + math.sin(ang * 2.0) * 0.022
        front_arm = math.sin(ang - 0.5) * 6.5
        back_arm = -math.sin(ang - 0.3) * 5.0
        head_nod = math.sin(ang - 0.6) * 4.0
        out.append(
            draw_dummy_frame(
                tilt_deg=tilt,
                squash_y=squash,
                front_arm_deg=front_arm,
                back_arm_deg=back_arm,
                head_nod_deg=head_nod,
                band_wave=ang,
            )
        )
    return out


def generate_hit() -> list[Image.Image]:
    """Frame 0 = guard; frames 1..23 = violent spring snap-back + straw sparks + damped spring rebound."""
    out = []
    for i in range(FRAMES):
        if i == 0:
            out.append(draw_dummy_frame())
            continue
        t = i / (FRAMES - 1)
        # Damped spring oscillation kicked backward (+tilt leans right, away from player on left)
        if t < 0.18:
            u = t / 0.18
            tilt = 32.0 * math.sin(u * math.pi * 0.5)
            shift_x = 14.0 * u
            squash = 1.0 - 0.11 * u
            flash = 1.0 - u * 0.3
        else:
            u = (t - 0.18) / 0.82
            decay = math.exp(-3.4 * u)
            tilt = 32.0 * decay * math.cos(u * math.pi * 2.6)
            shift_x = 14.0 * decay * math.cos(u * math.pi * 2.0)
            squash = 1.0 - 0.08 * decay * math.cos(u * math.pi * 3.0)
            flash = max(0.0, 0.7 * (1.0 - u * 4.0))

        front_arm = tilt * 1.15
        back_arm = -tilt * 0.7
        head_nod = tilt * 0.65

        sparks = []
        if 0.04 <= t <= 0.42:
            st = (t - 0.04) / 0.38
            for k in range(5):
                a = math.radians(-55 + k * 28)
                dist = 18 + st * (42 + (k % 2) * 18)
                sx = 142 + math.cos(a) * dist
                sy = 188 + math.sin(a) * dist + st * st * 22
                sr = max(1.5, (6.5 - st * 4.5) * (0.8 + 0.2 * (k % 2)))
                col = GOLD_SPARK if k % 2 == 0 else STRAW
                sparks.append((sx, sy, sr, col))

        out.append(
            draw_dummy_frame(
                tilt_deg=tilt,
                squash_y=squash,
                shift_x=shift_x,
                front_arm_deg=front_arm,
                back_arm_deg=back_arm,
                head_nod_deg=head_nod,
                band_wave=t * math.pi * 4.0,
                hit_flash=flash,
                sparks=sparks,
            )
        )
    return out


def generate_attack() -> list[Image.Image]:
    """Coil back on spring -> explosive forward-left arm whip strike at frame 10-12 -> spring settle."""
    out = []
    for i in range(FRAMES):
        t = i / (FRAMES - 1)
        smear = 0.0
        sparks = []
        if t < 0.36:
            # Wind-up coil leaning back (+deg)
            u = t / 0.36
            ease = math.sin(u * math.pi * 0.5)
            tilt = 20.0 * ease
            shift_x = 8.0 * ease
            squash = 1.0 - 0.08 * ease
            front_arm = 48.0 * ease
            back_arm = -24.0 * ease
            head_nod = 10.0 * ease
        elif t < 0.56:
            # Strike lunge forward-left (-deg), fist punches straight out left
            u = (t - 0.36) / 0.20
            ease = 1.0 - (1.0 - u) ** 3
            tilt = 20.0 - 40.0 * ease
            shift_x = 8.0 - 20.0 * ease
            squash = 0.92 + 0.14 * ease
            front_arm = 48.0 - 72.0 * ease
            back_arm = -24.0 + 48.0 * ease
            head_nod = 10.0 - 18.0 * ease
            smear = math.sin(u * math.pi)
            if u > 0.55:
                sparks.append((78, 170, 7.5 * smear, GOLD_SPARK))
                sparks.append((66, 186, 5.5 * smear, RED_LIGHT))
        else:
            # Follow-through and spring recovery back to guard
            u = (t - 0.56) / 0.44
            decay = math.exp(-3.0 * u) * math.cos(u * math.pi * 1.5)
            tilt = -20.0 * decay
            shift_x = -12.0 * (1.0 - u) * math.cos(u * math.pi * 0.5)
            squash = 1.0 + 0.05 * decay
            front_arm = -24.0 * (1.0 - math.sin(u * math.pi * 0.5))
            back_arm = 24.0 * (1.0 - u)
            head_nod = -8.0 * decay

        out.append(
            draw_dummy_frame(
                tilt_deg=tilt,
                squash_y=squash,
                shift_x=shift_x,
                front_arm_deg=front_arm,
                back_arm_deg=back_arm,
                head_nod_deg=head_nod,
                band_wave=t * math.pi * 3.0,
                smear_arc=smear,
                sparks=sparks,
            )
        )
    return out


def generate_defeat() -> list[Image.Image]:
    """Heavy knockback, wooden base tips over backward (right), mannequin slumps flat and stays down."""
    out = []
    for i in range(FRAMES):
        t = i / (FRAMES - 1)
        if t < 0.55:
            u = t / 0.55
            ease = u * u
            tilt = 76.0 * ease
            base_tilt = 52.0 * ease
            shift_x = 18.0 * ease
            shift_y = -6.0 * math.sin(u * math.pi)
            front_arm = 65.0 * ease
            back_arm = 40.0 * ease
            head_nod = 28.0 * ease
            dust = 0.0
            flash = max(0.0, 1.0 - u * 4.0)
        elif t < 0.78:
            u = (t - 0.55) / 0.23
            bounce = math.sin(u * math.pi)
            tilt = 76.0 + 10.0 * u - 8.0 * bounce
            base_tilt = 52.0 + 22.0 * u - 6.0 * bounce
            shift_x = 18.0 + 8.0 * u
            shift_y = -4.0 * bounce
            front_arm = 65.0 + 18.0 * u
            back_arm = 40.0 + 14.0 * u
            head_nod = 28.0 + 10.0 * u
            dust = u
            flash = 0.0
        else:
            u = (t - 0.78) / 0.22
            tilt = 86.0
            base_tilt = 74.0
            shift_x = 26.0
            shift_y = 0.0
            front_arm = 83.0
            back_arm = 54.0
            head_nod = 38.0
            dust = max(0.0, 1.0 - u * 1.2)
            flash = 0.0

        out.append(
            draw_dummy_frame(
                tilt_deg=tilt,
                shift_x=shift_x,
                shift_y=shift_y,
                front_arm_deg=front_arm,
                back_arm_deg=back_arm,
                head_nod_deg=head_nod,
                band_wave=1.2 + t * 2.5,
                hit_flash=flash,
                base_tilt_deg=base_tilt,
                dust=dust,
            )
        )
    return out


def generate_portrait(idle_frame: Image.Image) -> None:
    """Create a rich 4:5 (600x750) dojo card portrait for the Training Dummy."""
    pw, ph = 600, 750
    bg = Image.new("RGBA", (pw, ph), (16, 20, 38, 255))
    d = ImageDraw.Draw(bg)
    # Atmospheric vertical dojo gradient
    for y in range(ph):
        t = y / (ph - 1)
        r = int(20 + 28 * (1 - t) + 12 * math.sin(t * math.pi))
        g = int(24 + 22 * (1 - t) + 8 * math.sin(t * math.pi))
        b = int(46 + 26 * (1 - t))
        d.line([(0, y), (pw, y)], fill=(r, g, b, 255))

    # Warm lantern halo behind dummy
    halo = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((90, 95, 510, 515), fill=(245, 198, 120, 78))
    hd.ellipse((150, 155, 450, 455), fill=(255, 226, 168, 92))
    halo = halo.filter(ImageFilter.GaussianBlur(radius=42))
    bg = Image.alpha_composite(bg, halo)

    # Dojo wooden floorboards at bottom
    d = ImageDraw.Draw(bg)
    d.rectangle((0, 565, pw, ph), fill=(48, 34, 28, 255))
    d.line([(0, 565), (pw, 565)], fill=(182, 138, 86, 180), width=3)
    for k in range(-3, 7):
        x_top = pw // 2 + k * 68
        x_bot = pw // 2 + k * 128
        d.line([(x_top, 565), (x_bot, ph)], fill=(28, 18, 16, 150), width=2)

    # Scale up dummy sprite cleanly and composite
    scaled = idle_frame.resize((520, 520), Image.Resampling.LANCZOS)
    bg.alpha_composite(scaled, (40, 118))

    PORTRAIT_PATH.parent.mkdir(parents=True, exist_ok=True)
    bg.convert("RGB").save(PORTRAIT_PATH, optimize=True)


def write_import_file(png_path: Path) -> None:
    """Write Web+Mobile Lossy WebP .import sidecar (compress/mode=1, quality=0.85)."""
    rel = png_path.relative_to(ROOT / "godot").as_posix()
    import_path = Path(str(png_path) + ".import")
    # Preserve existing dest_files/uid if Godot already generated them; enforce Lossy WebP (mode=1, 0.85)
    if import_path.exists():
        text = import_path.read_text(encoding="utf-8")
        text = text.replace("compress/mode=2", "compress/mode=1")
        text = text.replace("compress/mode=0", "compress/mode=1")
        text = text.replace("compress/lossy_quality=0.7", "compress/lossy_quality=0.85")
        text = text.replace('"vram_texture": true', '"vram_texture": false')
        text = text.replace("mipmaps/generate=true", "mipmaps/generate=false")
        text = text.replace("process/fix_alpha_border=false", "process/fix_alpha_border=true")
        import_path.write_text(text, encoding="utf-8")
        return
    content = f"""[remap]

importer="texture"
type="CompressedTexture2D"
metadata={{
"vram_texture": false
}}

[deps]

source_file="res://{rel}"

[params]

compress/mode=1
compress/high_quality=false
compress/lossy_quality=0.85
compress/uastc_level=0
compress/rdo_quality_loss=0.0
compress/hdr_compression=1
compress/normal_map=0
compress/channel_pack=0
mipmaps/generate=false
mipmaps/limit=-1
roughness/mode=0
roughness/src_normal=""
process/channel_remap/red=0
process/channel_remap/green=1
process/channel_remap/blue=2
process/channel_remap/alpha=3
process/fix_alpha_border=true
process/premult_alpha=false
process/normal_map_invert_y=false
process/hdr_as_srgb=false
process/hdr_clamp_exposure=false
process/size_limit=0
detect_3d/compress_to=1
"""
    import_path.write_text(content, encoding="utf-8")


def build_manifest() -> dict:
    def anim(filename: str, fps: int, loop: bool, extra: dict | None = None) -> dict:
        frames = [
            {
                "region": [(i % COLS) * CELL_W, (i // COLS) * CELL_H, CELL_W, CELL_H],
                "offset": [-160, -300],
            }
            for i in range(FRAMES)
        ]
        out = {
            "texture": f"res://assets/illustrated-cast/dummy/{filename}",
            "fps": fps,
            "loop": loop,
            "hframes": COLS,
            "vframes": ROWS,
            "frames": frames,
        }
        if extra:
            out.update(extra)
        return out

    return {
        "pipeline_version": 3,
        "style": "illustrated",
        "source_route": "procedural-training-dummy-v1",
        "fighters": {
            "dummy": {
                "base_height": 128,
                "texture_scale": 0.5,
                "smooth": True,
                "hit_start_frame": 1,
                "layout_bounds": [-56.0, 56.0],
                "locomotion": {"mode": "dash", "color": "d8b48a"},
                "texture": "res://assets/illustrated-cast/dummy/dummy-idle.png",
                "animations": {
                    "idle": anim("dummy-idle.png", 12, True),
                    "skill": anim("dummy-idle.png", 12, True),
                    "hit": anim("dummy-hit.png", 20, False),
                    "attack": anim(
                        "dummy-attack.png",
                        16,
                        False,
                        {"contact_frame": 11, "dash_frame": 6, "hand": [-68.0, -108.0], "reach": 68.0},
                    ),
                    "defeat": anim("dummy-defeat.png", 16, False),
                },
            }
        },
    }


def main() -> None:
    DUMMY_DIR.mkdir(parents=True, exist_ok=True)
    idle_frames = generate_idle()
    hit_frames = generate_hit()
    attack_frames = generate_attack()
    defeat_frames = generate_defeat()

    sheets = {
        "dummy-idle.png": idle_frames,
        "dummy-hit.png": hit_frames,
        "dummy-attack.png": attack_frames,
        "dummy-defeat.png": defeat_frames,
    }
    for name, frames in sheets.items():
        path = DUMMY_DIR / name
        build_sheet(frames, path)
        write_import_file(path)

    MANIFEST_PATH.write_text(json.dumps(build_manifest(), indent=2) + "\n", encoding="utf-8")
    generate_portrait(idle_frames[0])
    print("Generated 4 dummy sprite sheets, dummy.json, and public/images/training-dummy.png")


if __name__ == "__main__":
    main()
