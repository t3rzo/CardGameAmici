#!/usr/bin/env python3
"""Conform generated raster art and copy deterministic map data to both renderers.

No environment art is drawn here. Original images and failed generation checks
remain in art/stage-maps; only uniform filtering/scaling produces runtime PNGs.
"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "art/stage-maps"
SKILL = Path.home() / ".codex/skills/generate2dmap/scripts"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    plan = json.loads((BASE / "plan.json").read_text())
    if args.check:
        catalog = json.loads((ROOT / "lib/data/battle-maps.json").read_text())
        assert catalog == json.loads((ROOT / "godot/assets/battle/maps.json").read_text())
        for zone in catalog["zones"]:
            for variant in ["normal", "boss"]:
                asset = zone.get(variant)
                if not asset:
                    continue
                public = ROOT / "public" / asset["src"].lstrip("/")
                native = ROOT / "godot" / asset["godotTexture"].removeprefix("res://")
                assert sha(public) == sha(native) == asset["sha256"], asset["id"]
        print("Stage maps: 11 PNG hashes and shared catalog PASS")
        return

    from PIL import Image
    sources = json.loads((BASE / "generation-sources.json").read_text())
    zones, provenance = {}, []
    for item in plan["items"]:
        ident = item["id"]
        raw = BASE / item["source"]
        width, height = Image.open(raw).size
        output = BASE / "stages" / ident / "conform"
        fingerprint = output / "source.sha256"
        if fingerprint.exists():
            assert fingerprint.read_text().strip() == sha(raw), f"Stale conform for {ident}"
        if not output.exists():
            subprocess.run([
                sys.executable, str(SKILL / "conform_background.py"), "conform",
                "--input", str(raw), "--size", "640x360", "--mode", "ground-fit",
                "--ground-y", str(height * .87), "--floor-y", str(360 * .87),
                "--resampler", "box", "--output-dir", str(output), "--strict",
            ], check=True, stdout=subprocess.DEVNULL)
        fingerprint.write_text(sha(raw) + "\n")
        public = ROOT / "public" / item["runtime"].lstrip("/")
        native = ROOT / "godot/assets/battle/maps" / (ident + ".png")
        public.parent.mkdir(parents=True, exist_ok=True)
        native.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(output / "background.png", public)
        shutil.copyfile(public, native)
        contract = json.loads((output.parent / "planned-stage.json").read_text())
        contract.update(plate=os.path.relpath(public, output.parent), sourceSize=[640, 360])
        write_json(output.parent / "stage.json", contract)
        zone = zones.setdefault(item["zoneId"], {"id": item["zoneId"], "title": item["title"]})
        zone[item["variant"]] = {
            "id": ident, "src": item["runtime"],
            "godotTexture": "res://assets/battle/maps/" + ident + ".png",
            "sha256": sha(public),
        }
        references = ["stages/" + ident + "/guide/guide.png", "godot/assets/battle/arena-atlas.png" if ident == "foresta-normal" else "raw/foresta-normal.png"] if item["variant"] == "normal" else ["raw/" + ident.replace("-boss", "-normal") + ".png"]
        if ident == "lungomare-boss":
            references.append("revisions/lungomare-boss-v1.png")
        provenance.append({
            "id": ident, "art_source": "host_image", "route": "host-image_gen",
            "model": None, "estimateUsd": None, "prompt": "prompts/" + ident + ".txt",
            "references": references, "source": item["source"],
            "generatedFile": sources[ident], "sourceSize": [width, height],
            "sourceSha256": sha(raw), "runtimeSha256": sha(public),
            "transform": "stages/" + ident + "/conform/conform.json",
            "finish": "uniform BOX downsample, RGB PNG, nearest at runtime; no pixel restoration",
        })
    catalog = {"schema": 1, "sourceSize": [640, 360], "groundV": .87, "zones": list(zones.values())}
    write_json(ROOT / "lib/data/battle-maps.json", catalog)
    write_json(ROOT / "godot/assets/battle/maps.json", catalog)
    write_json(BASE / "provenance.json", provenance)
    print("Packaged", len(provenance), "stage backgrounds")


if __name__ == "__main__":
    main()
