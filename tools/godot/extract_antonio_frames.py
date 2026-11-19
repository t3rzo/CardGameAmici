"""Extract the Antonio clips into the Godot sprite manifest.

Run with NumPy, Pillow and FFmpeg. The preview directory is optional and is
intended for a temporary path outside the worktree.
"""
import argparse
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw


SIZE = 320
ROOT = (160, 300)
PREFIX = "res://assets/illustrated-cast/antonio/"
NORMAL_SCALE = 256 / 678
SOLO_ROOT = (400, 820)
ENTRY_ROOT = (501, 822)
SEATED_DOG_ROOT = (605, 806)
STANDING_DOG_ROOT = (416, 694)
STANDING_DOG_SCALE = NORMAL_SCALE * (806 - 605) / (694 - 262)
IDLE_FPS = 9
IDLE_SECONDS = 8
FILES = {
    "idle": "antonio-idle-720p.mp4",
    "solo": "antonio-idle-pugno-720p.mp4",
    "entry": "antonio-rinforzi-720p.mp4",
    "dog": "antonio-scatto-cane-720p.mp4",
    "reaction": "antonio-colpo-ko-720p.mp4",
}


def sample_range(first, last, count=24):
    return [round(n) for n in np.linspace(first, last, count)]


def decode(ffmpeg, path, indexes, directory):
    directory.mkdir()
    frames = sorted(set(indexes))
    selection = "+".join(f"eq(n\\,{index})" for index in frames)
    subprocess.run([
        ffmpeg, "-v", "error", "-i", str(path), "-vf", f"select={selection}",
        "-fps_mode", "vfr", "-start_number", "0", str(directory / "%03d.png"),
    ], check=True)
    names = sorted(directory.glob("*.png"))
    if len(names) != len(frames):
        raise ValueError(f"{path}: expected {len(frames)} decoded frames, found {len(names)}")
    return dict(zip(frames, names, strict=True))


def key_frame(path):
    with Image.open(path) as image:
        rgb = np.asarray(image.convert("RGB"), dtype=np.float32).copy()
    r, g, b = rgb.transpose(2, 0, 1)
    # This matte can darken under feet and along the outline. The violet
    # saturation also keys those dark areas while preserving the warm colors.
    excess = np.maximum(b - g, 0)
    saturation = excess / np.maximum(b, 24)
    strength = np.clip((saturation - 0.12) / 0.53, 0, 1)
    alpha = np.uint8(np.rint(255 * (1 - strength)))
    edge = (alpha > 0) & (alpha < 255)
    r[edge] = np.maximum(g[edge], r[edge] - excess[edge])
    b[edge] = g[edge]
    rgb[alpha == 0] = 0
    return Image.fromarray(np.dstack((rgb.astype(np.uint8), alpha)))


def entry_dog_mask():
    # The seated dog is behind Antonio's front shoe. Follow the occlusion
    # boundary so the same exposed pixels can be drawn as the companion.
    mask = Image.new("L", (960, 960))
    ImageDraw.Draw(mask).polygon([
        (590, 587), (559, 656), (551, 710), (548, 738), (540, 759),
        (544, 765), (554, 774), (565, 779), (574, 784), (580, 789),
        (584, 797), (585, 811), (585, 826), (700, 826), (700, 587),
    ], fill=255)
    return np.asarray(mask) > 0


def isolate_entry(frame, dog_mask, keep_dog):
    rgba = np.array(frame)
    rgba[dog_mask != keep_dog] = 0
    return Image.fromarray(rgba)


def register(source, source_root, scale):
    box = source.getbbox()
    if box is None:
        raise ValueError("The keyed source frame is empty")
    x, y = source_root
    left, top, right, bottom = map(round, (
        ROOT[0] + (box[0] - x) * scale, ROOT[1] + (box[1] - y) * scale,
        ROOT[0] + (box[2] - x) * scale, ROOT[1] + (box[3] - y) * scale,
    ))
    if not (0 < left < right < SIZE and 0 < top < bottom < SIZE):
        raise ValueError(f"Registered frame would touch canvas edge: {(left, top, right, bottom)}")
    canvas = Image.new("RGBA", (SIZE, SIZE))
    canvas.alpha_composite(source.crop(box).resize(
        (right - left, bottom - top), Image.Resampling.LANCZOS
    ), (left, top))
    return canvas


