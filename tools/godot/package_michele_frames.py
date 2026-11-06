"""Package generated Michele drawings without changing combat rules or drawing art."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art/michele-castaldo/frames24'
CELL = (200, 180)
ACTIONS = ['idle', 'attack', 'skill', 'hit', 'defeat']


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def package():
    manifest_path = ROOT / 'godot/assets/battle/manifest.json'
    manifest = json.loads(manifest_path.read_text())
    boundaries, checks = [], []
    for form in ['base', 'ss3']:
        actions = ACTIONS + (['transformation'] if form == 'base' else [])
        destination = ART / f'{form}-runtime'
        frame_dir = destination / 'frames'
        frame_dir.mkdir(parents=True, exist_ok=True)
        atlas = Image.new('RGBA', (1200, 720 * len(actions)))
        frames, clips, animations = [], {}, {}
        canonical = ART / f'{form}-idle-pixel/frames/00.png'
        for row, action in enumerate(actions):
            source_name = 'transformation' if action == 'transformation' else f'{form}-{action}'
            sources = sorted((ART / f'{source_name}-pixel/frames').glob('*.png'))
            assert len(sources) == 24, source_name
            indices, regions = [], []
            for index, source in enumerate(sources):
                chosen = source
                if action != 'idle' and index == 0:
                    chosen = canonical
                if action in ['attack', 'skill', 'hit'] and index == 23:
                    chosen = canonical
                if action == 'transformation' and index == 23:
                    chosen = ART / 'ss3-idle-pixel/frames/00.png'
                im = Image.open(chosen).convert('RGBA')
                assert im.size == CELL and set(im.getchannel('A').getdata()) <= {0, 255}
                bbox = im.getbbox()
                assert bbox and bbox[0] > 0 and bbox[1] > 0 and bbox[2] < 200 and bbox[3] < 180, (source_name, index, bbox)
                number = row * 24 + index
                target = frame_dir / f'{number:03d}.png'
                shutil.copyfile(chosen, target)
                x, y = number % 6 * 200, number // 6 * 180
                atlas.paste(im, (x, y))
                frames.append(str(target.relative_to(destination)))
                indices.append(number)
                regions.append({'region': [x, y, *CELL], 'offset': [-100, -170]})
                if chosen != source:
                    boundaries.append({'form': form, 'action': action, 'frame': index, 'source': str(chosen.relative_to(ART))})
            clips[action] = {'frames': indices, 'ticks': 5 if action == 'idle' else 3,
                             'loop_policy': 'cycle' if action == 'idle' else 'oneshot', 'role': 'player'}
            if action in ['attack', 'skill', 'hit']:
                clips[action]['transitions'] = [{'to': 'idle', 'entry_frame': 0}]
            animations[action] = {'frames': regions, 'fps': 12 if action == 'idle' else 4.8 if action == 'transformation' else 20, 'loop': action == 'idle'}
        output = ROOT / f'godot/assets/battle/michele-{form}-24f.png'
        atlas.save(output)
        manifest['fighters'][f'michele_{form}'] = {'texture': 'res://assets/battle/' + output.name,
            'base_height': 128, 'source_route': 'host-image_gen', 'frame_count': 24, 'animations': animations}
        write_json(destination / 'clips-input.json', {'schema': 'generate2dsprite.animation_clips.v2',
            'frames': frames, 'anchor_px': [100, 170], 'body_height_px': 128, 'sampling': 'nearest',
            'pixel_art': True, 'art_source': 'host_image', 'clips': clips, 'states': {a: a for a in actions}})
        checks.append({'form': form, 'frames': len(frames), 'canvas': list(CELL), 'root': [100, 170],
                       'alphaBinary': True, 'edgeTouch': False, 'sha256': hashlib.sha256(output.read_bytes()).hexdigest()})
    for name, source_name in [('ki_blast', 'ki-blast'), ('transformation_aura', 'transformation-aura-v2')]:
        sources = sorted((ART / f'{source_name}-pixel/frames').glob('*.png'))
        assert len(sources) == 24
        atlas = Image.new('RGBA', (1200, 720))
        regions = []
        for i, path in enumerate(sources):
            im = Image.open(path).convert('RGBA')
            assert im.size == CELL
            x, y = i % 6 * 200, i // 6 * 180
            atlas.paste(im, (x, y))
            regions.append({'region': [x, y, *CELL], 'offset': [-100, -90]})
        output = ROOT / f'godot/assets/battle/michele-{name}-24f.png'
        atlas.save(output)
        manifest.setdefault('effects', {})[name] = {'texture': 'res://assets/battle/' + output.name, 'frames': regions}
    write_json(manifest_path, manifest)
    write_json(ART / 'boundary-poses.json', boundaries)
    write_json(ART / 'runtime-qa.json', {'status': 'pass', 'checks': checks, 'note': 'Geometry only; artistic review is separate.'})
    # Exhaustive published envelopes; preserve historic FAILs, never relabel them as passed.
    findings = []
    for path in sorted(ART.rglob('*.json')):
        if path.name in ['qa-findings.json', 'provenance.json']:
            continue
        document = json.loads(path.read_text())
        def collect(node, location=''):
            if isinstance(node, dict):
                if node.get('status') in ['warn', 'fail'] and ('id' in node or 'check' in node):
                    findings.append({'file': str(path.relative_to(ROOT)), 'location': location, 'check': node})
                for key, value in node.items():
                    collect(value, location + '/' + key)
            elif isinstance(node, list):
                for i, value in enumerate(node): collect(value, location + '/' + str(i))
        collect(document)
    write_json(ART / 'qa-findings.json', findings)
    preview()
    print('Packaged Michele: 264 body positions + 48 FX positions; fixed root and alpha checked.')


def preview():
    # Review playback from the actual exported frames, no procedural character motion.
    sequences = [('base', 'idle', 24), ('base', 'transformation', 24), ('ss3', 'idle', 24), ('ss3', 'attack', 24)]
    result = []
    for form, action, count in sequences:
        row = (ACTIONS + ['transformation']).index(action)
        for index in range(count):
            im = Image.open(ART / f'{form}-runtime/frames/{row * 24 + index:03d}.png').convert('RGBA')
            bg = Image.open(ROOT / 'godot/assets/battle/maps/citta-normal.png').convert('RGBA')
            if action == 'transformation' or form == 'ss3':
                fx_index = index if action == 'transformation' else 10 + index % 6
                fx = Image.open(ART / f'transformation-aura-v2-pixel/frames/{fx_index:02d}.png').convert('RGBA')
                if form == 'ss3': fx.putalpha(fx.getchannel('A').point(lambda n: int(n * 0.32)))
                bg.alpha_composite(fx.resize((400, 360), Image.Resampling.NEAREST), (-30, -21))
            sprite = im.resize((400, 360), Image.Resampling.NEAREST)
            bg.alpha_composite(sprite, (-30, -25))
            enemy = Image.open(ROOT / 'art/matteo-iazzetta/frames24/matteo-runtime/frames' / f'{index:03d}.png').convert('RGBA')
            bg.alpha_composite(enemy.resize((400, 360), Image.Resampling.NEAREST), (280, -25))
            if action == 'attack' and index >= 7:
                progress = (index - 7) / 17
                fx = Image.open(ART / f'ki-blast-pixel/frames/{min(23,int(progress*24)):02d}.png').convert('RGBA')
                travel = min(1, max(0, (progress - .05) / .68))
                travel = travel * travel * (3 - 2 * travel)
                x = 260 + (480-260)*travel
                y = 123 + (145-123)*travel
                bg.alpha_composite(fx.resize((400, 360), Image.Resampling.NEAREST), (round(x-200), round(y-180)))
            ImageDraw.Draw(bg).text((18, 15), f'Michele - {form} / {action}' + (' (rallentato)' if action == 'attack' else ''), fill='white', stroke_width=1, stroke_fill='black')
            result.append(bg.convert('RGB'))
    result[0].save(ART / 'preview.gif', save_all=True, append_images=result[1:],
                   duration=[83]*24 + [208]*24 + [83]*24 + [60]*24, loop=0, disposal=2)


if __name__ == '__main__':
    package()
