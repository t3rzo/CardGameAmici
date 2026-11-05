"""Package accepted, skill-finished 24-frame drawings; never generates or redraws art."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art/ugo-cesarini/frames24'
ACTIONS = ['idle', 'attack', 'domain', 'hit', 'defeat']
CELL = (200, 180)
ANCHOR = (100, 170)


def package(name):
    destination = ART / (name + '-runtime')
    destination.mkdir(exist_ok=True)
    frame_dir = destination / 'frames'
    frame_dir.mkdir(exist_ok=True)
    atlas = Image.new('RGBA', (1200, 3600))
    frames, clips, animations, transitions = [], {}, {}, []
    canonical = sorted((ART / (name + '-idle-pixel') / 'frames').glob('*.png'))[0]
    # An intentional shared ready pose at state boundaries, never extra motion frames.
    for action_index, action in enumerate(ACTIONS):
        source = sorted((ART / (name + '-' + action + '-pixel') / 'frames').glob('*.png'))
        assert len(source) == 24, (name, action, len(source))
        indices, regions = [], []
        for index, original in enumerate(source):
            chosen = canonical if action in ['attack', 'domain', 'hit'] and index in [0, 23] else original
            image = Image.open(chosen).convert('RGBA')
            assert image.size == CELL
            number = action_index * 24 + index
            target = frame_dir / f'{number:03d}.png'
            shutil.copyfile(chosen, target)
            x, y = (number % 6) * 200, (number // 6) * 180
            atlas.paste(image, (x, y))
            frames.append(str(target.relative_to(destination)))
            indices.append(number)
            regions.append({'region': [x, y, 200, 180], 'offset': [-100, -170]})
            if chosen != original:
                transitions.append({'action': action, 'frame': index, 'reason': 'shared ready pose', 'source': str(chosen.relative_to(ART))})
        clips[action] = {'frames': indices, 'ticks': 5 if action == 'idle' else 6 if action == 'domain' else 3,
                         'loop_policy': 'cycle' if action == 'idle' else 'oneshot',
                         'role': 'player'}
        if action in ['attack', 'domain', 'hit']:
            clips[action]['transitions'] = [{'to': 'idle', 'entry_frame': 0}]
        animations[action] = {'frames': regions, 'fps': 12 if action == 'idle' else 9.6 if action == 'domain' else 20, 'loop': action == 'idle'}
    animations['skill'] = animations['domain']
    output = ROOT / 'godot/assets/battle' / (name + '-fighter-24f.png')
    atlas.save(output)
    manifest = {'schema': 'generate2dsprite.animation_clips.v2', 'frames': frames, 'anchor_px': list(ANCHOR),
                'body_height_px': 128, 'sampling': 'nearest', 'pixel_art': True, 'art_source': 'host_image',
                'clips': clips, 'states': {'idle': 'idle', 'attack': 'attack', 'skill': 'domain', 'hit': 'hit', 'defeat': 'defeat'}}
    (destination / 'clips-input.json').write_text(json.dumps(manifest, indent=2) + '\n')
    (destination / 'boundary-poses.json').write_text(json.dumps(transitions, indent=2) + '\n')
    return {'texture': 'res://assets/battle/' + output.name, 'base_height': 128,
            'source_route': 'host-image_gen', 'frame_count': 24, 'animations': animations}


if __name__ == '__main__':
    manifest_path = ROOT / 'godot/assets/battle/manifest.json'
    manifest = json.loads(manifest_path.read_text())
    for name, identity in [('ugo', 'ugo'), ('umberto', 'cesarini')]:
        manifest['fighters'][identity] = package(name)
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    print('Packaged 240 drawings, two independent character atlases, fixed 200x180 cells')
