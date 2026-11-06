"""Reproduce Mario's asset-only raster pipeline; never writes game state or runtime code."""
from pathlib import Path
import json
import shutil
import subprocess
import sys

from PIL import Image

ART = Path(__file__).resolve().parent
ROOT = ART.parents[2]
SKILLS = Path.home() / '.codex/skills'
ACTIONS = ['idle', 'attack', 'skill', 'hit', 'defeat']
COMMANDS = []


def run(skill, tool, args, output, advisory=False):
    if output.exists():
        return
    command = [sys.executable, str(SKILLS / skill / 'scripts' / tool), *map(str, args)]
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    COMMANDS.append({'command': command, 'returncode': result.returncode,
                     'stdout': result.stdout, 'stderr': result.stderr})
    (ART / 'commands.json').write_text(json.dumps(COMMANDS, indent=2) + '\n')
    print(result.stdout.strip(), result.stderr.strip(), flush=True)
    if result.returncode and not advisory:
        raise SystemExit(result.returncode)


def process():
    for action in ACTIONS:
        raw = ART / f'raw/mario-{action}.png'
        run('generate2dsprite', 'sheet_qc.py', ['spill', '--input', raw, '--rows', 4,
            '--cols', 6, '--output-dir', ART / f'qa-raw-{action}'], ART / f'qa-raw-{action}')
        args = ['process', '--input', raw, '--target', 'asset', '--mode', 'sheet',
                '--rows', 4, '--cols', 6, '--cell-size', 256, '--resampler', 'lanczos',
                '--align', 'feet', '--scale-strategy', 'registered', '--anchor-px', '128,215',
                '--output-dir', ART / f'{action}-keyed', '--strict-qc']
        if action == 'idle':
            args += ['--write-scale-profile', ART / 'scale-profile.json', '--profile-name', 'mario']
        else:
            # A kneeling silhouette is shorter; the source-to-output scale stays locked.
            args += ['--scale-profile', ART / 'scale-profile.json',
                     '--max-profile-scale-drift', 0.4 if action == 'defeat' else 0.12]
        run('generate2dsprite', 'generate2dsprite.py', args, ART / f'{action}-keyed')
        registered = ART / f'{action}-registered'
        registered.mkdir(exist_ok=True)
        sources = sorted((p for p in (ART / f'{action}-keyed').glob('sheet-*.png')
                          if p.stem.split('-')[-1].isdigit()),
                         key=lambda p: int(p.stem.split('-')[-1]))
        assert len(sources) == 24, (action, len(sources))
        for index, source in enumerate(sources):
            shutil.copyfile(source, registered / f'{index:02d}.png')

    run('generate2dsprite', 'palette_tool.py', ['build', '--input',
        *[ART / f'{a}-registered' for a in ACTIONS], '--base',
        ROOT / 'art/matteo-iazzetta/frames24/palette/palette.json', '--colors', 96,
        '--name', 'mario-cast-extension', '--output-dir', ART / 'palette'], ART / 'palette')
    for action in ACTIONS:
        args = ['pixel', '--frames', ART / f'{action}-registered', '--output-dir', ART / f'{action}-pixel',
                '--palette', ART / 'palette/palette.json', '--canvas', '200x180',
                '--canvas-anchor', '100,170', '--character', 'mario', '--role', 'mob', '--clip', action,
                '--colour-lock', ART.parent / 'master/master_rgba.png', '--indexed-sheet',
                '--loop-policy', 'cycle' if action == 'idle' else 'oneshot']
        args += ['--target-height', 128] if action == 'idle' else [
            '--scale-ref', ART / 'idle-pixel', '--no-area-norm']
        run('video2dsprite', 'finish_frames.py', args, ART / f'{action}-pixel')


def package():
    runtime = ART / 'runtime'
    (runtime / 'frames').mkdir(parents=True, exist_ok=True)
    canonical = ART / 'idle-pixel/frames/00.png'
    atlas = Image.new('RGBA', (1200, 3600))
    frames, clips, animations, boundaries = [], {}, {}, []
    for action_index, action in enumerate(ACTIONS):
        sources = sorted((ART / f'{action}-pixel/frames').glob('*.png'))
        assert len(sources) == 24
        indices, regions = [], []
        for index, original in enumerate(sources):
            shared = (action != 'idle' and index == 0) or (action in ['attack', 'skill', 'hit'] and index == 23)
            source = canonical if shared else original
            frame = Image.open(source).convert('RGBA')
            assert frame.size == (200, 180)
            number = action_index * 24 + index
            target = runtime / f'frames/{number:03d}.png'
            shutil.copyfile(source, target)
            x, y = number % 6 * 200, number // 6 * 180
            atlas.paste(frame, (x, y))
            frames.append(str(target.relative_to(runtime)))
            indices.append(number)
            regions.append({'region': [x, y, 200, 180], 'offset': [-100, -170]})
            if shared:
                boundaries.append({'action': action, 'frame': index, 'source': '../idle-pixel/frames/00.png',
                                   'reason': 'shared guard at state boundary; no extra frames'})
        clips[action] = {'frames': indices, 'ticks': 5 if action == 'idle' else 3,
                         'loop_policy': 'cycle' if action == 'idle' else 'oneshot', 'role': 'enemy'}
        if action in ['attack', 'skill', 'hit']:
            clips[action]['transitions'] = [{'to': 'idle', 'entry_frame': 0}]
        animations[action] = {'frames': regions, 'fps': 12 if action == 'idle' else 20,
                              'loop': action == 'idle'}
    atlas.save(runtime / 'mario-fighter-24f.png')
    manifest = {'schema': 'generate2dsprite.animation_clips.v2', 'frames': frames,
                'anchor_px': [100, 170], 'body_height_px': 128, 'sampling': 'nearest',
                'pixel_art': True, 'art_source': 'host_image', 'clips': clips,
                'states': {a: a for a in ACTIONS}}
    (runtime / 'clips-input.json').write_text(json.dumps(manifest, indent=2) + '\n')
    (runtime / 'boundary-poses.json').write_text(json.dumps(boundaries, indent=2) + '\n')
    (runtime / 'fighter.json').write_text(json.dumps({'texture': 'mario-fighter-24f.png',
        'base_height': 128, 'source_route': 'host-image_gen', 'frame_count': 24,
        'animations': animations}, indent=2) + '\n')
    run('generate2dsprite', 'build_animation_clips.py', ['--manifest', runtime / 'clips-input.json',
        '--output-dir', ART / 'clips'], ART / 'clips')
    run('generate2dsprite', 'export_engine.py', ['--clips', ART / 'clips/animation-clips.json',
        '--target', 'all', '--name', 'mario', '--sampling', 'nearest', '--output-dir', ART / 'engine'], ART / 'engine')
    for action in ACTIONS:
        files = sorted((runtime / 'frames').glob('*.png'))[ACTIONS.index(action)*24:][:24]
        run('generate2dsprite', 'sheet_qc.py', ['frames', '--frames', *files, '--cycle', 'none',
            '--facing', 'left', '--loop' if action == 'idle' else '--no-loop',
            '--output-dir', ART / f'qa-frames-{action}'], ART / f'qa-frames-{action}', advisory=True)


if __name__ == '__main__':
    process()
    package()
