"""Package accepted Matteo drawings; art is generated and finished by the sprite skills."""
from pathlib import Path
import json
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art/matteo-iazzetta/frames24'
ACTIONS = ['idle', 'attack', 'skill', 'hit', 'defeat']
CELL = (200, 180)
ANCHOR = (100, 170)


def package():
    destination = ART / 'matteo-runtime'
    frame_dir = destination / 'frames'
    frame_dir.mkdir(parents=True, exist_ok=True)
    atlas = Image.new('RGBA', (1200, 3600))
    frames, clips, animations, boundaries = [], {}, {}, []
    canonical = ART / 'matteo-idle-pixel/frames/00.png'
    for action_index, action in enumerate(ACTIONS):
        source = sorted((ART / f'matteo-{action}-pixel/frames').glob('*.png'))
        assert len(source) == 24, (action, len(source))
        indices, regions = [], []
        for index, original in enumerate(source):
            # An authored shared guard at transitions, not extra motion frames.
            shared_guard = (action != 'idle' and index == 0) or (action in ['attack', 'skill', 'hit'] and index == 23)
            chosen = canonical if shared_guard else original
            image = Image.open(chosen).convert('RGBA')
            assert image.size == CELL
            number = action_index * 24 + index
            target = frame_dir / f'{number:03d}.png'
            shutil.copyfile(chosen, target)
            x, y = number % 6 * CELL[0], number // 6 * CELL[1]
            atlas.paste(image, (x, y))
            frames.append(str(target.relative_to(destination)))
            indices.append(number)
            regions.append({'region': [x, y, *CELL], 'offset': [-ANCHOR[0], -ANCHOR[1]]})
            if chosen != original:
                boundaries.append({'action': action, 'frame': index, 'source': str(chosen.relative_to(ART)), 'reason': 'shared ready pose'})
        clips[action] = {'frames': indices, 'ticks': 5 if action == 'idle' else 3,
                         'loop_policy': 'cycle' if action == 'idle' else 'oneshot', 'role': 'enemy'}
        if action in ['attack', 'skill', 'hit']:
            clips[action]['transitions'] = [{'to': 'idle', 'entry_frame': 0}]
        animations[action] = {'frames': regions, 'fps': 12 if action == 'idle' else 20, 'loop': action == 'idle'}
    output = ROOT / 'godot/assets/battle/matteo-fighter-24f.png'
    atlas.save(output)
    clip_manifest = {'schema': 'generate2dsprite.animation_clips.v2', 'frames': frames,
                     'anchor_px': list(ANCHOR), 'body_height_px': 128, 'sampling': 'nearest',
                     'pixel_art': True, 'art_source': 'host_image', 'clips': clips,
                     'states': {action: action for action in ACTIONS}}
    (destination / 'clips-input.json').write_text(json.dumps(clip_manifest, indent=2) + '\n')
    (destination / 'boundary-poses.json').write_text(json.dumps(boundaries, indent=2) + '\n')
    manifest_path = ROOT / 'godot/assets/battle/manifest.json'
    manifest = json.loads(manifest_path.read_text())
    manifest['fighters']['matteo'] = {'texture': 'res://assets/battle/' + output.name,
                                     'base_height': 128, 'source_route': 'host-image_gen',
                                     'frame_count': 24, 'animations': animations}
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    print('Packaged Matteo: five actions,120 source drawings,200x180 cells,one fixed root')


if __name__ == '__main__':
    package()