def write_animation(output, actor, action, frames, fps, loop, *, prefix=PREFIX, **metadata):
    texture = f"{actor}-{action}.png"
    columns = 6
    rows = (len(frames) + columns - 1) // columns
    atlas = Image.new("RGBA", (SIZE * columns, SIZE * rows))
    regions = []
    for index, frame in enumerate(frames):
        x, y = (index % columns) * SIZE, (index // columns) * SIZE
        atlas.paste(frame, (x, y))
        regions.append({"region": [x, y, SIZE, SIZE], "offset": [-ROOT[0], -ROOT[1]]})
    atlas.save(output / texture, optimize=True)
    return {"texture": prefix + texture, "fps": fps, "loop": loop, **metadata, "frames": regions}


def contact_sheet(preview, name, frames):
    columns, cell = 6, 160
    rows = (len(frames) + columns - 1) // columns
    board = Image.new("RGB", (cell * columns, (cell + 16) * rows), "#273a38")
    draw = ImageDraw.Draw(board)
    for index, frame in enumerate(frames):
        x, y = index % columns * cell, index // columns * (cell + 16)
        draw.text((x + 8, y + 2), str(index), fill="#f5ebd0")
        thumbnail = frame.resize((cell, cell), Image.Resampling.LANCZOS)
        board.paste(thumbnail, (x, y + 16), thumbnail)
    board.save(preview / f"{name}.png")


def build(sources, output, ffmpeg, preview):
    output.mkdir(parents=True, exist_ok=True)
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
    # Seedance renders at 24 fps. Skip the final anchor, which repeats frame 0.
    idle = [round(index * 24 / IDLE_FPS) for index in range(IDLE_SECONDS * IDLE_FPS)]
    advance = sample_range(96, 134)
    attack = [134, 135, 136, 137, 138, 139, 140, 141, 142, 144, 146, 148,
              150, 152, 154, 156, 158, 160, 163, 166, 170, 174, 180, 192]
    entry = sample_range(0, 96)
    reinforced = sample_range(96, 85, 12) + sample_range(85, 96, 12)
    dog_attack = [0, 12, 16, 19, 23, 28, 30, 31, 32, 33, 34, 35, 36, 38,
                  41, 45, 50, 55, 60, 65, 72, 80]
    # Sound and damage occur at the first recoil frame. Keep most samples
    # around the impact instead of spending them on the source's idle lead-in.
    recoil = [22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 38, 40, 42,
              44, 46, 48, 51, 56, 62, 70]
    defeat = sample_range(110, 192, 23)
    source_paths = {key: sources / name for key, name in FILES.items()}
    with TemporaryDirectory() as temp:
        temp = Path(temp)
        decoded = {
            "idle": decode(ffmpeg, source_paths["idle"], idle, temp / "idle"),
            "solo": decode(ffmpeg, source_paths["solo"], [0] + advance + attack, temp / "solo"),
            "entry": decode(ffmpeg, source_paths["entry"], entry + reinforced, temp / "entry"),
            "dog": decode(ffmpeg, source_paths["dog"], dog_attack, temp / "dog"),
            "reaction": decode(ffmpeg, source_paths["reaction"], recoil + defeat, temp / "reaction"),
        }
        get_keyed = lru_cache(maxsize=12)(key_frame)
        split = entry_dog_mask()
        neutral = register(get_keyed(decoded["solo"][0]), SOLO_ROOT, NORMAL_SCALE)
        seated = [
            register(isolate_entry(get_keyed(decoded["entry"][index]), split, keep_dog=True),
                     SEATED_DOG_ROOT, NORMAL_SCALE)
            for index in reinforced
        ]
        frames = {
            "antonio": {
                "idle": [register(get_keyed(decoded["idle"][index]), SOLO_ROOT, NORMAL_SCALE)
                         for index in idle],
                "advance": [register(get_keyed(decoded["solo"][index]), SOLO_ROOT, NORMAL_SCALE)
                            for index in advance],
                "attack": [register(get_keyed(decoded["solo"][index]), SOLO_ROOT, NORMAL_SCALE)
                           for index in attack],
                "hit": [neutral] + [
                    register(get_keyed(decoded["reaction"][index]), SOLO_ROOT, NORMAL_SCALE)
                    for index in recoil
                ],
                "defeat": [neutral] + [
                    register(get_keyed(decoded["reaction"][index]), SOLO_ROOT, NORMAL_SCALE)
                    for index in defeat
                ],
                "rinforzi": [register(get_keyed(decoded["entry"][index]), ENTRY_ROOT, NORMAL_SCALE)
                             for index in entry],
                "reinforced": [
                    register(isolate_entry(get_keyed(decoded["entry"][index]), split, keep_dog=False),
                             ENTRY_ROOT, NORMAL_SCALE)
                    for index in reinforced
                ],
            },
            "antonio_dog": {
                "idle": seated,
                "attack": [seated[0]] + [
                    register(get_keyed(decoded["dog"][index]), STANDING_DOG_ROOT, STANDING_DOG_SCALE)
                    for index in dog_attack
                ] + [seated[0]],
            },
        }

    manifest = {
        "pipeline_version": 2,
        "style": "illustrated",
        "source_route": "higgsfield-seedance_2_5",
        "sources": {name: {"file": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
                    for name, path in source_paths.items()},
        "fighters": {},
    }
    settings = {
        "antonio": {
            "layout_bounds": [-33, 35],
            "locomotion": {"mode": "burst", "color": "b49a7a"},
        },
        "antonio_dog": {"layout_bounds": [-16, 17], "home_offset": 19.5, "home_baseline": -3},
    }
    action_settings = {
        ("antonio", "attack"): {"contact_frame": 8, "reach": 74.5, "hand": [74.5, -101]},
        ("antonio_dog", "attack"): {"contact_frame": 9, "reach": 23, "hand": [23, -21]},
    }
    for actor, actions in frames.items():
        animations = {}
        for action, images in actions.items():
            loop = action in {"idle", "reinforced"}
            fps = 10 if loop else 16 if action == "defeat" else 24
            if actor == "antonio" and action == "idle":
                fps = IDLE_FPS
            animations[action] = write_animation(
                output, actor, action, images, fps, loop,
                **action_settings.get((actor, action), {}),
            )
            if preview:
                contact_sheet(preview, f"{actor}-{action}", images)
        manifest["fighters"][actor] = {
            "base_height": 128, "texture_scale": 0.5, "smooth": True,
            **settings[actor], "texture": animations["idle"]["texture"], "animations": animations,
        }
    (output.parent / "antonio.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--preview", type=Path)
    args = parser.parse_args()
    assets = Path(__file__).resolve().parents[2] / "godot/assets/illustrated-cast/antonio"
    build(args.sources, assets, args.ffmpeg, args.preview)
