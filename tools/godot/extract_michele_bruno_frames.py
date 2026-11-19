"""Pack the reviewed Michele and Bruno clips into one Godot manifest."""
import argparse
import hashlib
import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageOps

from extract_antonio_frames import ROOT, decode, register, sample_range, write_animation


PREFIX = "res://assets/illustrated-cast/michele-bruno/"
HEIGHTS = {"michele": 256, "bruno": 112}
ACTIONS = ("idle", "attack", "advance", "hit", "defeat")


def key_frame(path):
    with Image.open(path) as image:
        rgb = np.asarray(image.convert("RGB"), dtype=np.float32).copy()
    red, green, blue = rgb.transpose(2, 0, 1)
    # Require magenta in both channels so blue-black feathers stay opaque.
    magenta = np.minimum(red, blue) - green
    strength = np.clip((magenta - 18) / 90, 0, 1)
    alpha = np.uint8(np.rint(255 * (1 - strength)))
    edge = (alpha > 0) & (alpha < 255)
    red[edge] -= magenta[edge] * 0.67
    blue[edge] -= magenta[edge] * 0.67
    rgb[alpha == 0] = 0
    return Image.fromarray(np.dstack((rgb.astype(np.uint8), alpha)))


def build_profile(actor, settings, poses, output):
    neutral = poses["idle"][0].getbbox()
    if neutral is None:
        raise ValueError(f"{actor}: neutral pose is empty")
    root = settings["root"]
    scale = HEIGHTS[actor] / (neutral[3] - neutral[1])
    attack_frames = poses["attack"]
    contact = settings["attack_contact"]
    if not 0 < contact < len(attack_frames) - 1:
        raise ValueError(f"{actor}: attack contact must be within its wind-up and recovery")
    attack_x, attack_y = settings["attack_point"]
    hand = [round((attack_x - root[0]) * scale / 2, 2), round((attack_y - root[1]) * scale / 2, 2)]
    if hand[0] <= 0 or hand[1] >= 0:
        raise ValueError(f"{actor}: attack contact must be in front of the body and above ground")
    animations = {}
    boxes = []
    for action in ACTIONS:
        if len(poses[action]) < 2:
            raise ValueError(f"{actor}: {action} needs at least two poses")
        frames = []
        for frame in poses[action]:
            frame_root = settings.get("roots", {}).get(action, root)
            if action == "advance":
                box = frame.getbbox()
                if box is None:
                    raise ValueError(f"{actor}: an advance pose is empty")
                # Godot supplies arena travel. Keep only the local footwork from the clip.
                shift_x = (box[0] + box[2] - neutral[0] - neutral[2]) / 2
                frame_root = (root[0] + shift_x, root[1])
            frames.append(register(frame, frame_root, scale))
        boxes.extend(frame.getbbox() for frame in frames)
        metadata = {"contact_frame": contact, "hand": hand, "reach": hand[0]} if action == "attack" else {}
        if action == "attack" and actor == "bruno":
            metadata["target_padding"] = 26
        fps = settings.get("idle_fps", 9) if action == "idle" else 16
        animations[action] = write_animation(
            output, actor, action, frames, fps, action == "idle", prefix=PREFIX, **metadata,
        )
    return {
        "base_height": 128,
        "texture_scale": 0.5,
        "smooth": True,
        "texture": animations["idle"]["texture"],
        "layout_bounds": [(min(box[0] for box in boxes) - ROOT[0]) / 2,
                          (max(box[2] for box in boxes) - ROOT[0]) / 2],
        "locomotion": {"mode": "burst", "color": "c4c3b8"} if actor == "michele" else {"mode": "mechanical"},
        "animations": animations,
    }


def build(sources, settings, output, ffmpeg):
    manifest = {"source_route": "higgsfield-seedance_2_5", "sources": {}, "fighters": {}}
    with TemporaryDirectory() as temporary:
        staging = Path(temporary)
        for actor in HEIGHTS:
            spec = settings[actor]
            source = sources / spec["file"]
            selected = spec.get("frames", {})
            indexes = {action: selected[action] if action in selected else sample_range(*spec["ranges"][action])
                       for action in ACTIONS}
            decoded = decode(ffmpeg, source, [index for group in indexes.values() for index in group], staging / actor)
            poses = {action: [key_frame(decoded[index]) for index in group] for action, group in indexes.items()}
            for action in spec.get("mirror", []):
                poses[action] = [ImageOps.mirror(frame) for frame in poses[action]]
            manifest["fighters"][actor] = build_profile(actor, spec, poses, staging)
            with source.open("rb") as video:
                digest = hashlib.file_digest(video, "sha256").hexdigest()
            manifest["sources"][actor] = {"file": source.name, "sha256": digest}
        output.mkdir(parents=True, exist_ok=True)
        for atlas in staging.glob("*.png"):
            copyfile(atlas, output / atlas.name)
        (output.parent / "michele-bruno.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, required=True)
    parser.add_argument("--timing", type=Path, required=True, help="Reviewed source frame ranges and contact coordinates")
    parser.add_argument("--output", type=Path, default=Path("godot/assets/illustrated-cast/michele-bruno"))
    parser.add_argument("--ffmpeg", default="ffmpeg")
    args = parser.parse_args()
    build(args.sources, json.loads(args.timing.read_text(encoding="utf-8")), args.output, args.ffmpeg)
