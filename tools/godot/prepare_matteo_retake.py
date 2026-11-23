"""Pack a selected Matteo retake against the already approved guard and registration."""
from pathlib import Path
import argparse
import hashlib
import json
import sys

import av
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_illustrated_duo import key_magenta


def build(source, output, registration, guard_atlas, selected=None):
    with av.open(str(source)) as container:
        frames = [frame.to_image() for frame in container.decode(video=0)]
    if not frames or any(frame.size != (960, 960) for frame in frames):
        raise ValueError("Matteo retakes require the original 960×960 canvas")
    indexes = selected if selected is not None else np.linspace(0, len(frames)-1, 24).round().astype(int).tolist()
    if len(indexes) != 24 or min(indexes) < 0 or max(indexes) >= len(frames):
        raise ValueError("Provide exactly 24 valid source frame indexes")
    scale = registration["scale"]
    root_x, root_y = registration["source_root"]
    paste = (round(160-root_x*scale), round(300-root_y*scale))
    size = tuple(round(value*scale) for value in frames[0].size)
    guard = Image.open(guard_atlas).convert("RGBA").crop((0, 0, 320, 320))
    atlas = Image.new("RGBA", (320*6, 320*4))
    board = Image.new("RGB", (192*6, 208*4), "#101b2a")
    bounds, unique = [], set()
    for cell, source_frame in enumerate(indexes):
        if cell in (0, 23):
            pose = guard
        else:
            pose = Image.new("RGBA", (320,320))
            foreground = key_magenta(frames[source_frame]).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            pose.alpha_composite(foreground.resize(size, Image.Resampling.LANCZOS), paste)
        box = pose.getchannel("A").point(lambda value: 255 if value>=128 else 0).getbbox()
        if not box or box[0]<=0 or box[1]<=0 or box[2]>=320 or box[3]>=320:
            raise ValueError(f"Empty or clipped visible pose in frame {source_frame}")
        bounds.append(box)
        unique.add(pose.tobytes())
        col,row = cell%6,cell//6
        atlas.paste(pose, (320*col,320*row))
        thumbnail = pose.resize((192,192), Image.Resampling.LANCZOS)
        board.paste(thumbnail,(192*col,208*row),thumbnail)
        ImageDraw.Draw(board).text((192*col+6,208*row+191),f"{cell:02d} / source {source_frame}", fill="#e9dfd4")
    output.mkdir(parents=True,exist_ok=True)
    atlas.save(output/"atlas.png")
    board.save(output/"contact-sheet.jpg",quality=90)
    report = {"source_sha256":hashlib.sha256(source.read_bytes()).hexdigest(),"source_frames":len(frames),
              "selected":indexes,"unique_frames":len(unique),"visible_bounds":bounds,"registration":registration,
              "guard_at_first_and_last":True}
    (output/"qa.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({"frames":24,"unique":len(unique),"source_frames":len(frames)}))


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--frames",type=Path,help="JSON list of 24 selected frame indexes")
    args=parser.parse_args()
    registration=json.loads(Path("art/illustrated-cast/matteo/qa.json").read_text())["actors"]["matteo"]
    build(args.source,args.output,registration,Path("godot/assets/illustrated-cast/matteo-idle.png"),
          json.loads(args.frames.read_text()) if args.frames else None)
